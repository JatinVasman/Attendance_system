import type { Day, Summary } from "@/lib/policy";

export interface MonthData {
  month: string;
  days: Day[];
  summary: Summary;
  fullDayHours: number;
}
