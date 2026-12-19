import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const authEnabled = Boolean(url && key);
export const demoAvailable = process.env.NODE_ENV !== "production";

let client: SupabaseClient | null = null;

export function supabase() {
  if (!authEnabled || typeof window === "undefined") return null;
  client ??= createClient(url!, key!, { auth: { flowType: "pkce" } });
  return client;
}

export async function accessToken() {
  const sb = supabase();
  if (!sb) return null;
  const { data: user, error } = await sb.auth.getUser();
  if (error || !user.user) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function signOut() {
  const result = await supabase()?.auth.signOut({ scope: "local" });
  if (result?.error) throw result.error;
}

export function watchSignOut() {
  const subscription = supabase()?.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") window.location.replace(loginPath());
  });
  return () => subscription?.data.subscription.unsubscribe();
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function loginPath() {
  const path = window.location.pathname;
  if (path === "/login" || path === "/reset-password") return "/login";
  const here = `${path}${window.location.search}`;
  return `/login?next=${encodeURIComponent(here)}`;
}
