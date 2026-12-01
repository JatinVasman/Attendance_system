import { z } from "zod";
import { loadDays } from "@/lib/attendance";
import { requireAdmin } from "@/lib/auth";
import { expenseTotals } from "@/lib/expense-totals";
import { dateSchema, handler, HttpError, monthSchema, ok, parseQuery } from "@/lib/http";
import { dailySheet, summarySheet, toCsv, toXlsx } from "@/lib/reports";
import { getPolicy } from "@/lib/settings";
import { currentMonthIST, daySpan, monthBounds, todayIST } from "@/lib/time";

const schema = z.object({
  /** daily: one date. monthly: totals per employee. detailed: every day of a month. */
  type: z.enum(["daily", "monthly", "detailed"]).default("detailed"),
  date: dateSchema.optional(),
  month: monthSchema.optional(),
  userId: z.string().optional(),
  format: z.enum(["json", "csv", "xlsx"]).default("json"),
});

export const GET = handler(async (req) => {
  await requireAdmin();
  const { type, date, month, userId, format } = parseQuery(req, schema);
  const now = new Date();

  const period = type === "daily" ? (date ?? todayIST(now)) : (month ?? currentMonthIST(now));
  const range = type === "daily" ? { start: period, end: period } : monthBounds(period);
  const expenses = type === "monthly" ? await expenseTotals({ ...range, userId }) : new Map<string, number>();
  const data = await loadDays({
    ...range,
    userId,
    policy: await getPolicy(),
    now,
    alsoInclude: new Set(expenses.keys()),
  });
  if (userId && data.length === 0) throw new HttpError(404, "Employee not found");

  const sheet = type === "monthly" ? summarySheet(data, expenses, daySpan(range.start, range.end)) : dailySheet(data);
  if (format === "json") return ok({ period, columns: sheet.columns, rows: sheet.rows, total: sheet.rows.length });

  const filename = `attendance-${type}-${period}.${format}`;
  const headers = {
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  };
  if (format === "csv") {
    return new Response(toCsv(sheet), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  }

  // A monthly workbook carries the day-by-day log behind its totals.
  const sheets = type === "monthly" ? [sheet, dailySheet(data)] : [sheet];
  return new Response(new Uint8Array(toXlsx(sheets)), {
    headers: {
      ...headers,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  });
});
