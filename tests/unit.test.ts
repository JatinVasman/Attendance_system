import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { redact, redactJson } from "../src/lib/audit";
import { classifyShift, deriveDay, isPastRemarkDeadline, lateMinutes, parsePolicy, summarize } from "../src/lib/policy";
import { csvCell, dailySheet, summarySheet, toCsv } from "../src/lib/reports";
import { formatRupees, parseRupees } from "../src/lib/expenses";
import { sessionTimes } from "../src/lib/work-sessions";
import * as time from "../src/lib/time";

const policy = parsePolicy({});

describe("time", () => {
  test("the calendar day rolls over at IST midnight, not UTC", () => {
    assert.equal(time.todayIST(new Date("2026-12-01T18:29:59Z")), "2026-12-01");
    assert.equal(time.todayIST(new Date("2026-12-01T18:30:00Z")), "2026-12-02");
  });

  test("just after midnight is 00:xx, never 24:xx", () => {
    assert.equal(time.toTimeInput("2026-12-01T18:35:00Z"), "00:05");
  });

  test("rejects impossible dates and months", () => {
    assert.ok(time.isValidDate("2028-02-29"));
    for (const bad of ["2026-02-29", "2026-13-01", "2026-1-1", "", "today"]) assert.ok(!time.isValidDate(bad), bad);
    assert.ok(!time.isValidMonth("2026-13"));
  });

  test("ranges and months", () => {
    assert.deepEqual(time.eachDate("2026-12-31", "2027-01-02"), ["2026-12-31", "2027-01-01", "2027-01-02"]);
    assert.deepEqual(time.eachDate("2026-12-02", "2026-12-01"), []);
    assert.deepEqual(time.monthBounds("2028-02"), { start: "2028-02-01", end: "2028-02-29" });
    assert.equal(time.shiftMonth("2026-01", -1), "2025-12");
    assert.equal(time.weekdayOf("2026-12-06"), 0);
  });

  test("durations cross midnight and never go negative", () => {
    assert.equal(time.minutesBetween("2026-11-15T22:30:00Z", "2026-11-16T06:45:00Z"), 495);
    assert.equal(time.minutesBetween("2026-11-16T06:45:00Z", "2026-11-15T22:30:00Z"), 0);
    assert.equal(time.formatMinutes(495), "8h 15m");
  });

  test("IST input round-trips", () => {
    assert.equal(time.toTimeInput(time.istInstant("2026-12-01", "09:05")), "09:05");
  });
});

describe("policy", () => {
  test("shift length decides the status", () => {
    assert.equal(classifyShift(7 * 60, policy), "PRESENT");
    assert.equal(classifyShift(7 * 60 - 1, policy), "HALF_DAY");
    assert.equal(classifyShift(4 * 60, policy), "HALF_DAY");
    assert.equal(classifyShift(4 * 60 - 1, policy), "PENDING_REVIEW");
    assert.equal(classifyShift(5, parsePolicy({ autoStatusEnabled: "false" })), "PRESENT");
  });

  test("lateness starts after the grace period and counts from opening time", () => {
    const at = (hhmm: string) => lateMinutes(time.istInstant("2026-12-01", hhmm), "2026-12-01", policy);
    assert.equal(at("09:00"), 0);
    assert.equal(at("10:15"), 0);
    assert.equal(at("10:16"), 16);
  });

  test("remark deadline, including midnight", () => {
    const at = (hhmm: string, p = parsePolicy({ remarkDeadlineHour: "21" })) => isPastRemarkDeadline(new Date(time.istInstant("2026-12-01", hhmm)), p);
    assert.ok(!at("20:59"));
    assert.ok(at("21:00"));
    assert.ok(!at("00:10"), "a new day is open again");
    assert.ok(!at("23:59", policy), "open until midnight unless changed");
  });

  test("bad stored settings fall back to defaults", () => {
    const p = parsePolicy({ fullDayHours: "abc", weeklyOffDays: "0,9,x,6", lateGraceMinutes: "0" });
    assert.equal(p.fullDayHours, 7);
    assert.deepEqual(p.weeklyOffDays, [0, 6]);
    assert.equal(p.lateGraceMinutes, 0);
    assert.deepEqual(parsePolicy({ weeklyOffDays: "" }).weeklyOffDays, []);
  });
});

