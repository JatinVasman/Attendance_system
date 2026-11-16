"use client";
import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Clock, Calendar as CalendarIcon, FileText } from "lucide-react";

export interface AttendanceItem {
  id?: string;
  attendanceDate: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  remark?: string | null;
}

interface AttendanceCalendarProps {
  year: number;
  month: number; // 1-12
  records: AttendanceItem[];
}

export function AttendanceCalendar({ year, month, records }: AttendanceCalendarProps) {
  const [selectedDayRecord, setSelectedDayRecord] = useState<{
    dateStr: string;
    record?: AttendanceItem;
  } | null>(null);

  // Month details (month is 1-indexed)
  const firstDayOfMonth = new Date(year, month - 1, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, month, 0).getDate();

  // Create lookup map for date -> AttendanceItem
  const recordMap = new Map<string, AttendanceItem>();
  records.forEach((r) => {
    recordMap.set(r.attendanceDate, r);
  });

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

  const getStatusColor = (status?: string, isSunday?: boolean) => {
    if (!status) {
      return isSunday ? "bg-gray-50 text-gray-400" : "bg-white text-gray-700";
    }
    switch (status.toUpperCase()) {
      case "PRESENT":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "ABSENT":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "HALF_DAY":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "LEAVE":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "HOLIDAY":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "PENDING_REVIEW":
        return "bg-orange-50 text-orange-700 border-orange-200";
      default:
        return "bg-gray-50 text-gray-600 border-gray-200";
    }
  };

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6">
      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-xs font-semibold text-gray-500 pb-3 border-b border-gray-100">
        {dayNames.map((d, i) => (
          <div key={d} className={i === 0 ? "text-rose-500 font-bold" : ""}>
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2 pt-3">
        {/* Leading empty slots */}
        {Array.from({ length: firstDayOfMonth }).map((_, index) => (
          <div key={`empty-${index}`} className="h-16 sm:h-20 rounded-xl bg-gray-50/40 opacity-40" />
        ))}

        {/* Days of the month */}
        {Array.from({ length: daysInMonth }).map((_, index) => {
          const day = index + 1;
          const monthPad = month.toString().padStart(2, "0");
          const dayPad = day.toString().padStart(2, "0");
          const dateStr = `${year}-${monthPad}-${dayPad}`;

          const dayOfWeek = new Date(year, month - 1, day).getDay();
          const isSunday = dayOfWeek === 0;

          const record = recordMap.get(dateStr);
          const hasRecord = Boolean(record);

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => setSelectedDayRecord({ dateStr, record })}
              className={`h-16 sm:h-20 p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-all hover:ring-2 hover:ring-indigo-400 cursor-pointer ${
                hasRecord
                  ? getStatusColor(record?.status)
                  : isSunday
                  ? "bg-gray-50/70 border-gray-100 text-gray-400"
                  : "bg-white border-gray-100 hover:border-gray-300 text-gray-700"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs font-semibold ${
                    isSunday ? "text-rose-500" : "text-gray-900"
                  }`}
                >
                  {day}
                </span>
                {record?.status && (
                  <span className="hidden sm:inline-block w-2 h-2 rounded-full bg-current" />
                )}
              </div>

              {hasRecord ? (
                <div className="w-full">
                  <div className="truncate text-[10px] font-medium uppercase tracking-tight">
                    {record?.status?.replace("_", " ")}
                  </div>
                  {record?.checkIn && (
                    <div className="hidden sm:block text-[9px] opacity-75 truncate">
                      {formatTimeIST(record.checkIn)}
                    </div>
                  )}
                </div>
              ) : isSunday ? (
                <span className="text-[10px] text-gray-400 italic">Off</span>
              ) : (
                <span className="text-[10px] text-gray-300">-</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-6 pt-4 border-t border-gray-100 flex flex-wrap items-center gap-3 text-xs text-gray-600">
        <span className="font-semibold text-gray-800">Legend:</span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span>Present</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          <span>Absent</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span>Half Day</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          <span>Leave</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
          <span>Holiday</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
          <span>Pending Review</span>
        </div>
      </div>

      {/* Day Details Modal */}
      {selectedDayRecord && (
        <Modal
          open={Boolean(selectedDayRecord)}
          onClose={() => setSelectedDayRecord(null)}
          title={`Attendance Details - ${selectedDayRecord.dateStr}`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <span className="text-xs text-gray-500">Recorded Status:</span>
              <Badge status={selectedDayRecord.record?.status || "NO_RECORD"} />
            </div>

            {selectedDayRecord.record ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                  <div>
                    <div className="flex items-center gap-1 text-xs text-gray-500 font-medium">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      Check In Time
                    </div>
                    <div className="text-sm font-semibold text-gray-900 mt-1">
                      {formatTimeIST(selectedDayRecord.record.checkIn)}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-xs text-gray-500 font-medium">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      Check Out Time
                    </div>
                    <div className="text-sm font-semibold text-gray-900 mt-1">
                      {formatTimeIST(selectedDayRecord.record.checkOut)}
                    </div>
                  </div>
                </div>

                {selectedDayRecord.record.remark && (
                  <div className="p-3.5 rounded-xl border border-gray-100 bg-white">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-600" />
                      Submitted Remark:
                    </div>
                    <p className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed">
                      {selectedDayRecord.record.remark}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-6 text-center text-sm text-gray-500">
                No attendance record logged for this date.
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
