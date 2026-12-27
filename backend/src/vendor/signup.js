import { createHmac, randomUUID } from "crypto";
import { karachiDateKey } from "../dates.js";
import { HttpError } from "../errors.js";
import { mailConfigured, sendGymUserWelcome } from "../mail.js";
import { connectMailbox } from "../mailbox.js";
import { GYM_ROLES, checkNewGym, clean, generatePassword, startTerm } from "./actions.js";
import { slugOf } from "./branding.js";

const DAY = 24 * 60 * 60 * 1000;
const PER_VISITOR = 5; // gyms a day; mobile networks share one address between many people
const PER_DAY = 40; // all signups together, so they never use up the mailbox's daily quota
const TRIES = 15;
const TRY_WINDOW = 10 * 60 * 1000;

// Names go into an email sent from GymManagement's mailbox, so nobody may use them to mail out links.
const LINK = /[<>@\\]|:\/\/|www\.|\w\.(com|net|org|pk|io|co|me|info|xyz|link|shop|app|online|site|top|ru|ly)\b/i;

/** A cleaned name that may appear in our emails: length checked, no links. */
export function plainText(value, label, max) {
  const text = clean(value);
  if (text.length > max) throw new HttpError(400, `${label} can be up to ${max} characters.`);
  if (LINK.test(text)) throw new HttpError(400, `${label} cannot contain a web link or email.`);
  return text;
}

/** A stable id for a visitor's address that does not store the address itself. */
export function visitorId(ip) {
  const hex = createHmac("sha256", process.env.GATE_SECRET || "gymora-dev").update(`signup:${ip}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

// shortcut: attempts are counted per server instance, move to a table if signups get scripted.
// Finished signups are counted in the database, so the daily limits hold across instances.
const tries = new Map();
function limitTries(visitor) {
  const now = Date.now();
  if (tries.size > 5000) tries.clear();
  const recent = (tries.get(visitor) ?? []).filter((at) => now - at < TRY_WINDOW);
  if (recent.length >= TRIES) throw new HttpError(429, "Too many tries. Wait 10 minutes and try again.");
  tries.set(visitor, [...recent, now]);
}

export function publicPlans(vdb) {
  return vdb.saasPlans
    .filter((plan) => plan.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ id, name, monthlyPrice, annualPrice, memberLimit, branchLimit, features }) => ({ id, name, monthlyPrice, annualPrice, memberLimit, branchLimit, features }));
}

/**
 * A visitor creates their own gym from the website: always a free trial of the chosen plan, no payment.
 * The password only goes to the email address, never to the browser, so nobody can take someone else's address.
 */
export async function signupGym(store, visitor, input, auth) {
  limitTries(visitor);
  for (const [key, label, max] of [["name", "Gym name", 60], ["ownerName", "Your name", 60], ["city", "City", 40]]) {
    plainText(input[key], label, max);
  }
  if (clean(input.email).length > 254) throw new HttpError(400, "Enter a valid email.");
  const { vdb, plan, gym } = await checkNewGym(store, input, auth);

  const today = vdb.vendorActivity.filter((entry) => entry.action === "gym.signup" && Date.now() - Date.parse(entry.createdAt) < DAY);
  if (today.length >= PER_DAY || today.filter((entry) => entry.actorId === visitor).length >= PER_VISITOR) {
    throw new HttpError(429, "Signups are full for today. Please try again tomorrow.");
  }

  if (input.appPassword) gym.settings = { mailbox: await connectMailbox(gym.email, input.appPassword) };

  const password = generatePassword();
  // An email that already has a login is refused: linking it here would change someone else's account.
  const login = auth.enabled ? await auth.createLogin(gym.email, password, { mustBeNew: true }) : null;
  let saved = false;
  try {
    await store.insert("gyms", gym);
    saved = true;
    await startTerm(store, { id: null }, gym, plan, "trial", karachiDateKey(), null);
    if (login) await auth.addGymStaff({ gymId: gym.id, name: gym.ownerName, email: gym.email, role: "owner", authUserId: login.id });
    const cycle = input.cycle === "annual" ? "annual" : "monthly";
    await store.insert("vendorActivity", {
      id: randomUUID(),
      actorId: visitor,
      actorName: `${gym.ownerName} (website)`,
      gymId: gym.id,
      action: "gym.signup",
      detail: `Signed up ${gym.name} on the website: ${plan.name} trial, wants ${cycle} billing after it`,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    // Undo, so the visitor can try again with the same email and address.
    if (saved) await store.remove("gyms", gym.id).catch(console.error);
    if (login) await auth.deleteLogin(login.id).catch(console.error);
    throw error;
  }

  let mailed = false;
  if (login && mailConfigured()) {
    try {
      await sendGymUserWelcome({ gymName: gym.name, slug: slugOf(gym), name: gym.ownerName, email: gym.email, roleLabel: GYM_ROLES.owner, password });
      mailed = true;
    } catch (error) {
      console.error(error);
    }
  }
  return { slug: slugOf(gym), name: gym.name, email: gym.email, mailed, demo: !login };
}
