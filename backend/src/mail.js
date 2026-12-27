import nodemailer from "nodemailer";
import { licenseFor } from "./vendor/state.js";

function env(name) {
  return String(process.env[name] || "").trim();
}

// All mail goes from GymManagement's own mailbox; gyms need no mail setup.
export function mailConfigured() {
  return Boolean(env("GYMORA_SMTP_USER") && env("GYMORA_SMTP_PASS"));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

function portalUrl(slug) {
  const base = (env("APP_PUBLIC_URL") || env("CORS_ORIGIN").split(",")[0] || "http://localhost:3000").replace(/\/+$/, "");
  return slug ? `${base}/${slug}` : base;
}

function transporter() {
  const port = Number(env("GYMORA_SMTP_PORT") || 587);
  return nodemailer.createTransport({
    host: env("GYMORA_SMTP_HOST") || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: env("GYMORA_SMTP_USER"), pass: env("GYMORA_SMTP_PASS").replace(/\s+/g, "") },
  });
}

export async function sendGymUserWelcome({ gymName, slug, name, email, roleLabel, password }) {
  const loginUrl = portalUrl(slug);
  const passwordLine = password ? `Password: ${password}` : "Password: use the password you already have for this email.";
  const text = [
    `Assalam o Alaikum ${name},`,
    "",
    `Your GymManagement user has been created for ${gymName} with the ${roleLabel} role.`,
    "",
    `Sign in here: ${loginUrl}`,
    `Email: ${email} (log in with this same email)`,
    passwordLine,
    "",
    `You can change the password later with Forgot password: ${portalUrl()}/reset-password`,
    "",
    "— Team GymManagement",
  ].join("\n");
  const html = `
    <div style="font-family:Arial,sans-serif;background:#0b0d10;color:#f4f4f5;padding:24px">
      <div style="max-width:480px;margin:0 auto;background:#17191f;border:1px solid #2a2d33;border-radius:20px;padding:28px">
        <p style="margin:0 0 4px;font-size:12px;letter-spacing:.16em;color:#d6ff3f;font-weight:700">GYMMANAGEMENT</p>
        <h1 style="margin:0 0 16px;font-size:22px">Your ${escapeHtml(gymName)} login</h1>
        <p style="margin:0 0 16px;line-height:1.5;color:#d4d4d8">Assalam o Alaikum ${escapeHtml(name)}, your GymManagement user has been created with the <b>${escapeHtml(roleLabel)}</b> role. Log in with this email.</p>
        <p style="margin:0 0 8px"><a href="${escapeHtml(loginUrl)}" style="color:#d6ff3f;font-weight:700">${escapeHtml(loginUrl)}</a></p>
        <p style="margin:16px 0 4px;color:#a1a1aa;font-size:13px">Email</p>
        <p style="margin:0 0 12px;font-weight:700">${escapeHtml(email)}</p>
        <p style="margin:0 0 4px;color:#a1a1aa;font-size:13px">Password</p>
        <p style="margin:0 0 20px;font-size:20px;font-weight:800;letter-spacing:.04em">${password ? escapeHtml(password) : "Use your existing password"}</p>
        <p style="margin:0;color:#a1a1aa;font-size:13px">— Team GymManagement</p>
      </div>
    </div>
  `;
  await transporter().sendMail({
    from: `"GymManagement" <${env("GYMORA_SMTP_USER")}>`,
    to: email,
    subject: `Your ${gymName} login on GymManagement`,
    text,
    html,
  });
}

export async function sendMemberWelcome({ owner, gymName, slug, memberName, email, password }) {
  // The gym's own address sends signed-out visitors to /login and back.
  const loginUrl = slug ? portalUrl(slug) : `${portalUrl()}/login`;
  const resetUrl = `${portalUrl()}/reset-password`;
  const firstName = memberName.split(/\s+/)[0] || memberName;
  const text = [
    `Assalam o Alaikum ${firstName},`,
    "",
    `${owner.name} at ${gymName} created your member app login.`,
    "",
    `Open the portal: ${loginUrl}`,
    `Email: ${email}`,
    `Password: ${password}`,
    "",
    "Sign in with this email and password. You can change the password after you sign in, or use Forgot password:",
    resetUrl,
    "",
    `— ${owner.name}`,
    gymName,
  ].join("\n");
  const html = `
    <div style="font-family:Arial,sans-serif;background:#0b0d10;color:#f4f4f5;padding:24px">
      <div style="max-width:480px;margin:0 auto;background:#17191f;border:1px solid #2a2d33;border-radius:20px;padding:28px">
        <p style="margin:0 0 4px;font-size:12px;letter-spacing:.16em;color:#d6ff3f;font-weight:700">GYMMANAGEMENT</p>
        <h1 style="margin:0 0 16px;font-size:22px">Your gym app login</h1>
        <p style="margin:0 0 16px;line-height:1.5;color:#d4d4d8">Assalam o Alaikum ${escapeHtml(firstName)}, ${escapeHtml(owner.name)} at ${escapeHtml(gymName)} created your member login.</p>
        <p style="margin:0 0 8px"><a href="${escapeHtml(loginUrl)}" style="color:#d6ff3f;font-weight:700">${escapeHtml(loginUrl)}</a></p>
        <p style="margin:16px 0 4px;color:#a1a1aa;font-size:13px">Email</p>
        <p style="margin:0 0 12px;font-weight:700">${escapeHtml(email)}</p>
        <p style="margin:0 0 4px;color:#a1a1aa;font-size:13px">Password</p>
        <p style="margin:0 0 20px;font-size:20px;font-weight:800;letter-spacing:.04em">${escapeHtml(password)}</p>
        <p style="margin:0 0 8px;line-height:1.5;color:#d4d4d8">You can change this password after you sign in, or tap Forgot password on the login page.</p>
        <p style="margin:0 0 24px"><a href="${escapeHtml(resetUrl)}" style="color:#d6ff3f">${escapeHtml(resetUrl)}</a></p>
        <p style="margin:0;color:#a1a1aa;font-size:13px">— ${escapeHtml(owner.name)}<br>${escapeHtml(gymName)}</p>
      </div>
    </div>
  `;
  await transporter().sendMail({
    // Sent by GymManagement under the gym's name; replies go to the gym owner.
    from: { name: gymName, address: env("GYMORA_SMTP_USER") },
    ...(owner?.email && { replyTo: { name: owner.name, address: owner.email } }),
    to: email,
    subject: `Your ${gymName} app login`,
    text,
    html,
  });
}

export async function notifyMemberLogin(store, vendorStore, { name, email, password }, gymId) {
  if (!mailConfigured()) {
    return {
      sent: false,
      error: "Login email was not sent. Set GYMORA_SMTP_USER and GYMORA_SMTP_PASS in backend/.env.",
    };
  }
  let gymName = "GymManagement";
  let slug = null;
  if (vendorStore) {
    const license = licenseFor(await vendorStore.snapshot(), gymId);
    if (license?.gymName) gymName = license.gymName;
    slug = license?.slug ?? null;
  }
  const owner = (await store.gymOwner()) ?? { name: gymName, email: null };
  try {
    await sendMemberWelcome({ owner, gymName, slug, memberName: name, email, password });
    return { sent: true };
  } catch (error) {
    console.error(error);
    return { sent: false, error: `Member was saved, but the login email failed: ${error.message}` };
  }
}
