import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import * as XLSX from "xlsx";
import { Browser, start, stop } from "./harness";
import { addDays, istDateOf, istInstant, minutesBetween, monthBounds, todayIST, toTimeInput, weekdayOf } from "../src/lib/time";
import type { PrismaClient } from "@prisma/client";

const PASSWORD = "Correct-horse-1";
const HOUR = 3_600_000;

let prisma: PrismaClient;
let ids: Record<string, string>;
const admin = new Browser();
const alice = new Browser();
const bob = new Browser();

const today = todayIST();
/** The first working day (not Sunday) at least `offset` days from today. */
const workday = (offset: number) => {
  let date = addDays(today, offset);
  while (weekdayOf(date) === 0) date = addDays(date, 1);
  return date;
};

async function reset() {
  await prisma.attendance.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.travelExpense.deleteMany();
  await prisma.workSession.deleteMany();
  await prisma.workTimer.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.setting.deleteMany();
  // Keep remark tests independent of the time of day they run at.
  await prisma.setting.create({ data: { key: "remarkDeadlineHour", value: "24" } });
}

const todayRecord = (code: string) =>
  prisma.attendance.findUnique({ where: { userId_attendanceDate: { userId: ids[code], attendanceDate: today } } });

before(async () => {
  await start();
  ({ prisma } = await import("../src/lib/db"));
  const { hashPassword } = await import("../src/lib/password");
  const passwordHash = await hashPassword(PASSWORD);
  for (const [employeeCode, name, role] of [
    ["ADMIN001", "Admin", "ADMIN"],
    ["EMP001", "Alice", "EMPLOYEE"],
    ["EMP002", "Bob", "EMPLOYEE"],
  ]) {
    await prisma.user.create({
      data: {
        employeeCode,
        name,
        role,
        passwordHash,
        mustChangePassword: false,
        createdAt: new Date(Date.now() - 60 * 24 * HOUR),
      },
    });
  }
  ids = Object.fromEntries((await prisma.user.findMany()).map((u) => [u.employeeCode, u.id]));
  await reset();
  assert.equal((await admin.login("ADMIN001", PASSWORD, "admin")).status, 200);
  assert.equal((await alice.login("emp001", PASSWORD)).status, 200, "IDs are case-insensitive");
  assert.equal((await bob.login("EMP002", PASSWORD)).status, 200);
});

after(async () => {
  await prisma?.$disconnect();
  await stop();
});

