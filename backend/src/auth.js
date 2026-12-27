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

function throwStaff(error) {
  if (/gym_staff_role_check/.test(error.message || "")) throw new HttpError(503, "Trainers are not set up yet. Run supabase/roles-migration.sql in the Supabase SQL editor.");
  if (error.code === "23505") throw new HttpError(409, "This email or login is already a gym user.");
  throw new HttpError(500, `Could not save the gym user (${error.message}).`);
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
      async staffOf() {
        return { id: null, gymId: null, role: "owner" };
      },
      async listGymStaff() {
        return [];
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
    // gymId null = legacy staff of the live gym, from before gym_id existed.
    async staffOf(userId) {
      const { data, error } = await admin.from("gym_staff").select("id,gym_id,role").eq("auth_user_id", userId).eq("status", "active").limit(1);
      if (error) throw new HttpError(500, `Could not check gym staff (${error.message}). Run supabase/gym-users-migration.sql.`);
      return data.length ? { id: data[0].id, gymId: data[0].gym_id ?? null, role: data[0].role } : null;
    },
    /** Every gym's users, or one gym's. */
    async listGymStaff(gym) {
      let query = admin.from("gym_staff").select("id,name,email,role,status,gym_id,auth_user_id,created_at").order("created_at");
      if (gym) query = gym.live ? query.or(`gym_id.eq.${gym.id},gym_id.is.null`) : query.eq("gym_id", gym.id);
      const { data, error } = await query;
      if (error) throw new HttpError(500, `Could not read gym users (${error.message}). Run supabase/gym-users-migration.sql.`);
      return data.map((row) => ({ id: row.id, name: row.name, email: row.email, role: row.role, status: row.status, gymId: row.gym_id, loginLinked: Boolean(row.auth_user_id), createdAt: row.created_at }));
    },
    async addGymStaff({ gymId, name, email, role, authUserId }) {
      const { error } = await admin.from("gym_staff").insert({ gym_id: gymId, name, email, role, status: "active", auth_user_id: authUserId });
      if (error) throwStaff(error);
    },
    async updateGymStaff(id, patch) {
      const { error } = await admin.from("gym_staff").update(patch).eq("id", id);
      if (error) throwStaff(error);
    },
    async deleteLogin(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    },
    createLogin: (email, password, options) => provisionLogin(admin, email, password, options),
  };
}