const now = new Date(time.istInstant("2026-12-02", "12:00")); // a Wednesday
const derive = (date: string, extra: Partial<Parameters<typeof deriveDay>[0]> = {}) =>
  deriveDay({ date, policy, joinedOn: "2026-11-20", now, ...extra });
const record = (attendanceDate: string, status: string, checkIn?: string, checkOut?: string) => ({
  id: "r",
  attendanceDate,
  status,
  remark: null,
  checkIn: checkIn ? time.istInstant(attendanceDate, checkIn) : null,
  checkOut: checkOut ? time.istInstant(attendanceDate, checkOut) : null,
});

describe("derived days", () => {
  test("days without a record", () => {
    assert.equal(derive("2026-12-01").status, "ABSENT");
    assert.equal(derive("2026-12-02").status, "NOT_MARKED");
    assert.equal(derive("2026-12-03").status, "UPCOMING");
    assert.equal(derive("2026-11-29").status, "WEEKLY_OFF");
    assert.equal(derive("2026-11-19").status, "NOT_JOINED");
    const holiday = { date: "2026-12-01", name: "Founders' Day", type: "PUBLIC" };
    assert.equal(derive("2026-12-01", { holiday }).status, "HOLIDAY");
    assert.equal(derive("2026-12-01", { holiday: { ...holiday, type: "OPTIONAL" } }).status, "ABSENT");
  });

  test("a record always wins over the calendar", () => {
    const day = derive("2026-11-29", { record: record("2026-11-29", "PRESENT", "10:00", "18:00") });
    assert.equal(day.status, "PRESENT");
    assert.equal(day.minutes, 480);
  });

  test("a check-out is only missing once the shift can no longer be open", () => {
    assert.ok(derive("2026-12-01", { record: record("2026-12-01", "PRESENT", "10:00") }).missingCheckOut);
    assert.ok(!derive("2026-12-01", { record: record("2026-12-01", "PRESENT", "22:00") }).missingCheckOut);
  });

  test("extra hours are counted apart and do not change the status", () => {
    const sessions = [
      { startAt: time.istInstant("2026-12-01", "23:00"), endAt: time.istInstant("2026-12-02", "01:30"), description: "Release" },
    ];
    const day = derive("2026-12-01", { sessions });
    assert.deepEqual([day.status, day.minutes, day.extraMinutes], ["ABSENT", 0, 150]);
    assert.equal(summarize([day]).extraMinutes, 150);
    assert.equal(
      dailySheet([{ user: { id: "1", employeeCode: "E", name: "E" }, days: [day] }]).rows[0]["Extra Work"],
      "11:00 PM–01:30 AM Release"
    );
  });

  test("summary", () => {
    const days = [
      derive("2026-11-30", { record: record("2026-11-30", "PRESENT", "10:30", "18:30") }),
      derive("2026-12-01", { record: record("2026-12-01", "HALF_DAY", "10:00", "15:00") }),
      derive("2026-11-28"),
      derive("2026-11-29"),
      derive("2026-12-03"),
    ];
    const s = summarize(days);
    assert.deepEqual(
      [s.present, s.halfDays, s.absent, s.late, s.minutes, s.averageMinutes, s.attendanceRate],
      [1, 1, 1, 1, 780, 390, 50]
    );
    assert.equal(summarize([]).attendanceRate, 0);
  });
});

