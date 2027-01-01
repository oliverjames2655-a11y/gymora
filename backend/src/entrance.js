import { HttpError } from "./errors.js";
import { settingsOf } from "./gym-settings.js";

/** How far from the saved spot still counts as "at the gym". */
const RADIUS_M = 150;
/** Phones are often wrong indoors and say by how much; that much extra is allowed, up to this, for the member and for the saved spot. */
const MAX_SLACK_M = 100;

const number = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** A position from the browser, or null when it is missing or not on the map. */
export function readPosition(input) {
  const [lat, lng, accuracy] = [number(input?.lat), number(input?.lng), number(input?.accuracy)];
  if (lat === null || lng === null || accuracy === null || Math.abs(lat) > 90 || Math.abs(lng) > 180 || accuracy < 0) return null;
  return { lat, lng, accuracy };
}

export function metersBetween(a, b) {
  const rad = (degrees) => (degrees * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Members can scan only once the owner has set both the QR and the location; before that nobody could pass. */
export const entranceReady = (gym) => Boolean(settingsOf(gym).entrance?.code && settingsOf(gym).location);

/** Refuses a scan of any code but the active one, or from away from the gym. */
export function verifyScan(gym, input) {
  if (!entranceReady(gym)) throw new HttpError(400, "Your gym has not set up its entrance QR yet. Check in at the front desk.");
  const { entrance, location } = settingsOf(gym);
  if (String(input.code ?? "").trim() !== entrance.code) throw new HttpError(400, "This QR code has expired. Scan the one at the entrance.");
  const here = readPosition(input.position);
  const slack = (accuracy) => Math.min(accuracy ?? 0, MAX_SLACK_M);
  if (!here || metersBetween(here, location) > RADIUS_M + slack(here.accuracy) + slack(location.accuracy)) throw new HttpError(403, "You are not at the gym");
}

/** Makes this the active entrance QR. The one before it expires. */
export async function updateEntrance(vendorStore, gymId, input) {
  const gym = (await vendorStore.snapshot()).gyms.find((item) => item.id === gymId);
  const code = String(input.code ?? "").trim();
  if (!code || code.length > 1000) throw new HttpError(400, "That QR code cannot be used. Try another one.");
  await vendorStore.update("gyms", gym.id, { settings: { ...gym.settings, entrance: { code, setAt: new Date().toISOString() } } });
}
