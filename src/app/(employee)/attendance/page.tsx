"use client";
import React, { useEffect, useState, useCallback } from "react";
import {
  CalendarDays,
  List,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Calendar,
} from "lucide-react";
import { AttendanceCalendar, AttendanceItem } from "@/components/employee/AttendanceCalendar";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";

interface HistoryResponse {
  records: AttendanceItem[];
  total: number;
  page: number;
  limit: number;
}

export default function MyAttendancePage() {
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(11); // 1 - 12
  const [viewMode, setViewMode] = useState<"calendar" | "table">("calendar");
  const [records, setRecords] = useState<AttendanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceItem | null>(null);

  useEffect(() => {
    const d = new Date();
    setCurrentYear(d.getFullYear());
    setCurrentMonth(d.getMonth() + 1);
  }, []);

  const monthStr = `${currentYear}-${currentMonth.toString().padStart(2, "0")}`;

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/attendance/my-history?month=${monthStr}&limit=50`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load attendance history");
      }
      setRecords(data.data.records || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error loading records");
    } finally {
      setLoading(false);
    }
  }, [monthStr]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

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

  const calculateHoursDuration = (checkIn?: string | null, checkOut?: string | null) => {
    if (!checkIn || !checkOut) return "-";
    try {
      const diffMs = new Date(checkOut).getTime() - new Date(checkIn).getTime();
      if (diffMs <= 0) return "0h 0m";
      const totalMinutes = Math.floor(diffMs / (1000 * 60));
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return `${hours}h ${minutes}m`;
    } catch {
      return "-";
    }
  };

  // Metrics for current month view
  const presentCount = records.filter((r) => r.status === "PRESENT").length;
  const halfDayCount = records.filter((r) => r.status === "HALF_DAY").length;
  const pendingReviewCount = records.filter((r) => r.status === "PENDING_REVIEW").length;

  // Total minutes worked
  const totalWorkedMinutes = records.reduce((acc, r) => {
    if (r.checkIn && r.checkOut) {
      const diffMs = new Date(r.checkOut).getTime() - new Date(r.checkIn).getTime();
      return acc + Math.max(0, Math.floor(diffMs / (1000 * 60)));
    }
    return acc;
  }, 0);

  const totalWorkedHours = Math.floor(totalWorkedMinutes / 60);
  const totalWorkedRemainingMinutes = totalWorkedMinutes % 60;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
            My Attendance History
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Review monthly check-in times, worked hours, and daily attendance logs.
          </p>
        </div>

        {/* View Switcher & Month Navigation Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Month Stepper */}
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl p-1 shadow-xs">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-white transition-colors cursor-pointer"
              title="Previous Month"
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
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Toggle Calendar / Table */}
          <div className="flex items-center bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewMode === "calendar"
                  ? "bg-white text-gray-900 shadow-xs font-semibold"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-gray-900 shadow-xs font-semibold"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* Month Stat Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Days Present</p>
          <p className="text-lg font-bold text-emerald-600 mt-1">{presentCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Full shifts completed</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Half Days</p>
          <p className="text-lg font-bold text-amber-600 mt-1">{halfDayCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Recorded half days</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Pending Review</p>
          <p className="text-lg font-bold text-orange-600 mt-1">{pendingReviewCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Under supervisor check</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Total Worked Time</p>
          <p className="text-lg font-bold text-indigo-600 mt-1">
            {totalWorkedHours}h {totalWorkedRemainingMinutes}m
          </p>
          <p className="text-[10px] text-gray-400 mt-0.5">Cumulative for month</p>
        </div>
      </div>

      {/* Content View */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center shadow-sm">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-medium text-gray-500">Loading attendance data...</p>
        </div>
      ) : errorMsg ? (
        <div className="bg-white rounded-2xl border border-red-200 p-8 text-center shadow-sm">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-gray-900">{errorMsg}</p>
          <button
            type="button"
            onClick={fetchAttendance}
            className="mt-3 text-xs text-indigo-600 font-medium hover:underline"
          >
            Retry
          </button>
        </div>
      ) : viewMode === "calendar" ? (
        <AttendanceCalendar
          year={currentYear}
          month={currentMonth}
          records={records}
        />
      ) : (
        /* Table View */
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
          {records.length === 0 ? (
            <div className="p-12 text-center text-xs text-gray-400">
              No attendance records found for {formatMonthName(currentYear, currentMonth)}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600 border-collapse">
                <thead className="bg-gray-50/80 text-gray-700 font-semibold border-b border-gray-200 uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Check In</th>
                    <th className="py-3.5 px-4">Check Out</th>
                    <th className="py-3.5 px-4">Duration</th>
                    <th className="py-3.5 px-4">Remark</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {records.map((rec) => (
                    <tr
                      key={rec.id || rec.attendanceDate}
                      className="hover:bg-gray-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-medium text-gray-900">
                        {rec.attendanceDate}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge status={rec.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {formatTimeIST(rec.checkIn)}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {formatTimeIST(rec.checkOut)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-indigo-700">
                        {calculateHoursDuration(rec.checkIn, rec.checkOut)}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs truncate">
                        {rec.remark ? (
                          <span className="text-gray-700 truncate block">
                            {rec.remark}
                          </span>
                        ) : (
                          <span className="text-gray-300 italic">None</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(rec)}
                          className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Details Modal */}
      {selectedRecord && (
        <Modal
          open={Boolean(selectedRecord)}
          onClose={() => setSelectedRecord(null)}
          title={`Attendance Details - ${selectedRecord.attendanceDate}`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <span className="text-xs text-gray-500">Attendance Status:</span>
              <Badge status={selectedRecord.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
              <div>
                <p className="text-xs text-gray-500 font-medium">Check In</p>
                <p className="text-sm font-semibold text-gray-900 mt-1">
                  {formatTimeIST(selectedRecord.checkIn)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Check Out</p>
                <p className="text-sm font-semibold text-gray-900 mt-1">
                  {formatTimeIST(selectedRecord.checkOut)}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-gray-100 bg-white">
              <p className="text-xs text-gray-500 font-medium">Total Duration</p>
              <p className="text-sm font-bold text-indigo-600 mt-0.5">
                {calculateHoursDuration(selectedRecord.checkIn, selectedRecord.checkOut)}
              </p>
            </div>

            {selectedRecord.remark && (
              <div className="p-3.5 rounded-xl border border-gray-100 bg-white">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  Daily Remark
                </div>
                <p className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed">
                  {selectedRecord.remark}
                </p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