describe("sign-in and sessions", () => {
  test("wrong password, unknown user and inactive user look identical", async () => {
    await prisma.user.create({
      data: { employeeCode: "GONE1", name: "Gone", passwordHash: "x", isActive: false },
    });
    const browser = new Browser();
    const results = [
      await browser.login("EMP001", "nope"),
      await browser.login("NOBODY", "nope"),
      await browser.login("GONE1", "nope"),
    ];
    for (const r of results) assert.deepEqual([r.status, r.error], [401, "Incorrect ID or password"]);
    await prisma.user.delete({ where: { employeeCode: "GONE1" } });
  });

  test("an employee cannot sign in to the admin portal, and gets no session", async () => {
    const browser = new Browser();
    assert.equal((await browser.login("EMP001", PASSWORD, "admin")).status, 403);
    assert.equal(browser.cookies.size, 0);
  });

  test("repeated failures are rate limited", async () => {
    const browser = new Browser();
    const statuses = [];
    for (let i = 0; i < 9; i++) statuses.push((await browser.login("RATE1", "nope")).status);
    assert.equal(statuses.at(-1), 429);
    assert.equal(statuses[0], 401);
  });

  test("session cookies are HttpOnly and only a hash is stored", async () => {
    const browser = new Browser();
    const { raw } = await browser.login("EMP002", PASSWORD);
    assert.match(raw.headers.getSetCookie().join(), /HttpOnly/i);
    assert.match(raw.headers.getSetCookie().join(), /SameSite=lax/i);
    const token = browser.cookies.get("session_token")!;
    assert.equal(await prisma.session.count({ where: { tokenHash: token } }), 0);
    await browser.post("/api/auth/logout?portal=employee");
    browser.cookies.set("session_token", token);
    assert.equal((await browser.get("/api/auth/me")).status, 401, "logout revokes the session on the server");
  });

  test("portals are independent within one browser", async () => {
    const browser = new Browser();
    await browser.login("ADMIN001", PASSWORD, "admin");
    await browser.login("EMP001", PASSWORD);
    assert.equal((await browser.get("/api/auth/me?portal=employee")).data.user.employeeCode, "EMP001");
    assert.equal((await browser.get("/api/auth/me?portal=admin")).data.user.employeeCode, "ADMIN001");
    await browser.post("/api/auth/logout?portal=admin");
    assert.equal((await browser.get("/api/auth/me?portal=admin")).status, 401);
    assert.equal((await browser.get("/api/auth/me?portal=employee")).status, 200);
  });

  test("an employee token in the admin cookie is rejected", async () => {
    const browser = new Browser();
    browser.cookies.set("admin_session_token", alice.cookies.get("session_token")!);
    assert.equal((await browser.get("/api/admin/employees")).status, 401);
  });

  test("expired sessions are rejected", async () => {
    const browser = new Browser();
    await browser.login("EMP002", PASSWORD);
    await prisma.session.updateMany({
      where: { userId: ids.EMP002 },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    assert.equal((await browser.get("/api/auth/me")).status, 401);
    assert.equal((await bob.login("EMP002", PASSWORD)).status, 200);
  });

  test("cross-origin writes are blocked", async () => {
    const r = await alice.call("POST", "/api/attendance/check-in", undefined, { origin: "https://evil.example" });
    assert.equal(r.status, 403);
    assert.equal(await todayRecord("EMP001"), null);
  });
});

describe("access control", () => {
  const ADMIN_ROUTES = ["dashboard", "attendance", "employees", "employees/options", "leaves", "remarks", "expenses", "reports", "holidays", "audit-logs", "settings"];

  test("every admin endpoint refuses employees and anonymous visitors", async () => {
    for (const route of ADMIN_ROUTES) {
      assert.equal((await alice.get(`/api/admin/${route}`)).status, 401, route);
      assert.equal((await new Browser().get(`/api/admin/${route}`)).status, 401, route);
      assert.equal((await admin.get(`/api/admin/${route}`)).status, 200, route);
    }
  });

  test("admins cannot clock in", async () => {
    assert.equal((await admin.post("/api/attendance/check-in")).status, 401);
  });

  test("pages redirect without a cookie", async () => {
    const visit = async (url: string) => (await new Browser().send("GET", url)).headers.get("location");
    assert.match((await visit("/dashboard"))!, /\/login$/);
    assert.match((await visit("/admin/dashboard"))!, /\/admin\/login$/);
  });

  test("a forged cookie never renders portal content", async () => {
    const browser = new Browser();
    browser.cookies.set("admin_session_token", "forged");
    const html = await (await browser.send("GET", "/admin/dashboard")).text();
    assert.ok(!html.includes("Sign out"));
  });

  test("security headers are set", async () => {
    const { headers } = await new Browser().send("GET", "/login");
    assert.equal(headers.get("x-frame-options"), "DENY");
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(headers.get("x-powered-by"), null);
  });
});

describe("malformed input", () => {
  test("is answered with a 400 or sensible default, never a 500", async () => {
    const cases: [string, string, unknown?][] = [
      ["GET", "/api/admin/attendance?date=2026-02-31"],
      ["GET", "/api/admin/reports?month=2026-13"],
      ["GET", "/api/admin/reports?format=pdf"],
      ["POST", "/api/admin/attendance", "{not json"],
      ["POST", "/api/admin/attendance", { userId: ids.EMP001, attendanceDate: today, checkIn: "soon", status: "PRESENT", reason: "x" }],
      ["PATCH", "/api/admin/settings", { officeStartTime: "99:99" }],
      ["PATCH", "/api/admin/settings", { unknownSetting: "x" }],
    ];
    for (const [method, url, body] of cases) {
      assert.equal((await admin.call(method, url, body)).status, 400, url);
    }
    assert.equal((await admin.get("/api/admin/attendance?page=-5&limit=abc")).data.page, 1);
    assert.equal((await admin.patch("/api/admin/attendance/missing", { reason: "x" })).status, 404);
  });
});

describe("clocking in and out", () => {
  test("a full day", async () => {
    await reset();
    assert.equal((await alice.post("/api/attendance/check-out")).status, 409);
    assert.equal((await alice.post("/api/attendance/check-in")).data.attendance.status, "PRESENT");
    assert.equal((await alice.post("/api/attendance/check-in")).status, 409);
    await prisma.attendance.updateMany({
      where: { userId: ids.EMP001 },
      data: { checkIn: new Date(Date.now() - 8 * HOUR) },
    });
    const out = await alice.post("/api/attendance/check-out");
    assert.equal(out.data.attendance.status, "PRESENT");
    assert.equal(out.data.formatted, "8h 0m");
    assert.equal((await alice.post("/api/attendance/check-out")).status, 409);
  });

  test("short shifts are classified by the office rules", async () => {
    for (const [hours, expected] of [[5, "HALF_DAY"], [1, "PENDING_REVIEW"]] as const) {
      await reset();
      await alice.post("/api/attendance/check-in");
      await prisma.attendance.updateMany({ data: { checkIn: new Date(Date.now() - hours * HOUR) } });
      assert.equal((await alice.post("/api/attendance/check-out")).data.attendance.status, expected);
    }
  });

  test("simultaneous check-ins record exactly one", async () => {
    await reset();
    const results = await Promise.all(Array.from({ length: 6 }, () => alice.post("/api/attendance/check-in")));
    assert.equal(results.filter((r) => r.status === 200).length, 1, results.map((r) => r.status).join());
    assert.equal(await prisma.attendance.count(), 1);
  });

  test("a remark written before check-in is kept", async () => {
    await reset();
    await alice.post("/api/attendance/remark", { remark: "Early start" });
    assert.equal((await todayRecord("EMP001"))!.status, "PENDING_REVIEW");
    await alice.post("/api/attendance/check-in");
    const record = (await todayRecord("EMP001"))!;
    assert.deepEqual([record.status, record.remark], ["PRESENT", "Early start"]);
  });

  test("a shift that began yesterday can be checked out today", async () => {
    await reset();
    const yesterday = addDays(today, -1);
    await prisma.attendance.create({
      data: {
        userId: ids.EMP001,
        attendanceDate: yesterday,
        checkIn: new Date(Date.now() - 9 * HOUR),
        status: "PRESENT",
      },
    });
    assert.equal((await alice.post("/api/attendance/check-in")).status, 409);
    const out = await alice.post("/api/attendance/check-out");
    assert.deepEqual([out.status, out.data.attendance.attendanceDate], [200, yesterday]);
  });

  test("a forgotten check-out does not block the next day, and is reported", async () => {
    await reset();
    const day = addDays(today, -1);
    await prisma.attendance.create({
      data: { userId: ids.EMP001, attendanceDate: day, checkIn: new Date(Date.now() - 20 * HOUR), status: "PRESENT" },
    });
    assert.equal((await alice.post("/api/attendance/check-in")).status, 200);
    assert.equal((await admin.get("/api/admin/attendance?issue=missing_checkout")).data.total, 1);
    assert.equal((await admin.get("/api/admin/dashboard")).data.overview.missingCheckOuts, 1);
  });
});

describe("remarks", () => {
  test("length limits and the deadline", async () => {
    await reset();
    const send = (remark: string) => alice.post("/api/attendance/remark", { remark });
    assert.equal((await send("   ")).status, 400);
    assert.equal((await send("x".repeat(1001))).status, 400);
    assert.equal((await send("x".repeat(1000))).status, 200);
    await prisma.setting.update({ where: { key: "remarkDeadlineHour" }, data: { value: "0" } });
    assert.match((await send("late")).error, /deadline/);
  });

  test("pagination and search", async () => {
    await reset();
    for (let i = 1; i <= 12; i++) {
      await prisma.attendance.create({
        data: { userId: ids.EMP001, attendanceDate: addDays(today, -i), status: "PRESENT", remark: `task ${i}` },
      });
    }
    const second = (await admin.get("/api/admin/remarks?limit=5&page=3")).data;
    assert.deepEqual([second.remarks.length, second.total, second.totalPages], [2, 12, 3]);
    assert.equal((await alice.get("/api/attendance/remarks?search=task%2012")).data.total, 1);
    assert.equal((await bob.get("/api/attendance/remarks")).data.total, 0, "employees only see their own");
  });
});

describe("leave", () => {
  const ask = (browser: Browser, startDate: string, endDate = startDate, leaveType = "CASUAL") =>
    browser.post("/api/leave/request", { startDate, endDate, leaveType, reason: "Family" });
  const days = (code: string) =>
    prisma.attendance.findMany({ where: { userId: ids[code] }, orderBy: { attendanceDate: "asc" } });

  test("validation", async () => {
    await reset();
    const d = workday(10);
    assert.equal((await ask(alice, addDays(d, 1), d)).status, 400);
    assert.equal((await ask(alice, d, addDays(d, 1), "HALF_DAY")).status, 400);
    assert.equal((await ask(alice, d, addDays(d, 200))).status, 400);
    assert.equal((await ask(alice, addDays(today, -60))).status, 400);
    await prisma.holiday.create({ data: { date: d, name: "Closed" } });
    assert.match((await ask(alice, d)).error, /already closed/);
  });

  test("overlapping requests are refused", async () => {
    await reset();
    const d = workday(10);
    assert.equal((await ask(alice, d, addDays(d, 3))).status, 201);
    assert.equal((await ask(alice, addDays(d, 3), addDays(d, 5))).status, 409);
    assert.equal((await ask(bob, d)).status, 201, "other employees are unaffected");
  });

  test("approval marks working days only", async () => {
    await reset();
    const start = addDays(today, 7);
    const end = addDays(start, 6); // a full week always contains one Sunday
    const holiday = workday(8);
    await prisma.holiday.create({ data: { date: holiday, name: "Festival" } });
    const { leave } = (await ask(alice, start, end)).data;
    assert.equal((await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "APPROVED" })).status, 200);

    const marked = await days("EMP001");
    assert.equal(marked.length, 5, "seven days minus Sunday and the holiday");
    assert.ok(marked.every((r) => r.status === "LEAVE" && r.attendanceDate !== holiday));
    assert.equal((await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "REJECTED" })).status, 409);
  });

  test("a half-day leave marks a half day, and working that day keeps it", async () => {
    await reset();
    const { leave } = (await ask(alice, workday(9), workday(9), "HALF_DAY")).data;
    await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "APPROVED" });
    assert.deepEqual((await days("EMP001")).map((r) => r.status), ["HALF_DAY"]);

    await reset();
    await prisma.attendance.create({ data: { userId: ids.EMP001, attendanceDate: today, status: "HALF_DAY" } });
    await alice.post("/api/attendance/check-in");
    await prisma.attendance.updateMany({ data: { checkIn: new Date(Date.now() - 9 * HOUR) } });
    assert.equal((await alice.post("/api/attendance/check-out")).data.attendance.status, "HALF_DAY");
  });

  test("approval never overwrites a day that was worked", async () => {
    await reset();
    const d = workday(-8);
    const { leave } = (await ask(alice, d)).data;
    await prisma.attendance.create({
      data: { userId: ids.EMP001, attendanceDate: d, checkIn: new Date(istInstant(d, "10:00")), status: "PRESENT" },
    });
    await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "APPROVED" });
    assert.equal((await days("EMP001"))[0].status, "PRESENT");
  });

  test("revoking restores attendance", async () => {
    await reset();
    const { leave } = (await ask(alice, workday(7), workday(9))).data;
    await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "APPROVED" });
    assert.ok((await days("EMP001")).length > 0);
    const r = await admin.patch(`/api/admin/leaves/${leave.id}`, { status: "CANCELLED", adminComment: "Plans changed" });
    assert.equal(r.data.leave.status, "CANCELLED");
    assert.equal((await days("EMP001")).length, 0);
    assert.equal((await ask(alice, workday(7))).status, 201, "the dates are free again");
  });

  test("two admins deciding at once: one wins", async () => {
    await reset();
    const { leave } = (await ask(alice, workday(7))).data;
    const results = await Promise.all(
      ["APPROVED", "REJECTED"].map((status) => admin.patch(`/api/admin/leaves/${leave.id}`, { status }))
    );
    assert.equal(results.filter((r) => r.status === 200).length, 1, results.map((r) => r.status).join());
  });

  test("employees can cancel only their own pending requests", async () => {
    await reset();
    const { leave } = (await ask(bob, workday(7))).data;
    assert.equal((await alice.delete(`/api/leave/${leave.id}`)).status, 403);
    assert.equal((await bob.delete(`/api/leave/${leave.id}`)).status, 200);
    assert.equal((await bob.delete(`/api/leave/${leave.id}`)).status, 409);
  });
});