describe("working days", () => {
  const month = (records: Record<string, string>, holidays: string[], joinedOn: string, at = now) =>
    time.eachDate("2026-11-01", "2026-11-30").map((date) =>
      deriveDay({
        date,
        policy,
        joinedOn,
        now: at,
        record: records[date] ? record(date, records[date]) : undefined,
        holiday: holidays.includes(date) ? { date, name: "Diwali", type: "PUBLIC" } : undefined,
      })
    );
  const nov = (d: number) => `2026-11-${String(d).padStart(2, "0")}`;
  const diwali = [7, 8, 9].map(nov);
  const counts = (days: ReturnType<typeof month>) => {
    const s = summarize(days);
    return [s.workingDays, s.daysWorked];
  };

  test("a real November: five Sundays, Diwali overlapping one, a half day, account created late", () => {
    const worked = [2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 23, 24, 25, 26, 27, 28, 30];
    const records = Object.fromEntries(worked.map((d) => [nov(d), "PRESENT"]));
    assert.deepEqual(counts(month({ ...records, [nov(21)]: "HALF_DAY" }, diwali, nov(16))), [23, 22.5]);
  });

  test("days before joining are not expected; leave and absences are", () => {
    assert.deepEqual(counts(month({ [nov(17)]: "LEAVE" }, diwali, nov(16))), [13, 0]);
  });

  test("the whole month is expected even when part of it is still to come", () => {
    const midMonth = new Date(time.istInstant(nov(10), "12:00"));
    assert.deepEqual(counts(month({}, [], "2026-10-01", midMonth)), [25, 0]);
  });

  test("working on an off day adds to days worked only", () => {
    assert.deepEqual(counts(month({ [nov(15)]: "PRESENT" }, [], "2026-10-01")), [25, 1]);
  });

  test("a day an admin marks off is no longer expected", () => {
    assert.deepEqual(counts(month({ [nov(16)]: "HOLIDAY" }, [], "2026-10-01")), [24, 0]);
  });
});

describe("reports", () => {
  const data = [
    {
      user: { id: "1", employeeCode: "EMP001", name: "Asha" },
      days: [{ ...derive("2026-12-01"), remark: '=HYPERLINK("http://evil")' }, derive("2026-12-03")],
    },
  ];

  test("CSV cells cannot run as formulas", () => {
    for (const start of ["=", "+", "-", "@", "\t"]) assert.equal(csvCell(`${start}x`), `"'${start}x"`);
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell(-5), '"-5"');
    assert.ok(toCsv(dailySheet(data)).includes(`"'=HYPERLINK(""http://evil"")"`));
  });

  test("absences are listed, future days are not, and empty reports keep headers", () => {
    assert.deepEqual(dailySheet(data).rows.map((r) => r.Status), ["ABSENT"]);
    assert.equal(summarySheet(data, new Map(), 31).rows[0].Absent, 1);
    assert.equal(summarySheet(data, new Map([["1", 12050]]), 31).rows[0]["Travel Expense (₹)"], 120.5);
    assert.ok(toCsv(dailySheet([])).startsWith('﻿"Employee Code"'));
  });
});

describe("rupees", () => {
  test("parse exactly, reject everything else", () => {
    assert.equal(parseRupees("19.99"), 1999);
    assert.equal(parseRupees("1.1"), 110);
    assert.equal(parseRupees(" 250 "), 25000);
    for (const bad of ["", ".", "1.", "-1", "1,000", "1.005", "1e3", "NaN"]) assert.equal(parseRupees(bad), null, bad);
  });

  test("format with Indian grouping", () => {
    assert.equal(formatRupees(12345650), "₹1,23,456.50");
    assert.equal(formatRupees(5000), "₹50.00");
  });
});

describe("extra hours", () => {
  test("an end time at or before the start is the next morning", () => {
    assert.deepEqual(sessionTimes("2026-12-01", "05:00", "07:30"), {
      startAt: time.istInstant("2026-12-01", "05:00"),
      endAt: time.istInstant("2026-12-01", "07:30"),
    });
    assert.equal(sessionTimes("2026-12-01", "23:00", "01:00").endAt, time.istInstant("2026-12-02", "01:00"));
  });
});

describe("audit", () => {
  test("credentials are redacted at any depth", () => {
    assert.deepEqual(redact({ name: "A", newPassword: "x", nested: [{ passwordHash: "y" }], resetPassword: true }), {
      name: "A",
      newPassword: "[redacted]",
      nested: [{ passwordHash: "[redacted]" }],
      resetPassword: true,
    });
    assert.equal(redactJson('{"password":"x"}'), '{"password":"[redacted]"}');
    assert.equal(redactJson("not json"), "not json");
    assert.equal(redactJson(null), null);
  });
});
