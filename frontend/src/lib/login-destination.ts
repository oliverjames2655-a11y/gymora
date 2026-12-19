import type { Session } from "./types";

function safePath(next: string | null) {
  if (!next || !/^\/(?!\/)/.test(next) || /[\\\s\u0000-\u001f]/u.test(next)) return null;
  return new URL(next, "https://gymora.invalid");
}

function isVendorPath(path: string) {
  return path === "/vendor" || path.startsWith("/vendor/");
}

function isGymPath(path: string, staff: boolean) {
  return path === "/" || path === "/check-in" || (path === "/gate" && staff);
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
    return "/";
  }
  return null;
}
