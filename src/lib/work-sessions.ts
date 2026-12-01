/** Extra-hours rules. Pure and isomorphic. */
import { addDays, istInstant, parseClock } from "./time";

export const MAX_SESSION_HOURS = 12;

/** An end time at or before the start means the work ran past midnight. */
export function endsNextDay(start: string, end: string): boolean {
  return parseClock(end) <= parseClock(start);
}

export function sessionTimes(date: string, start: string, end: string) {
  return {
    startAt: istInstant(date, start),
    endAt: istInstant(endsNextDay(start, end) ? addDays(date, 1) : date, end),
  };
}
