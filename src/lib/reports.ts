import * as XLSX from "xlsx";
import type { EmployeeDays } from "./attendance";
import { summarize } from "./policy";
import { formatMinutes, formatTime } from "./time";

export type Row = Record<string, string | number>;
export interface Sheet {
  name: string;
  columns: string[];
  rows: Row[];
}

const DAILY_COLUMNS = [
  "Employee Code",
  "Employee Name",
  "Date",
  "Check In",
  "Check Out",
  "Duration",
  "Late By (min)",
  "Status",
  "Remark",
  "Extra Hours",
  "Extra Work",
];

/** One row per employee per day, absences included; future days and days before joining left out. */
export function dailySheet(data: EmployeeDays[]): Sheet {
  const rows = data
    .flatMap(({ user, days }) => days.map((day) => ({ user, day })))
    .filter(({ day }) => day.extraMinutes > 0 || (day.status !== "UPCOMING" && day.status !== "NOT_JOINED"))
    .sort(
      (a, b) => a.day.date.localeCompare(b.day.date) || a.user.employeeCode.localeCompare(b.user.employeeCode)
    )
    .map(({ user, day }) => ({
      "Employee Code": user.employeeCode,
      "Employee Name": user.name,
      Date: day.date,
      "Check In": day.checkIn ? formatTime(day.checkIn) : "",
      "Check Out": day.checkOut ? formatTime(day.checkOut) : day.missingCheckOut ? "Missing" : "",
      Duration: day.minutes ? formatMinutes(day.minutes) : "",
      "Late By (min)": day.lateBy || "",
      Status: day.status,
      Remark: day.remark ?? "",
      "Extra Hours": day.extraMinutes ? formatMinutes(day.extraMinutes) : "",
      "Extra Work": day.extraWork
        .map((w) => `${formatTime(w.startAt)}–${formatTime(w.endAt)} ${w.description}`)
        .join("; "),
    }));
  return { name: "Attendance", columns: DAILY_COLUMNS, rows };
}

const SUMMARY_COLUMNS = [
  "Employee Code",
  "Employee Name",
  "Month Days",
  "Working Days",
  "Days Worked",
  "Present",
  "Half Days",
  "Leave",
  "Absent",
  "Pending Review",
  "Late Arrivals",
  "Missing Check-outs",
  "Shift Hours",
  "Extra Hours",
  "Total Hours",
  "Average Day",
  "Attendance %",
  "Travel Expense (₹)",
];

const hours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

export function summarySheet(
  data: EmployeeDays[],
  expensePaise: ReadonlyMap<string, number>,
  monthDays: number
): Sheet {
  const rows = data.map(({ user, days }) => {
    const s = summarize(days);
    return {
      "Employee Code": user.employeeCode,
      "Employee Name": user.name,
      "Month Days": monthDays,
      "Working Days": s.workingDays,
      "Days Worked": s.daysWorked,
      Present: s.present,
      "Half Days": s.halfDays,
      Leave: s.leave,
      Absent: s.absent,
      "Pending Review": s.pendingReview,
      "Late Arrivals": s.late,
      "Missing Check-outs": s.missingCheckOuts,
      "Shift Hours": hours(s.minutes),
      "Extra Hours": hours(s.extraMinutes),
      "Total Hours": hours(s.minutes + s.extraMinutes),
      "Average Day": formatMinutes(s.averageMinutes),
      "Attendance %": s.attendanceRate,
      "Travel Expense (₹)": (expensePaise.get(user.id) ?? 0) / 100,
    };
  });
  return { name: "Summary", columns: SUMMARY_COLUMNS, rows };
}

/**
 * Remarks are typed by employees and opened by admins in Excel, where a leading = + - @ would
 * execute as a formula. Prefixing with an apostrophe makes the cell plain text.
 */
export function csvCell(value: string | number): string {
  const text = String(value);
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv({ columns, rows }: Sheet): string {
  const lines = [columns, ...rows.map((row) => columns.map((c) => row[c] ?? ""))];
  // The byte-order mark makes Excel read the file as UTF-8.
  return "﻿" + lines.map((line) => line.map(csvCell).join(",")).join("\r\n");
}

export function toXlsx(sheets: Sheet[]): Buffer {
  const book = XLSX.utils.book_new();
  for (const { name, columns, rows } of sheets) {
    const sheet = XLSX.utils.json_to_sheet(rows, { header: columns });
    sheet["!cols"] = columns.map((column) => ({
      wch: Math.min(50, Math.max(column.length, ...rows.map((r) => String(r[column] ?? "").length)) + 2),
    }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  }
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" });
}
