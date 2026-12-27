import { HttpError } from "./errors.js";
import { mailConfigured, sendGymUserWelcome } from "./mail.js";
import { GYM_ROLES, clean } from "./vendor/actions.js";
import { slugOf } from "./vendor/branding.js";
import { plainText } from "./vendor/signup.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_USERS = 50;

function cleanName(value) {
  const name = plainText(value, "Name", 60);
  if (name.length < 2) throw new HttpError(400, "Enter the full name.");
  return name;
}

function cleanRole(role) {
  if (!Object.hasOwn(GYM_ROLES, role)) throw new HttpError(400, "Pick a role: owner, manager or trainer.");
  return role;
}

/** Someone else the owner let into Users only handles trainers, so nobody can raise their own access. */
function mayManage(access, role) {
  if (access.role !== "owner" && role !== "trainer") throw new HttpError(403, "Only the gym owner can manage owners and managers.");
}

/** Adds an owner, manager or trainer login to the gym. */
export async function addStaff(auth, gym, access, input) {
  if (!auth.enabled) throw new HttpError(400, "Demo mode has no sign-in, so users cannot be added.");
  const name = cleanName(input.name);
  const email = clean(input.email).toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) throw new HttpError(400, "Enter a valid email.");
  const role = cleanRole(input.role);
  mayManage(access, role);
  const password = String(input.password ?? "");
  if (password.length < 8 || password.length > 72) throw new HttpError(400, "Set a password of 8 to 72 characters.");
  const users = await auth.listGymStaff(gym);
  if (users.some((user) => user.email.toLowerCase() === email)) throw new HttpError(400, "This email is already a user of your gym.");
  if (users.length >= MAX_USERS) throw new HttpError(400, `A gym can have ${MAX_USERS} users at most.`);
  // Never links an existing login: that would move someone else's account into this gym.
  const login = await auth.createLogin(email, password, { mustBeNew: true });
  try {
    await auth.addGymStaff({ gymId: gym.id, name, email, role, authUserId: login.id });
  } catch (error) {
    await auth.deleteLogin(login.id).catch(console.error);
    throw error;
  }
  if (!mailConfigured()) return { mail: { sent: false, error: "Email is not set up, so give them the password yourself." } };
  try {
    await sendGymUserWelcome({ gymName: gym.name, slug: slugOf(gym), name, email, roleLabel: GYM_ROLES[role], password });
    return { mail: { sent: true } };
  } catch (error) {
    console.error(error);
    return { mail: { sent: false, error: "The login email failed, so give them the password yourself." } };
  }
}

/** Owners cannot demote or disable themselves, so a gym always keeps an active owner. */
export async function updateStaff(auth, gym, access, userId, input) {
  const user = (await auth.listGymStaff(gym)).find((item) => item.id === userId);
  if (!user) throw new HttpError(404, "User not found");
  mayManage(access, user.role);
  const patch = {};
  if (input.name !== undefined) patch.name = cleanName(input.name);
  if (input.role !== undefined && input.role !== user.role) patch.role = cleanRole(input.role);
  if (patch.role) mayManage(access, patch.role);
  if (input.status !== undefined && input.status !== user.status) {
    if (input.status !== "active" && input.status !== "disabled") throw new HttpError(400, "Status must be active or disabled.");
    patch.status = input.status;
  }
  if (user.id === access.staffId && (patch.role || patch.status)) throw new HttpError(400, "You cannot change your own role or access.");
  if (Object.keys(patch).length) await auth.updateGymStaff(user.id, patch);
}

/** The full list of members one trainer trains. A member has one trainer, so picking them here takes them off another. */
export async function setTrainerMembers(auth, gym, store, userId, input) {
  const trainer = (await auth.listGymStaff(gym)).find((user) => user.id === userId);
  if (trainer?.role !== "trainer") throw new HttpError(404, "Trainer not found");
  if (!Array.isArray(input.memberIds)) throw new HttpError(400, "Pick the members.");
  const picked = new Set(input.memberIds);
  const { members } = await store.snapshot();
  if (![...picked].every((id) => members.some((member) => member.id === id))) throw new HttpError(404, "Member not found");
  const added = members.filter((member) => picked.has(member.id) && member.trainerId !== userId);
  const removed = members.filter((member) => !picked.has(member.id) && member.trainerId === userId);
  if (added.length) await store.assignTrainer(added.map((member) => member.id), userId);
  if (removed.length) await store.assignTrainer(removed.map((member) => member.id), null);
}
