const TZ = "Asia/Karachi";
const dateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const hourFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  hourCycle: "h23",
});
const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: TZ });

export function karachiDateKey(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  return dateFmt.format(date);
}

export function karachiHour(input) {
  const date = input instanceof Date ? input : new Date(input);
  return Number(hourFmt.format(date));
}

export function addDays(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function diffDays(from, to) {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

/** 0 = Monday … 6 = Sunday. */
export function dayIndex(iso) {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function weekMonday(iso) {
  return addDays(iso, -dayIndex(iso));
}

export function atKarachi(dateStr, hour, minute) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour - 5, minute, 0, 0)).toISOString();
}

export function monthEnd(key) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export function lastMonths(today, count) {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1)).toISOString().slice(0, 7),
  );
}

export function monthKey(dateStr) {
  return dateStr.slice(0, 7);
}

export function monthLabel(date = new Date()) {
  return monthFmt.format(date);
}
