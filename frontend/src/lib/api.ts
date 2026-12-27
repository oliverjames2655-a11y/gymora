import type { AppState, Product, Session } from "./types";
import type { Brand } from "./theme";
import type { PublicPlan, SignupResult } from "./signup";
import { ApiError, accessToken } from "./supabase";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4400";

let gymSlug: string | null = null;

/** The gym address the app is open at; the API refuses data for a gym it does not serve. */
export function setGymSlug(slug: string | null) {
  gymSlug = slug;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await accessToken();
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(gymSlug ? { "x-gym-slug": gymSlug } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new Error("API is not running. Start the backend on port 4400.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error || "Request failed");
  return body as T;
}

/** The version is part of the address, so a new photo is never hidden by the browser cache. */
export const productPhotoUrl = (product: Product) => `${API}/api/products/${encodeURIComponent(product.id)}/image?v=${product.imageVersion}`;

const request = (path: string, init?: RequestInit) => call<AppState>(path, init);

export const api = {
  brand: (slug?: string) => call<Brand>(`/api/brand${slug ? `/${encodeURIComponent(slug)}` : ""}`),
  plans: () => call<PublicPlan[]>("/api/plans"),
  signup: (body: unknown) => call<SignupResult>("/api/signup", { method: "POST", body: JSON.stringify(body) }),
  session: () => call<Session>("/api/session"),
  health: () => call<{ ok: boolean; auth: boolean; mail?: boolean }>("/api/health"),
  state: () => request("/api/state"),
  gate: () => call<{ code: string | null }>("/api/gate"),
  addMember: (body: unknown) => request("/api/members", { method: "POST", body: JSON.stringify(body) }),
  updateMember: (id: string, body: unknown) => request(`/api/members/${id}`, { method: "POST", body: JSON.stringify(body) }),
  grantLogin: (id: string, body: unknown) => request(`/api/members/${id}/login`, { method: "POST", body: JSON.stringify(body) }),
  renew: (id: string, body: unknown) => request(`/api/members/${id}/renew`, { method: "POST", body: JSON.stringify(body) }),
  demoPay: (id: string) => request(`/api/members/${id}/demo-pay`, { method: "POST" }),
  checkIn: (id: string, body: unknown) => request(`/api/members/${id}/checkin`, { method: "POST", body: JSON.stringify(body) }),
  createOrder: (body: unknown) => request("/api/orders", { method: "POST", body: JSON.stringify(body) }),
  doneOrder: (id: string) => request(`/api/orders/${id}/done`, { method: "POST" }),
  cancelOrder: (id: string) => request(`/api/orders/${id}/cancel`, { method: "POST" }),
  stock: (id: string, delta: number) => request(`/api/products/${id}/stock`, { method: "POST", body: JSON.stringify({ delta }) }),
  createProduct: (body: unknown) => request("/api/products", { method: "POST", body: JSON.stringify(body) }),
  updateProduct: (id: string, body: unknown) => request(`/api/products/${id}`, { method: "POST", body: JSON.stringify(body) }),
  addStaff: (body: unknown) => request("/api/users", { method: "POST", body: JSON.stringify(body) }),
  updateStaff: (id: string, body: unknown) => request(`/api/users/${id}`, { method: "POST", body: JSON.stringify(body) }),
  setTrainerMembers: (id: string, memberIds: string[]) => request(`/api/users/${id}/members`, { method: "POST", body: JSON.stringify({ memberIds }) }),
  setPermission: (body: unknown) => request("/api/permissions", { method: "POST", body: JSON.stringify(body) }),
  saveSettings: (body: unknown) => request("/api/settings", { method: "POST", body: JSON.stringify(body) }),
  saveEntrance: (body: { code: string } | { locked: boolean }) => request("/api/entrance", { method: "POST", body: JSON.stringify(body) }),
  createRoutine: (body: unknown) => request("/api/routines", { method: "POST", body: JSON.stringify(body) }),
  updateRoutine: (id: string, body: unknown) => request(`/api/routines/${id}`, { method: "POST", body: JSON.stringify(body) }),
  deleteRoutine: (id: string) => request(`/api/routines/${id}/delete`, { method: "POST" }),
  assignRoutine: (routineId: string | null, memberIds: string[]) => request("/api/routines/assign", { method: "POST", body: JSON.stringify({ routineId, memberIds }) }),
  workoutStreak: (id: string) => call<{ streak: number }>(`/api/members/${id}/streak`),
  logExercise: (id: string, body: unknown) => request(`/api/members/${id}/workout`, { method: "POST", body: JSON.stringify(body) }),
};
