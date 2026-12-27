import type { CheckinSource, Member } from "./types";

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function karachiKey(input: string | Date) {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function monthKey(iso: string) {
  return (iso.length === 10 ? iso : karachiKey(iso)).slice(0, 7);
}

export function shiftMonth(today: string, delta: number) {
  const [y, m] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export function rs(amount: number) {
  return `Rs ${amount.toLocaleString("en-PK")}`;
}

export function longDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function weekday(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function timeOf(at: string) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }).format(new Date(at));
}

export function clock(now = new Date()) {
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Karachi" }).format(now);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }).format(now);
  return `${date} at ${time.toLowerCase()} · PKT`;
}

export function lastSeen(at: string | null, today: string) {
  if (!at) return "No recent visits";
  const key = karachiKey(at);
  if (key === today) return "Today";
  if (key === addDays(today, -1)) return "Yesterday";
  return shortDate(key);
}

export function visitLabel(at: string, today: string) {
  const key = karachiKey(at);
  const day = key === today ? "Today" : key === addDays(today, -1) ? "Yesterday" : shortDate(key);
  return `${day}, ${timeOf(at)}`;
}

export function endsLabel(daysLeft: number) {
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)}d ago`;
  if (daysLeft === 0) return "Ends today";
  if (daysLeft === 1) return "Ends tomorrow";
  return `Ends in ${daysLeft} days`;
}

export function daysLabel(daysLeft: number) {
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)}d ago`;
  if (daysLeft === 0) return "Ends today";
  return `${daysLeft}d left`;
}

export function hourLabel(hour: number) {
  const normalized = ((hour % 24) + 24) % 24;
  const h = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${h}${normalized < 12 ? "am" : "pm"}`;
}

export function waLink(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function riskMessage(member: Member) {
  return `Assalam o Alaikum ${member.firstName}! GymManagement se baat ho rahi hai. Aap ko ${member.daysAbsent ?? "kai"} din se gym mein nahi dekha, sab khairiyat hai? Hum aap ko miss kar rahe hain. Aap ki membership ${longDate(member.endsOn)} tak active hai, jab dil kare aa jayein.`;
}

export function renewMessage(member: Member) {
  const when = member.daysLeft === 0 ? "today" : member.daysLeft === 1 ? "tomorrow" : `in ${member.daysLeft} days`;
  return `Assalam o Alaikum ${member.firstName}! Your GymManagement membership ends ${when} (${longDate(member.endsOn)}). Renew at the front desk or in the app.`;
}

export const SOURCE: Record<CheckinSource, string> = {
  qr: "QR scan",
  app: "App",
  desk: "Front desk",
};

export const CATEGORY = {
  pt: "PT sessions",
  diet: "Diet plans",
  protein: "Protein",
  gear: "Gear & accessories",
};