describe("attendance corrections", () => {
  const add = (body: object) =>
    admin.post("/api/admin/attendance", { userId: ids.EMP001, status: "PRESENT", reason: "Correction", ...body });

  test("impossible shifts are refused", async () => {
    await reset();
    const d = workday(-5);
    const at = (time: string, date = d) => istInstant(date, time);
    assert.equal((await add({ attendanceDate: d, checkIn: at("18:00"), checkOut: at("09:00") })).status, 400);
    assert.equal((await add({ attendanceDate: d, checkOut: at("09:00") })).status, 400);
    assert.equal((await add({ attendanceDate: d, checkIn: at("09:00", addDays(d, 1)) })).status, 400);
    assert.equal((await add({ attendanceDate: addDays(today, 3) })).status, 400);
    assert.equal((await add({ attendanceDate: d, reason: "  " })).status, 400);
    assert.equal((await add({ attendanceDate: d, userId: ids.ADMIN001 })).status, 404);
    assert.equal((await add({ attendanceDate: d, checkIn: at("22:00"), checkOut: at("06:00", addDays(d, 1)) })).status, 201);
  });

  test("edit and delete are audited with a reason", async () => {
    await reset();
    const d = workday(-5);
    const { attendance } = (await add({ attendanceDate: d, checkIn: istInstant(d, "10:00") })).data;
    const edited = await admin.patch(`/api/admin/attendance/${attendance.id}`, {
      checkOut: istInstant(d, "15:00"),
      status: "HALF_DAY",
      reason: "Left early",
    });
    assert.equal(edited.data.attendance.status, "HALF_DAY");
    assert.ok(edited.data.attendance.checkIn, "fields that were not sent are untouched");
    assert.equal((await admin.delete(`/api/admin/attendance/${attendance.id}`, {})).status, 400);
    assert.equal((await admin.delete(`/api/admin/attendance/${attendance.id}`, { reason: "Duplicate" })).status, 200);

    const { logs } = (await admin.get(`/api/admin/audit-logs?targetId=${attendance.id}`)).data;
    assert.deepEqual(logs.map((l: { action: string }) => l.action), ["DELETE_ATTENDANCE", "EDIT_ATTENDANCE", "CREATE_ATTENDANCE"]);
    assert.equal(logs[1].reason, "Left early");
  });

  test("re-adding a day does not erase the employee's remark", async () => {
    await reset();
    const d = workday(-5);
    await prisma.attendance.create({
      data: { userId: ids.EMP001, attendanceDate: d, status: "PENDING_REVIEW", remark: "Worked from site" },
    });
    const r = await add({ attendanceDate: d, remark: null });
    assert.deepEqual([r.data.replaced, r.data.attendance.remark], [true, "Worked from site"]);
  });
});

