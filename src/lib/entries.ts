/** Rules shared by things employees enter for a day themselves: travel expenses and extra hours. */
import { addDays, todayIST } from "./time";

/** How far back an entry can be added, changed or deleted. */
export const ENTRY_WINDOW_DAYS = 31;

export function canEditEntry(date: string, today: string = todayIST()): boolean {
  return date <= today && date >= addDays(today, -ENTRY_WINDOW_DAYS);
}
