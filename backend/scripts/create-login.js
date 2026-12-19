// Links a confirmed Supabase Auth user to an app role without changing their password.
// npm run create-login -- --as vendor-owner --email you@example.com --name "Your Name"
import "dotenv/config";
import { randomUUID } from "crypto";
import { parseArgs } from "util";
import { createClient } from "@supabase/supabase-js";
import { provisionLogin } from "../src/auth.js";

const { values } = parseArgs({
  options: {
    as: { type: "string" },
    email: { type: "string" },
    name: { type: "string" },
  },
});

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

const kinds = ["vendor-owner", "gym-owner", "gym-desk", "member"];
if (!kinds.includes(values.as)) fail(`--as must be one of: ${kinds.join(", ")}`);
const email = String(values.email ?? "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("--email is missing or invalid.");
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) fail("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env first.");

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const name = String(values.name ?? "").trim() || email.split("@")[0];

try {
  const { id } = await provisionLogin(supabase, email);
  const table = values.as === "member" ? "members" : values.as === "vendor-owner" ? "vendor_users" : "gym_staff";
  // Escape LIKE wildcards in addresses before doing a case-insensitive lookup.
  const pattern = email.replace(/[\\%_*]/g, "\\$&");
  const { data, error } = await supabase.from(table).select("id,email,auth_user_id").ilike("email", pattern);
  if (error) fail(`${error.message}. Apply supabase/schema.sql first.`);
  const matches = data.filter((row) => row.email.toLowerCase() === email);
  if (matches.length > 1) fail("More than one record has that email. Resolve the duplicate before linking.");
  const existing = matches[0];
  if (existing?.auth_user_id && existing.auth_user_id !== id) fail("This record is already linked to a different Auth user.");

  const link = { auth_user_id: id };
  if (table !== "members") Object.assign(link, { role: values.as === "gym-desk" ? "desk" : "owner", status: "active" });
  if (!existing && table === "members") fail("Add the member with this email in the gym app first.");
  const result = existing
    ? await supabase.from(table).update(link).eq("id", existing.id)
    : await supabase.from(table).insert({ id: randomUUID(), name, email, ...link });
  if (result.error) fail(result.error.message);
  console.log(`Linked ${email} as ${values.as}. Their existing password is unchanged.`);
} catch (error) {
  fail(error.message);
}