describe("people", () => {
  test("temporary passwords must be replaced before anything else works", async () => {
    const { employee, tempPassword } = (await admin.post("/api/admin/employees", { name: "Chandra" })).data;
    assert.equal(employee.employeeCode, "EMP003");
    const browser = new Browser();
    await browser.login("EMP003", tempPassword);
    const blocked = await browser.post("/api/attendance/check-in");
    assert.deepEqual([blocked.status, blocked.code], [403, "PASSWORD_CHANGE_REQUIRED"]);

    const change = (currentPassword: string, newPassword: string) =>
      browser.post("/api/auth/change-password", { currentPassword, newPassword });
    assert.equal((await change("wrong", "Brand-new-pass")).status, 400);
    assert.equal((await change(tempPassword, "short")).status, 400);
    assert.equal((await change(tempPassword, tempPassword)).status, 400);
    assert.equal((await change(tempPassword, "Brand-new-pass")).status, 200);
    assert.equal((await browser.get("/api/employee/dashboard")).status, 200);
  });

  test("changing a password signs out other devices", async () => {
    const [one, two] = [new Browser(), new Browser()];
    await one.login("EMP003", "Brand-new-pass");
    await two.login("EMP003", "Brand-new-pass");
    await one.post("/api/auth/change-password", { currentPassword: "Brand-new-pass", newPassword: "Another-pass-1" });
    assert.equal((await one.get("/api/auth/me")).status, 200);
    assert.equal((await two.get("/api/auth/me")).status, 401);
  });

  test("a reset signs the person out, is temporary, and never reaches the audit log", async () => {
    const browser = new Browser();
    await browser.login("EMP003", "Another-pass-1");
    const emp3 = (await prisma.user.findUniqueOrThrow({ where: { employeeCode: "EMP003" } })).id;
    const r = await admin.patch(`/api/admin/employees/${emp3}`, { newPassword: "Chosen-by-admin-9" });
    assert.ok(r.data.employee.mustChangePassword);
    assert.equal((await browser.get("/api/auth/me")).status, 401);
    const stored = JSON.stringify(await prisma.auditLog.findMany());
    assert.ok(!stored.includes("Chosen-by-admin-9"));
    assert.equal((await admin.get("/api/admin/audit-logs?action=RESET_PASSWORD")).data.total, 1);
  });

  test("deactivation takes effect immediately", async () => {
    const browser = new Browser();
    await browser.login("EMP003", "Chosen-by-admin-9");
    const emp3 = (await prisma.user.findUniqueOrThrow({ where: { employeeCode: "EMP003" } })).id;
    await admin.patch(`/api/admin/employees/${emp3}`, { isActive: false });
    assert.equal((await browser.get("/api/auth/me")).status, 401);
    assert.equal((await browser.login("EMP003", "Chosen-by-admin-9")).status, 401);
  });

  test("deleting keeps the audit trail, and codes are never reused by accident", async () => {
    const emp2 = await prisma.user.create({ data: { employeeCode: "EMP050", name: "Temp", passwordHash: "x" } });
    assert.equal((await admin.delete(`/api/admin/employees/${emp2.id}`)).status, 200);
    assert.ok((await admin.get("/api/admin/audit-logs?action=DELETE_EMPLOYEE")).data.total >= 1);

    await prisma.user.delete({ where: { employeeCode: "EMP003" } }).catch(() => {});
    await prisma.user.create({ data: { employeeCode: "EMP004", name: "D", passwordHash: "x" } });
    // Counting employees (as before) would now propose EMP004 again.
    assert.equal((await admin.post("/api/admin/employees", { name: "E" })).data.employee.employeeCode, "EMP005");
  });

  test("codes are normalised and unique", async () => {
    assert.equal((await admin.post("/api/admin/employees", { name: "X", employeeCode: "emp001" })).status, 409);
    assert.equal((await admin.post("/api/admin/employees", { name: "X", employeeCode: "bad code!" })).status, 400);
  });

  test("admins cannot lock themselves out, and admins with history cannot be deleted", async () => {
    const me = `/api/admin/employees/${ids.ADMIN001}`;
    assert.equal((await admin.patch(me, { role: "EMPLOYEE" })).status, 400);
    assert.equal((await admin.patch(me, { isActive: false })).status, 400);
    assert.equal((await admin.delete(me)).status, 400);

    const second = await prisma.user.create({
      data: { employeeCode: "ADMIN002", name: "Second", passwordHash: "x", role: "ADMIN" },
    });
    await prisma.auditLog.create({ data: { actorId: second.id, action: "EDIT_ATTENDANCE" } });
    assert.equal((await admin.delete(`/api/admin/employees/${second.id}`)).status, 409);
  });
});

