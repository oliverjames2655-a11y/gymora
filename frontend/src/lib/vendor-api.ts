import type { VendorState } from "./vendor-types";
import { ApiError, accessToken, authEnabled } from "./supabase";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

let actorId: string | null = null;

export function setVendorActor(id: string | null) {
  actorId = id;
}

async function request(path: string, init?: RequestInit): Promise<VendorState> {
  const token = await accessToken();
  let res: Response;
  try {
    res = await fetch(`${API}/api/vendor${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(!authEnabled && actorId ? { "x-vendor-user": actorId } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new Error("API is not running. Start the backend on port 4000.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error || "Request failed");
  return body as VendorState;
}

const send = (method: string, path: string, body?: unknown) =>
  request(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

export const vendorApi = {
  state: () => request("/state"),
  onboardGym: (body: unknown) => send("POST", "/gyms", body),
  updateGym: (id: string, body: unknown) => send("PATCH", `/gyms/${id}`, body),
  changePlan: (id: string, body: unknown) => send("POST", `/gyms/${id}/plan`, body),
  renew: (id: string, body: unknown) => send("POST", `/gyms/${id}/renew`, body),
  suspend: (id: string, body: unknown) => send("POST", `/gyms/${id}/suspend`, body),
  reactivate: (id: string) => send("POST", `/gyms/${id}/reactivate`),
  cancel: (id: string, body: unknown) => send("POST", `/gyms/${id}/cancel`, body),
  addGymUser: (id: string, body: unknown) => send("POST", `/gyms/${id}/users`, body),
  addNote: (id: string, text: string) => send("POST", `/gyms/${id}/notes`, { text }),
  payInvoice: (id: string, method: string) => send("POST", `/invoices/${id}/pay`, { method }),
  voidInvoice: (id: string) => send("POST", `/invoices/${id}/void`),
  updatePlan: (id: string, body: unknown) => send("PATCH", `/plans/${id}`, body),
  addUser: (body: unknown) => send("POST", "/users", body),
  updateUser: (id: string, body: unknown) => send("PATCH", `/users/${id}`, body),
  removeUser: (id: string) => send("DELETE", `/users/${id}`),
};

export const INVOICE_METHODS = ["Bank transfer", "JazzCash", "Easypaisa", "Card"];
