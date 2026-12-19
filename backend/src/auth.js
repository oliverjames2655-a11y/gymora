import { createClient } from "@supabase/supabase-js";
import { HttpError } from "./errors.js";

export async function provisionLogin(admin, email, password, options = {}) {
  if (password) {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (!error) return { id: data.user.id, existing: false };
    if (!["email_exists", "user_already_exists"].includes(error.code)) throw new HttpError(400, error.message);
    if (options.mustBeNew) throw new HttpError(409, "This email already has an app login. Use a different email.");
  }

  // An existing login may already serve another portal. Never overwrite its password.
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw new HttpError(502, "Could not look up the existing sign-in account.");
    const user = data.users.find((item) => item.email?.toLowerCase() === email);
    if (user) {
      if (!user.email_confirmed_at) throw new HttpError(409, "Ask this user to verify their email before granting access.");
      return { id: user.id, existing: true };
    }
    if (!data.nextPage) throw new HttpError(404, "No Supabase Auth user with that email. Create and confirm the account first.");
  }
}

export function createAuth() {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (Boolean(url) !== Boolean(key)) throw new Error("Set both backend Supabase variables, or clear both for local demo mode.");
  const enabled = Boolean(url && key);
  if (!enabled) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Refusing to start in production without Supabase: demo mode has no authentication.");
    }
    return {
      enabled: false,
      async identify() {
        return null;
      },
      async isGymStaff() {
        return true;
      },
    };
  }

  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    enabled: true,
    async identify(req) {
      const header = req.get("authorization") || "";
      if (!header.startsWith("Bearer ")) return null;
      const token = header.slice(7).trim();
      if (!token) return null;
      const { data, error } = await admin.auth.getUser(token);
      if (error && (!error.status || error.status >= 500)) throw new HttpError(503, "Sign-in service is temporarily unavailable.");
      if (error || !data.user?.email || !data.user.email_confirmed_at) return null;
      return { id: data.user.id, email: data.user.email.toLowerCase() };
    },
    async isGymStaff(userId) {
      const { data, error } = await admin.from("gym_staff").select("id").eq("auth_user_id", userId).eq("status", "active").limit(1);
      if (error) throw new HttpError(500, `Could not check gym staff (${error.message}). Run supabase/schema.sql.`);
      return data.length > 0;
    },
    createLogin: (email, password, options) => provisionLogin(admin, email, password, options),
  };
}