describe("settings and holidays", () => {
  test("settings save, are audited, and change the rules", async () => {
    await reset();
    const save = (body: object) => admin.patch("/api/admin/settings", body);
    const r = await save({ officeName: "Acme", weeklyOffDays: "0,6", fullDayHours: "2", halfDayHours: "1" });
    assert.equal(r.data.settings.weeklyOffDays, "0,6");
    assert.equal((await save({ halfDayHours: "5" })).status, 400, "half day must stay below full day");
    const { logs } = (await admin.get("/api/admin/audit-logs?action=UPDATE_SETTINGS")).data;
    assert.deepEqual(JSON.parse(logs[0].oldValue).officeName, "My Office");

    await alice.post("/api/attendance/check-in");
    await prisma.attendance.updateMany({ data: { checkIn: new Date(Date.now() - 2.5 * HOUR) } });
    assert.equal((await alice.post("/api/attendance/check-out")).data.attendance.status, "PRESENT");
  });

  test("holidays can be added and deleted", async () => {
    await reset();
    const date = `${today.slice(0, 4)}-12-25`;
    const { holiday } = (await admin.post("/api/admin/holidays", { date, name: "Christmas" })).data;
    assert.equal((await admin.post("/api/admin/holidays", { date, name: "Again" })).status, 409);
    assert.equal((await admin.delete(`/api/admin/holidays/${holiday.id}`)).status, 200);
    assert.equal((await admin.delete(`/api/admin/holidays/${holiday.id}`)).status, 404);
  });
});

