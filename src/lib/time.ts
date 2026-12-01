/**
 * Date and time helpers. Pure and isomorphic: safe to import from client components.
 *
 * Calendar days are "YYYY-MM-DD" strings in IST; instants are Date / ISO strings in UTC.
 * India has no daylight saving, so IST is always exactly UTC+05:30.
 */
export const TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

type Instant = Date | string;
const toDate = (value: Instant) => (value instanceof Date ? value : new Date(value));

// ---- Calendar days ------------------------------------------------------

export function istDateOf(instant: Instant): string {
  return new Date(toDate(instant).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function todayIST(now: Date = new Date()): string {
  return istDateOf(now);
}

export function currentMonthIST(now: Date = new Date()): string {
  return todayIST(now).slice(0, 7);
}

/** True only for real calendar days ("2026-02-30" is rejected). */
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Inclusive number of days from start to end. */
export function daySpan(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
}

export function eachDate(start: string, end: string): string[] {
  const span = daySpan(start, end);
  return span > 0 ? Array.from({ length: span }, (_, i) => addDays(start, i)) : [];
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function monthBounds(month: string): { start: string; end: string } {
  const [year, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
}

// ---- Time of day --------------------------------------------------------

/** Minutes since IST midnight, 0–1439. */
export function minutesOfDayIST(instant: Instant): number {
  const ist = new Date(toDate(instant).getTime() + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

export function parseClock(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** "HH:MM" in IST for <input type="time">. */
export function toTimeInput(instant: Instant | null | undefined): string {
  if (!instant) return "";
  const minutes = minutesOfDayIST(instant);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Combine an IST calendar day with "HH:MM" into an ISO instant. */
export function istInstant(date: string, hhmm: string): string {
  return new Date(`${date}T${hhmm}:00+05:30`).toISOString();
}

// ---- Durations ----------------------------------------------------------

export function minutesBetween(start: Instant, end: Instant): number {
  return Math.max(0, Math.floor((toDate(end).getTime() - toDate(start).getTime()) / 60_000));
}

export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.round(total));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

/** Compact form for short spans: "26 min", "1h 5m". */
export function formatLate(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : formatMinutes(minutes);
}

// ---- Display ------------------------------------------------------------

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatTime(instant: Instant | null | undefined): string {
  return instant ? timeFormat.format(toDate(instant)).toUpperCase() : "—";
}

/** Format a calendar day, e.g. formatDay("2026-12-01") → "1 Dec 2026". */
export function formatDay(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }
): string {
  return new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`)
  );
}

export function formatMonth(month: string): string {
  return formatDay(`${month}-01`, { month: "long", year: "numeric" });
}

export function formatInstantDay(instant: Instant): string {
  return formatDay(istDateOf(instant));
}

export function formatHour(hour: number): string {
  if (hour === 24) return "midnight";
  const h = hour % 24;
  return `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "AM" : "PM"}`;
}
