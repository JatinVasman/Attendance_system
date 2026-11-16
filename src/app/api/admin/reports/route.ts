import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculateDuration, formatISTTime } from "@/lib/timezone";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import * as XLSX from "xlsx";

export async function GET(req: NextRequest) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }
  void session;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "daily";
  const date = searchParams.get("date");
  const month = searchParams.get("month");
  const userId = searchParams.get("userId");
  const format = searchParams.get("format") || "json";

  const where: Record<string, unknown> = {};
  if (date) where.attendanceDate = date;
  if (month) where.attendanceDate = { gte: `${month}-01`, lte: `${month}-31` };
  if (userId) where.userId = userId;

  const records = await prisma.attendance.findMany({
    where,
    include: { user: { select: { employeeCode: true, name: true } } },
    orderBy: [{ attendanceDate: "asc" }, { user: { employeeCode: "asc" } }],
  });

  const rows = records.map((r) => ({
    "Employee Code": r.user.employeeCode,
    "Employee Name": r.user.name,
    "Date": r.attendanceDate,
    "Check In": r.checkIn ? formatISTTime(r.checkIn) : "-",
    "Check Out": r.checkOut ? formatISTTime(r.checkOut) : "-",
    "Duration":
      r.checkIn && r.checkOut
        ? (() => {
            const d = calculateDuration(r.checkIn, r.checkOut);
            return `${d.hours}h ${d.minutes}m`;
          })()
        : "-",
    "Status": r.status,
    "Remark": r.remark || "",
  }));

  if (format === "json") {
    return apiSuccess({ rows, total: rows.length });
  }

  if (format === "csv") {
    const headers = Object.keys(rows[0] || {});
    const csv = [
      headers.join(","),
      ...rows.map((r) =>
        headers.map((h) => `"${String(r[h as keyof typeof r]).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="report-${type}-${date || month || "all"}.csv"`,
      },
    });
  }

  if (format === "xlsx") {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendance");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return new Response(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="report-${type}-${date || month || "all"}.xlsx"`,
      },
    });
  }

  return apiError("Invalid format. Use json, csv, or xlsx.");
}