describe("travel expenses", () => {
  const add = (browser: Browser, date: string, amount: unknown, description = "Metro to client office") =>
    browser.post("/api/expenses", { date, amount, description });

  test("add, edit, total and delete", async () => {
    await reset();
    const { expense } = (await add(alice, today, "120.10")).data;
    assert.equal(expense.amountPaise, 12010);
    await add(alice, addDays(today, -1), "0.20");
    await add(bob, today, "999");
    const list = async (date: string) => (await alice.get(`/api/expenses?month=${date.slice(0, 7)}`)).data;
    assert.ok((await list(today)).expenses.every((e: { userId?: string; amountPaise: number }) => e.amountPaise !== 99900));

    const edited = await alice.patch(`/api/expenses/${expense.id}`, { amount: "80", description: "Bus" });
    assert.deepEqual([edited.data.expense.amountPaise, edited.data.expense.description], [8000, "Bus"]);
    const month = await list(today);
    assert.equal(
      month.totalPaise,
      month.expenses.reduce((sum: number, e: { amountPaise: number }) => sum + e.amountPaise, 0)
    );
    assert.equal((await alice.delete(`/api/expenses/${expense.id}`)).status, 200);
    assert.equal((await alice.delete(`/api/expenses/${expense.id}`)).status, 404);
  });

  test("one per day, even when submitted twice at once", async () => {
    await reset();
    const results = await Promise.all([1, 2, 3].map(() => add(alice, today, "50")));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
    assert.equal((await add(bob, today, "50")).status, 201);
  });

  test("bad amounts, dates and descriptions are refused", async () => {
    await reset();
    for (const amount of ["0", "-5", "abc", "", "1.234", "100000.01", "1e3", 50, null]) {
      assert.equal((await add(alice, today, amount)).status, 400, String(amount));
    }
    assert.equal((await add(alice, addDays(today, 1), "50")).status, 400);
    assert.equal((await add(alice, addDays(today, -32), "50")).status, 400);
    assert.equal((await add(alice, "2026-02-30", "50")).status, 400);
    assert.equal((await add(alice, today, "50", "  ")).status, 400);
    assert.equal((await add(alice, addDays(today, -31), "100000")).status, 201);
  });

  test("nobody can touch another employee's expense, or an old one", async () => {
    await reset();
    const { expense } = (await add(alice, today, "50")).data;
    assert.equal((await bob.patch(`/api/expenses/${expense.id}`, { amount: "1", description: "x" })).status, 404);
    assert.equal((await bob.delete(`/api/expenses/${expense.id}`)).status, 404);
    assert.equal((await admin.get("/api/expenses")).status, 401);
    await prisma.travelExpense.update({ where: { id: expense.id }, data: { date: addDays(today, -32) } });
    assert.equal((await alice.delete(`/api/expenses/${expense.id}`)).status, 400);
  });

  test("admins see everyone's expenses, filtered and totalled", async () => {
    await reset();
    const { start } = monthBounds(today.slice(0, 7));
    const previous = addDays(start, -1);
    const create = (code: string, date: string, amountPaise: number) =>
      prisma.travelExpense.create({ data: { userId: ids[code], date, amountPaise, description: "Cab" } });
    await create("EMP001", start, 10010);
    await create("EMP001", addDays(start, 1), 5);
    await create("EMP002", start, 2000);
    await create("EMP002", previous, 77700);

    const all = (await admin.get(`/api/admin/expenses?month=${start.slice(0, 7)}`)).data;
    assert.deepEqual([all.total, all.totalPaise], [3, 12015]);
    assert.deepEqual(
      all.people.map((p: { user: { employeeCode: string }; days: number; totalPaise: number }) => [p.user.employeeCode, p.days, p.totalPaise]),
      [["EMP001", 2, 10015], ["EMP002", 1, 2000]]
    );
    const one = (await admin.get(`/api/admin/expenses?month=${start.slice(0, 7)}&userId=${ids.EMP002}`)).data;
    assert.deepEqual([one.total, one.totalPaise, one.people.length], [1, 2000, 1]);
    const page = (await admin.get(`/api/admin/expenses?month=${start.slice(0, 7)}&limit=2&page=2`)).data;
    assert.deepEqual([page.expenses.length, page.totalPages, page.totalPaise], [1, 2, 12015]);
  });

  test("the monthly report has the same totals, former employees included", async () => {
    await reset();
    const month = today.slice(0, 7);
    const former = await prisma.user.create({
      data: { employeeCode: "FORMER", name: "Former", passwordHash: "x", isActive: false },
    });
    for (const [userId, amountPaise] of [[ids.EMP001, 12050], [former.id, 300]] as const) {
      await prisma.travelExpense.create({ data: { userId, date: `${month}-01`, amountPaise, description: "Bus" } });
    }
    const { rows } = (await admin.get(`/api/admin/reports?type=monthly&month=${month}`)).data;
    const amount = (code: string) =>
      rows.find((r: Record<string, unknown>) => r["Employee Code"] === code)?.["Travel Expense (₹)"];
    assert.deepEqual([amount("EMP001"), amount("EMP002"), amount("FORMER")], [120.5, 0, 3]);
    await prisma.travelExpense.deleteMany();
    await prisma.user.delete({ where: { id: former.id } });
  });

  test("an employee with expenses can still be deleted", async () => {
    const user = await prisma.user.create({ data: { employeeCode: "TRAV1", name: "T", passwordHash: "x" } });
    await prisma.travelExpense.create({ data: { userId: user.id, date: today, amountPaise: 100, description: "x" } });
    assert.equal((await admin.delete(`/api/admin/employees/${user.id}`)).status, 200);
  });
});

