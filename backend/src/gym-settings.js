import { randomUUID } from "crypto";
import { PLANS } from "./catalog.js";
import { HttpError } from "./errors.js";
import { normalizePhone } from "./actions.js";
import { entranceReady, readPosition } from "./entrance.js";
import { clean, gymPatch } from "./vendor/actions.js";
import { slugOf } from "./vendor/branding.js";
import { plainText } from "./vendor/signup.js";

const DEFAULTS = { address: "", hours: "", deskPhone: "", lowStockAt: 3, storeOpen: true, fees: {}, location: null, entrance: null };

/** The gym's own preferences, kept in gyms.settings (a missing column or key means the default). */
export const settingsOf = (gym) => ({ ...DEFAULTS, ...gym?.settings });

/** The membership plans at this gym's prices. */
export function plansFor(gym) {
  const { fees } = settingsOf(gym);
  return Object.fromEntries(Object.values(PLANS).map((plan) => [plan.id, { ...plan, price: fees[plan.id] ?? plan.price }]));
}

/** Gym details for the app. The owner's own contacts go to owners only. */
export function gymDetails(gym, isOwner, seesEntrance) {
  const { address, hours, deskPhone, lowStockAt, storeOpen, location, entrance } = settingsOf(gym);
  return {
    name: gym.name,
    city: gym.city,
    address,
    hours,
    deskPhone,
    lowStockAt,
    storeOpen,
    entranceReady: entranceReady(gym),
    ...(isOwner && { ownerName: gym.ownerName, phone: gym.phone, email: gym.email }),
    ...((isOwner || seesEntrance) && { location, entrance: entrance && { locked: entrance.locked, setAt: entrance.setAt } }),
  };
}

const PROFILE = ["city", "phone", "email", "logo", "primaryColor", "secondaryColor", "surface"];

/** The owner updates their own gym. The web address and branches stay with GymManagement. */
export async function updateSettings(vendorStore, gymId, actorName, input) {
  const vdb = await vendorStore.snapshot();
  const gym = vdb.gyms.find((item) => item.id === gymId);
  const own = Object.fromEntries(PROFILE.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
  // The gym's and owner's names appear in emails from GymManagement's mailbox, so no links in them.
  if (input.name !== undefined) own.name = plainText(input.name, "Gym name", 60);
  if (input.ownerName !== undefined) own.ownerName = plainText(input.ownerName, "Owner name", 60);
  const { patch, changes } = gymPatch(vdb, gym, own);
  // An address made from the old name must not move when the name changes.
  if (patch.name && !gym.slug) patch.slug = slugOf(gym);

  const current = settingsOf(gym);
  const next = {};
  if (input.address !== undefined) next.address = clean(input.address).slice(0, 160);
  if (input.hours !== undefined) next.hours = clean(input.hours).slice(0, 120);
  if (input.deskPhone !== undefined) {
    next.deskPhone = clean(input.deskPhone) ? normalizePhone(input.deskPhone) : "";
    if (next.deskPhone === null) throw new HttpError(400, "Enter the front desk mobile like 0300-1234567.");
  }
  if (input.lowStockAt !== undefined) {
    next.lowStockAt = Number(input.lowStockAt);
    if (input.lowStockAt === "" || !Number.isInteger(next.lowStockAt) || next.lowStockAt < 0 || next.lowStockAt > 1000) throw new HttpError(400, "The low stock limit must be between 0 and 1000.");
  }
  if (input.storeOpen !== undefined) next.storeOpen = Boolean(input.storeOpen);
  if (input.location !== undefined) {
    const spot = readPosition(input.location);
    if (!spot) throw new HttpError(400, "We could not read your location. Try again.");
    // A computer often only knows the city, and every member would then be turned away.
    if (spot.accuracy > 100) throw new HttpError(400, `Your location is only known to within ${Math.round(spot.accuracy)} m. Open this on your phone at the gym, with GPS on, and try again.`);
    next.location = { lat: spot.lat, lng: spot.lng, setAt: new Date().toISOString() };
  }
  if (input.fees !== undefined) {
    next.fees = Object.fromEntries(Object.values(PLANS).map((plan) => {
      const fee = Number(input.fees?.[plan.id]);
      if (!Number.isInteger(fee) || fee < 1 || fee > 10_000_000) throw new HttpError(400, `Enter the ${plan.label.toLowerCase()} fee in whole rupees.`);
      return [plan.id, fee];
    }));
  }
  const labels = { address: "gym address", hours: "timings", deskPhone: "front desk number", lowStockAt: "low stock limit", storeOpen: "member ordering", fees: "membership fees", location: "gym location" };
  const changed = Object.keys(next).filter((key) => JSON.stringify(next[key]) !== JSON.stringify(current[key]));
  if (changed.length) patch.settings = { ...gym.settings, ...next };
  changes.push(...changed.map((key) => labels[key]));

  if (!changes.length) return;
  await vendorStore.update("gyms", gym.id, patch);
  await vendorStore.insert("vendorActivity", {
    id: randomUUID(),
    actorId: null,
    actorName,
    gymId: gym.id,
    action: "gym.update",
    detail: `Updated ${[...new Set(changes)].join(", ")}`,
    createdAt: new Date().toISOString(),
  });
}
