import type { Session } from "./types";

function safePath(next: string | null) {
  if (!next || !/^\/(?!\/)/.test(next) || /[\\\s\u0000-\u001f]/u.test(next)) return null;
  return new URL(next, "https://gymora.invalid");
}

function isVendorPath(path: string) {
  return path === "/vendor" || path.startsWith("/vendor/");
}

const NOT_GYMS = new Set(["login", "vendor", "reset-password", "api", "check-in", "gate", "app", "signup", "about", "contact", "terms", "privacy", "refund-policy", "service-policy"]);

/** The gym slug in a gym-app path like /iron-republic/check-in, or null. */
export function gymSlugOf(path: string) {
  const match = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(?:check-in|gate))?\/?$/.exec(path);
  return match && !NOT_GYMS.has(match[1]) ? match[1] : null;
}

function isGymPath(path: string, staff: boolean) {
  return gymSlugOf(path) !== null && (staff || !/\/gate\/?$/.test(path));
}

export function loginDestination(next: string | null, session: Session) {
  if (!session.auth) return null;
  const gym = Boolean(session.staff || session.member);
  const url = safePath(next);
  const path = url?.pathname ?? "";
  const rest = url ? `${url.search}${url.hash}` : "";

  if (session.vendor) {
    if (url && isVendorPath(path)) return `${path}${rest}`;
    return "/vendor";
  }
  if (gym) {
    if (url && isGymPath(path, Boolean(session.staff))) return `${path}${rest}`;
    return session.gymSlug ? `/${session.gymSlug}` : "/app"; // the live gym
  }
  return null;
}
