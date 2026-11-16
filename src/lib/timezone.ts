import { format } from "date-fns";
import { toZonedTime, fromZonedTime } from "date-fns-tz";

export const IST_TIMEZONE = "Asia/Kolkata";

export function getISTDate(): string {
  const now = new Date();
  const istDate = toZonedTime(now, IST_TIMEZONE);
  return format(istDate, "yyyy-MM-dd");
}

export function formatISTTime(date: Date): string {
  const istDate = toZonedTime(date, IST_TIMEZONE);
  return format(istDate, "hh:mm a");
}

export function formatISTDate(date: Date): string {
  const istDate = toZonedTime(date, IST_TIMEZONE);
  return format(istDate, "dd MMM yyyy");
}

export function formatISTDateTime(date: Date): string {
  const istDate = toZonedTime(date, IST_TIMEZONE);
  return format(istDate, "dd MMM yyyy, hh:mm a");
}

export function calculateDuration(start: Date, end: Date): { hours: number; minutes: number; totalMinutes: number } {
  const totalMinutes = Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return { hours, minutes, totalMinutes };
}

export function formatDuration(hours: number, minutes: number): string {
  return `${hours}h ${minutes}m`;
}
