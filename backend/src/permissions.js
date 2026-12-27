import { randomUUID } from "crypto";
import { HttpError } from "./errors.js";
import { GYM_ROLES } from "./vendor/actions.js";

/** Every gym screen, in menu order. Same ids as frontend/src/lib/screens.ts. */
export const SCREENS = {
  dashboard: "Dashboard",
  members: "Members",
  routines: "Routines",
  store: "Store",
  payments: "Payments",
  entrance: "Entrance QR",
  users: "Users",
  settings: "Settings",
  permissions: "Permissions",
};

// Until the owner changes a role's switches. A screen added later starts off for every role that has saved ones.
const DEFAULTS = { desk: ["dashboard", "members", "routines", "store", "payments"], trainer: ["members", "routines"] };

export const permissionsOf = (gym) => ({ ...DEFAULTS, ...gym?.settings?.permissions });

/** The screens a role may open at this gym. The owner always has all of them. */
export function screensFor(gym, role) {
  const all = Object.keys(SCREENS);
  if (role === "owner") return all;
  const allowed = permissionsOf(gym)[role] ?? [];
  return all.filter((id) => allowed.includes(id));
}

/** Switches one screen on or off for one role. */
export async function setPermission(vendorStore, gymId, access, actorName, { role, screen, on }) {
  if (!Object.hasOwn(DEFAULTS, role)) throw new HttpError(400, "Pick manager or trainer. The owner always has every screen.");
  if (!Object.hasOwn(SCREENS, screen)) throw new HttpError(400, "That screen does not exist.");
  // Otherwise a manager with this screen could hand themselves the rest.
  if (!access.screens.includes(screen)) throw new HttpError(403, "You can only switch screens that you have yourself.");
  const gym = (await vendorStore.snapshot()).gyms.find((item) => item.id === gymId);
  const permissions = permissionsOf(gym);
  const allowed = new Set(permissions[role]);
  if (on === true) allowed.add(screen);
  else allowed.delete(screen);
  await vendorStore.update("gyms", gymId, { settings: { ...gym.settings, permissions: { ...permissions, [role]: [...allowed] } } });
  await vendorStore.insert("vendorActivity", {
    id: randomUUID(),
    actorId: null,
    actorName,
    gymId,
    action: "gym.update",
    detail: `Turned ${SCREENS[screen]} ${on === true ? "on" : "off"} for ${GYM_ROLES[role]}s`,
    createdAt: new Date().toISOString(),
  });
}
