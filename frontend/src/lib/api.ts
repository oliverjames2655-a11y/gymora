import type { AppState, Session } from "./types";
import type { Brand } from "./theme";
import { ApiError, accessToken } from "./supabase";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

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
    throw new Error("API is not running. Start the backend on port 4000.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error || "Request failed");
  return body as T;
}

const request = (path: string, init?: RequestInit) => call<AppState>(path, init);

export const api = {
  brand: (slug?: string) => call<Brand>(`/api/brand${slug ? `/${encodeURIComponent(slug)}` : ""}`),
  session: () => call<Session>("/api/session"),
  health: () => call<{ ok: boolean; auth: boolean; mail?: boolean }>("/api/health"),
  state: () => request("/api/state"),
  gate: () => call<{ code: string; secondsLeft: number; windowSeconds: number }>("/api/gate"),
  addMember: (body: unknown) => request("/api/members", { method: "POST", body: JSON.stringify(body) }),
  grantLogin: (id: string, body: unknown) => request(`/api/members/${id}/login`, { method: "POST", body: JSON.stringify(body) }),
  renew: (id: string, body: unknown) => request(`/api/members/${id}/renew`, { method: "POST", body: JSON.stringify(body) }),
  demoPay: (id: string) => request(`/api/members/${id}/demo-pay`, { method: "POST" }),
  checkIn: (id: string, body: unknown) => request(`/api/members/${id}/checkin`, { method: "POST", body: JSON.stringify(body) }),
  createOrder: (body: unknown) => request("/api/orders", { method: "POST", body: JSON.stringify(body) }),
  doneOrder: (id: string) => request(`/api/orders/${id}/done`, { method: "POST" }),
  cancelOrder: (id: string) => request(`/api/orders/${id}/cancel`, { method: "POST" }),
  stock: (id: string, delta: number) => request(`/api/products/${id}/stock`, { method: "POST", body: JSON.stringify({ delta }) }),
};
