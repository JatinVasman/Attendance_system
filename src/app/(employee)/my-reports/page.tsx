"use client";
import React, { useEffect, useState, useCallback } from "react";
import {
  BarChart3,
  TrendingUp,
  Clock,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Award,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { AttendanceItem } from "@/components/employee/AttendanceCalendar";

export default function MyReportsPage() {
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(11);
  const [records, setRecords] = useState<AttendanceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const d = new Date();
    setCurrentYear(d.getFullYear());
    setCurrentMonth(d.getMonth() + 1);
  }, []);

  const monthStr = `${currentYear}-${currentMonth.toString().padStart(2, "0")}`;

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/attendance/my-history?month=${monthStr}&limit=50`);
      const data = await res.json();
      if (data.success && data.data?.records) {
        setRecords(data.data.records);
      }
    } catch {
      // Error handling
    } finally {
      setLoading(false);
    }
  }, [monthStr]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentYear((y) => y - 1);
      setCurrentMonth(12);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentYear((y) => y + 1);
      setCurrentMonth(1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const formatMonthName = (year: number, month: number) => {
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };

  const formatTimeIST = (isoString?: string | null) => {
    if (!isoString) return "--:--";
    try {
      return new Date(isoString).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch {
      return "--:--";
    }
  };

  // Days in month
  const totalDaysInMonth = new Date(currentYear, currentMonth, 0).getDate();

  // Calculate working days in month (excluding Sundays)
  let workingDaysCount = 0;
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dayOfWeek = new Date(currentYear, currentMonth - 1, d).getDay();
    if (dayOfWeek !== 0) workingDaysCount++;
  }

  // Calculate durations for each day
  interface DayStat {
    date: string;
    dayNum: number;
    hours: number;
    minutes: number;
    totalHoursDecimal: number;
    status: string;
    checkIn: string | null;
    checkOut: string | null;
  }

  const recordMap = new Map<string, AttendanceItem>();
  records.forEach((r) => recordMap.set(r.attendanceDate, r));

  const daysStats: DayStat[] = [];
  let totalMinutesMonth = 0;
  let presentDaysCount = 0;
  let optimalDaysCount = 0; // >= 8 hours

  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dPad = d.toString().padStart(2, "0");
    const mPad = currentMonth.toString().padStart(2, "0");
    const dateStr = `${currentYear}-${mPad}-${dPad}`;
    const rec = recordMap.get(dateStr);

    let hours = 0;
    let minutes = 0;
    let totalMinutes = 0;

    if (rec?.checkIn && rec?.checkOut) {
      const diffMs = new Date(rec.checkOut).getTime() - new Date(rec.checkIn).getTime();
      if (diffMs > 0) {
        totalMinutes = Math.floor(diffMs / (1000 * 60));
        hours = Math.floor(totalMinutes / 60);
        minutes = totalMinutes % 60;
        totalMinutesMonth += totalMinutes;
        if (totalMinutes >= 480) optimalDaysCount++;
      }
    }

    if (rec?.status === "PRESENT") {
      presentDaysCount++;
    }

    daysStats.push({
      date: dateStr,
      dayNum: d,
      hours,
      minutes,
      totalHoursDecimal: Math.round((totalMinutes / 60) * 10) / 10,
      status: rec?.status || "NO_RECORD",
      checkIn: rec?.checkIn || null,
      checkOut: rec?.checkOut || null,
    });
  }

  const totalHours = Math.floor(totalMinutesMonth / 60);
  const remainingMinutes = totalMinutesMonth % 60;
  const avgDailyMinutes =
    presentDaysCount > 0 ? Math.round(totalMinutesMonth / presentDaysCount) : 0;
  const avgHours = Math.floor(avgDailyMinutes / 60);
  const avgMinutes = avgDailyMinutes % 60;
  const attendanceRate =
    workingDaysCount > 0 ? Math.round((presentDaysCount / workingDaysCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
            Work Hours & Analytics
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Detailed performance analytics, shift durations, and productivity metrics.
          </p>
        </div>

        {/* Month Selector */}
        <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl p-1 shadow-xs self-start sm:self-auto">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-1.5 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-xs font-semibold text-gray-800 min-w-[130px] text-center">
            {formatMonthName(currentYear, currentMonth)}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-1.5 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-white transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500 font-medium">Total Worked Time</p>
            <Clock className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-2">
            {totalHours}h {remainingMinutes}m
          </p>
          <p className="text-[10px] text-gray-400 mt-0.5">Across logged shifts</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500 font-medium">Average Daily Shift</p>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-2">
            {avgHours}h {avgMinutes}m
          </p>
          <p className="text-[10px] text-gray-400 mt-0.5">Per present workday</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500 font-medium">Attendance Rate</p>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-2">{attendanceRate}%</p>
          <p className="text-[10px] text-gray-400 mt-0.5">
            {presentDaysCount} of {workingDaysCount} working days
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-500 font-medium">8h+ Optimal Shifts</p>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-2">{optimalDaysCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Met standard shift quota</p>
        </div>
      </div>

      {/* Daily Hours Bar Chart Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Daily Work Hours Breakdown</h3>
            <p className="text-xs text-gray-500">Visualization of hours logged each calendar day</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600" />
              <span>Shift &ge; 8h</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              <span>Shift &lt; 8h</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-rose-400" />
              <span>8h Target</span>
            </div>
          </div>
        </div>

        {/* Visual Chart Container */}
        <div className="pt-4 overflow-x-auto">
          <div className="min-w-[680px] h-48 flex items-end gap-1.5 sm:gap-2 pb-6 border-b border-gray-200 relative">
            {/* 8 hour target line across */}
            <div
              className="absolute left-0 right-0 border-b border-dashed border-rose-300 pointer-events-none"
              style={{ bottom: `${(8 / 12) * 100}%` }}
            >
              <span className="absolute -top-3.5 right-0 text-[10px] text-rose-500 font-semibold bg-rose-50 px-1 rounded">
                8h Target
              </span>
            </div>

            {daysStats.map((item) => {
              const maxScale = 12; // 12 hours is 100% height
              const heightPercent = Math.min(100, (item.totalHoursDecimal / maxScale) * 100);
              const isOptimal = item.totalHoursDecimal >= 8;

              return (
                <div
                  key={item.date}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                >
                  {/* Tooltip */}
                  <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-gray-900 text-white text-[10px] py-1 px-2 rounded-md pointer-events-none whitespace-nowrap z-10 shadow-lg">
                    {item.date}: {item.hours}h {item.minutes}m
                  </div>

                  {/* Bar */}
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className={`w-full rounded-t-md transition-all ${
                      item.totalHoursDecimal === 0
                        ? "bg-transparent"
                        : isOptimal
                        ? "bg-indigo-600 group-hover:bg-indigo-700"
                        : "bg-amber-400 group-hover:bg-amber-500"
                    }`}
                  />

                  {/* Day label */}
                  <span className="absolute -bottom-5 text-[10px] text-gray-400 font-medium">
                    {item.dayNum}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detailed Log Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-900">Shift Logs & Target Variance</h3>
          <p className="text-xs text-gray-500">Day-by-day delta compared against 8-hour target</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600 border-collapse">
            <thead className="bg-gray-50/80 text-gray-700 font-semibold border-b border-gray-200 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Check In</th>
                <th className="py-3 px-4">Check Out</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Variance (vs 8h)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {daysStats
                .filter((d) => d.status !== "NO_RECORD" || d.checkIn)
                .map((day) => {
                  const diffMinutes = day.hours * 60 + day.minutes - 480;
                  const isPositive = diffMinutes >= 0;
                  const diffH = Math.floor(Math.abs(diffMinutes) / 60);
                  const diffM = Math.abs(diffMinutes) % 60;

                  return (
                    <tr key={day.date} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-4 font-medium text-gray-900">{day.date}</td>
                      <td className="py-3 px-4">
                        <Badge status={day.status} />
                      </td>
                      <td className="py-3 px-4 font-mono">{formatTimeIST(day.checkIn)}</td>
                      <td className="py-3 px-4 font-mono">{formatTimeIST(day.checkOut)}</td>
                      <td className="py-3 px-4 font-semibold text-gray-900">
                        {day.hours > 0 || day.minutes > 0 ? `${day.hours}h ${day.minutes}m` : "-"}
                      </td>
                      <td className="py-3 px-4">
                        {day.hours > 0 || day.minutes > 0 ? (
                          <span
                            className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                              isPositive ? "text-emerald-600" : "text-amber-600"
                            }`}
                          >
                            {isPositive ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            )}
                            {isPositive ? "+" : "-"}
                            {diffH}h {diffM}m
                          </span>
                        ) : (
                          <span className="text-gray-300">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