describe("extra hours", () => {
  const yesterday = addDays(today, -1);
  const day = addDays(today, -3);
  const add = (browser: Browser, date: string, start: string, end: string, description = "Server fix") =>
    browser.post("/api/work-sessions", { date, start, end, description });

  test("early morning and past midnight, several a day", async () => {
    await reset();
    assert.equal((await add(alice, day, "05:00", "07:30")).status, 201);
    const night = await add(alice, day, "23:00", "01:15");
    assert.equal(night.data.session.endAt, istInstant(addDays(day, 1), "01:15"));
    const { sessions, totalMinutes } = (await alice.get(`/api/work-sessions?month=${day.slice(0, 7)}`)).data;
    assert.deepEqual([sessions.length, totalMinutes], [2, 285]);
    assert.equal((await bob.get(`/api/work-sessions?month=${day.slice(0, 7)}`)).data.sessions.length, 0);
  });

  test("overlaps with another entry or a clocked shift are refused, touching is fine", async () => {
    await reset();
    await prisma.attendance.create({
      data: {
        userId: ids.EMP001,
        attendanceDate: day,
        status: "PRESENT",
        checkIn: new Date(istInstant(day, "10:00")),
        checkOut: new Date(istInstant(day, "18:00")),
      },
    });
    assert.equal((await add(alice, day, "17:00", "20:00")).status, 409);
    assert.equal((await add(alice, day, "18:00", "20:00")).status, 201);
    assert.equal((await add(alice, day, "19:00", "21:00")).status, 409);
    assert.equal((await add(alice, day, "08:00", "10:00")).status, 201);
    assert.equal((await add(bob, day, "19:00", "21:00")).status, 201);
    // The night before runs into the early hours of the next day.
    assert.equal((await add(alice, addDays(day, -1), "23:00", "02:00")).status, 201);
    assert.equal((await add(alice, day, "01:00", "03:00")).status, 409);
  });

  test("time you are currently clocked in for is refused", async () => {
    await reset();
    await prisma.attendance.create({
      data: { userId: ids.EMP001, attendanceDate: yesterday, status: "PRESENT", checkIn: new Date(Date.now() - 10 * HOUR) },
    });
    const clock = (ms: number) => toTimeInput(new Date(ms).toISOString());
    const startMs = Date.now() - 2 * HOUR;
    assert.equal((await add(alice, istDateOf(new Date(startMs)), clock(startMs), clock(startMs + HOUR))).status, 409);
  });

  test("bad times are refused", async () => {
    await reset();
    assert.equal((await add(alice, addDays(today, 1), "05:00", "06:00")).status, 400);
    assert.equal((await add(alice, addDays(today, -32), "05:00", "06:00")).status, 400);
    assert.equal((await add(alice, day, "05:00", "18:00")).status, 400, "longer than 12 hours");
    assert.equal((await add(alice, day, "05:00", "05:00")).status, 400);
    assert.equal((await add(alice, day, "25:00", "06:00")).status, 400);
    assert.equal((await add(alice, day, "05:00", "06:00", " ")).status, 400);
    const now = Date.now();
    const later = await add(alice, istDateOf(new Date(now)), toTimeInput(new Date(now - 60_000)), toTimeInput(new Date(now + 2 * HOUR)));
    assert.equal(later.status, 400, "cannot end in the future");
  });

  test("edit and delete only your own, within the window", async () => {
    await reset();
    const { session } = (await add(alice, day, "05:00", "06:00")).data;
    const url = `/api/work-sessions/${session.id}`;
    assert.equal((await bob.patch(url, { start: "05:00", end: "06:30", description: "x" })).status, 404);
    assert.equal((await bob.delete(url)).status, 404);
    assert.equal((await alice.patch(url, { start: "05:00", end: "07:00", description: "Longer" })).status, 200, "does not clash with itself");
    await prisma.workSession.update({ where: { id: session.id }, data: { date: addDays(today, -32) } });
    assert.equal((await alice.delete(url)).status, 400);
    await prisma.workSession.update({ where: { id: session.id }, data: { date: day } });
    assert.equal((await alice.delete(url)).status, 200);
  });

  test("admins see them in both reports", async () => {
    await reset();
    await add(alice, day, "22:00", "23:30", "=Deploy");
    const month = day.slice(0, 7);
    const get = async (type: string) => (await admin.get(`/api/admin/reports?type=${type}&month=${month}`)).data.rows;
    const mine = (r: Record<string, unknown>) => r["Employee Code"] === "EMP001";
    await prisma.attendance.create({
      data: {
        userId: ids.EMP001,
        attendanceDate: day,
        status: "PRESENT",
        checkIn: new Date(istInstant(day, "10:00")),
        checkOut: new Date(istInstant(day, "18:15")),
      },
    });
    const totals = (await get("monthly")).find(mine);
    assert.deepEqual([totals["Shift Hours"], totals["Extra Hours"], totals["Total Hours"]], [8.25, 1.5, 9.75]);
    const row = (await get("detailed")).find((r: Record<string, unknown>) => mine(r) && r.Date === day);
    assert.deepEqual([row["Extra Hours"], row["Extra Work"]], ["1h 30m", "10:00 PM–11:30 PM =Deploy"]);
  });

  const timer = "/api/work-sessions/timer";
  const start = (browser: Browser, description = "Night deploy") => browser.post(timer, { description });
  const startedAgo = (ms: number) =>
    prisma.workTimer.update({ where: { userId: ids.EMP001 }, data: { startedAt: new Date(Date.now() - ms) } });

  test("the timer keeps running on the server and records exactly what it measured", async () => {
    await reset();
    assert.equal((await start(alice, " ")).status, 400);
    assert.equal((await alice.delete(timer)).status, 409);
    assert.equal((await start(alice)).status, 201);
    assert.equal((await start(alice)).status, 409);
    assert.equal((await bob.get(timer)).data.timer, null);
    await startedAgo(90 * 60_000);
    assert.equal((await alice.get(timer)).data.timer.description, "Night deploy");
    const stopped = (await alice.delete(timer)).data;
    assert.equal(stopped.outcome, "saved");
    assert.equal(minutesBetween(stopped.session.startAt, stopped.session.endAt), 90);
    assert.equal((await alice.get(timer)).data.timer, null);
    // Seconds from the timer must not make an unchanged entry clash when it is edited.
    const { startAt, endAt, id } = stopped.session;
    const edited = await alice.patch(`/api/work-sessions/${id}`, {
      start: toTimeInput(startAt), end: toTimeInput(endAt), description: "Renamed",
    });
    assert.deepEqual([edited.status, edited.data.session.startAt, edited.data.session.endAt], [200, startAt, endAt]);
  });

  test("simultaneous starts and stops count once", async () => {
    await reset();
    const starts = await Promise.all([1, 2, 3].map(() => start(alice)));
    assert.deepEqual(starts.map((r) => r.status).sort(), [201, 409, 409]);
    await startedAgo(HOUR);
    const stops = await Promise.all([1, 2, 3].map(() => alice.delete(timer)));
    assert.equal(stops.filter((r) => r.status === 200).length, 1, stops.map((r) => r.status).join());
    assert.equal(await prisma.workSession.count(), 1);
  });

  test("too short or forgotten timers are not credited", async () => {
    await reset();
    await start(alice);
    assert.equal((await alice.delete(timer)).data.outcome, "too_short");
    await start(alice);
    await startedAgo(13 * HOUR);
    const r = (await alice.delete(timer)).data;
    assert.deepEqual([r.outcome, r.description], ["too_long", "Night deploy"]);
    assert.equal(await prisma.workSession.count(), 0);
  });

  test("the timer and the shift never count the same time", async () => {
    await reset();
    await start(alice);
    await startedAgo(HOUR);
    const now = Date.now();
    const clock = (ms: number) => toTimeInput(new Date(ms));
    const manual = await add(alice, istDateOf(new Date(now - 30 * 60_000)), clock(now - 30 * 60_000), clock(now - 10 * 60_000));
    assert.equal(manual.status, 409, "manual entry during a running timer");

    assert.equal((await alice.post("/api/attendance/check-in")).status, 200);
    assert.equal((await alice.get(timer)).data.timer, null, "checking in stops the timer");
    const saved = await prisma.workSession.findFirstOrThrow();
    const shift = await prisma.attendance.findFirstOrThrow();
    assert.ok(saved.endAt <= shift.checkIn!);
    assert.equal((await start(alice)).status, 409, "cannot start while checked in");
    assert.equal((await alice.get(timer)).data.checkedIn, true);
  });

  test("an employee with extra hours can still be deleted", async () => {
    const user = await prisma.user.create({ data: { employeeCode: "XTRA1", name: "T", passwordHash: "x" } });
    const startAt = new Date(istInstant(day, "05:00"));
    await prisma.workSession.create({
      data: { userId: user.id, date: day, startAt, endAt: new Date(startAt.getTime() + HOUR), description: "x" },
    });
    assert.equal((await admin.delete(`/api/admin/employees/${user.id}`)).status, 200);
  });
});

