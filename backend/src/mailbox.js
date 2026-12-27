import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "crypto";
import nodemailer from "nodemailer";
import { HttpError } from "./errors.js";

/** The key that locks gyms' app passwords, made from GATE_SECRET so there is nothing new to set up. */
function key() {
  const secret = process.env.GATE_SECRET?.trim() ?? "";
  if (secret.length < 32) throw new HttpError(503, "App passwords cannot be saved yet. Set a random GATE_SECRET of at least 32 characters in backend/.env.");
  return Buffer.from(hkdfSync("sha256", secret, "", "gym-mailbox", 32));
}

function lock(text, email) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv).setAAD(Buffer.from(email));
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

function unlock(secret, email) {
  const raw = Buffer.from(secret, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(email)).setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

// shortcut: Gmail and Google Workspace only, add a host per provider when a gym needs another one.
const connect = (user, pass) => nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: { user, pass },
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 15_000,
});

/** Signs in to the gym's mailbox to prove the app password works, then returns what to keep in gyms.settings.mailbox. */
export async function connectMailbox(address, appPassword) {
  const email = String(address ?? "").trim().toLowerCase();
  const pass = String(appPassword).replace(/\s+/g, "");
  if (!/^[a-z]{16}$/i.test(pass)) throw new HttpError(400, "An app password is 16 letters from Google, not your normal email password.");
  const secret = lock(pass, email);
  try {
    await connect(email, pass).verify();
  } catch (error) {
    if (error.code === "EAUTH") throw new HttpError(400, `Gmail refused this app password for ${email}. Make a new one for that same email, or leave it empty.`);
    console.error(error);
    throw new HttpError(503, "Could not reach Gmail to check the app password. Try again, or leave it empty.");
  }
  return { email, secret };
}

/** The gym's own mailbox, ready to send. Throws when the saved password can no longer be read. */
export const openMailbox = ({ email, secret }) => connect(email, unlock(secret, email));