describe("dashboards and reports", () => {
  test("a month covers every day and counts absences", async () => {
    await reset();
    const month = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
    const { days, summary } = (await alice.get(`/api/attendance/month?month=${month}`)).data;
    assert.ok(days.length >= 28);
    assert.equal(summary.absent, days.filter((d: { status: string }) => d.status === "ABSENT").length);
    assert.ok(summary.absent > 20);
  });

  test("admins see the same month an employee sees", async () => {
    await reset();
    const month = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
    await prisma.attendance.create({ data: { userId: ids.EMP001, attendanceDate: `${month}-10`, status: "HALF_DAY" } });
    const url = (id: string) => `/api/admin/attendance/month?month=${month}&userId=${id}`;
    const seen = (await admin.get(url(ids.EMP001))).data;
    const own = (await alice.get(`/api/attendance/month?month=${month}`)).data;
    assert.deepEqual([seen.days, seen.summary], [own.days, own.summary]);
    assert.equal(seen.user.employeeCode, "EMP001");
    assert.equal((await alice.get(url(ids.EMP002))).status, 401);
    assert.equal((await admin.get(url("missing"))).status, 404);
    assert.equal((await admin.get(url(ids.ADMIN001))).status, 404);
    assert.equal((await admin.get(`/api/admin/attendance/month?month=${month}`)).status, 400);
  });

  test("the admin dashboard lists people who have not checked in", async () => {
    await reset();
    await prisma.setting.create({ data: { key: "weeklyOffDays", value: "" } });
    await alice.post("/api/attendance/check-in");
    const { overview, roster, trend } = (await admin.get("/api/admin/dashboard")).data;
    assert.equal(roster.length, overview.totalEmployees);
    assert.equal(overview.checkedIn, 1);
    assert.equal(overview.currentlyWorking, 1);
    assert.equal(overview.notIn, overview.totalEmployees - 1);
    assert.equal(trend.at(-1).attended, 1);
  });

  test("CSV is injection-safe and correctly typed", async () => {
    await reset();
    await alice.post("/api/attendance/remark", { remark: "=1+1" });
    const res = await admin.send("GET", `/api/admin/reports?type=daily&date=${today}&format=csv`);
    assert.match(res.headers.get("content-type")!, /text\/csv/);
    assert.match(res.headers.get("content-disposition")!, /attachment/);
    const csv = await res.text();
    assert.ok(csv.includes(`"'=1+1"`));
    assert.ok(csv.includes("EMP002"), "people without a record are included");
  });

  test("the monthly workbook has totals and the daily log", async () => {
    const res = await admin.send("GET", `/api/admin/reports?type=monthly&format=xlsx`);
    const book = XLSX.read(Buffer.from(await res.arrayBuffer()), { type: "buffer" });
    assert.deepEqual(book.SheetNames, ["Summary", "Attendance"]);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets.Summary);
    const { end } = monthBounds(today.slice(0, 7));
    assert.ok(rows.every((r) => r["Month Days"] === Number(end.slice(8)) && "Working Days" in r && "Days Worked" in r));
    assert.ok(rows.some((r) => r["Employee Code"] === "EMP001" && "Attendance %" in r));
  });
});
