"use client";
import React, { useState } from "react";
import { LogIn, LogOut, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { LiveTimer } from "./LiveTimer";
import { useToast } from "@/components/ui/Toast";

export interface AttendanceRecord {
  id?: string;
  attendanceDate: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  remark?: string | null;
  remarkUpdatedAt?: string | null;
}

export interface DurationInfo {
  hours: number;
  minutes: number;
  totalMinutes: number;
  formatted: string;
}

interface ClockInOutCardProps {
  attendance: AttendanceRecord | null;
  duration: DurationInfo | null;
  currentDate?: string;
  onRefresh: () => void;
}

export function ClockInOutCard({
  attendance,
  duration,
  currentDate,
  onRefresh,
}: ClockInOutCardProps) {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(false);
  const [showConfirmCheckOut, setShowConfirmCheckOut] = useState(false);

  const formatTimeIST = (isoString: string | null | undefined) => {
    if (!isoString) return "--:--";
    try {
      return new Date(isoString).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch {
      return "--:--";
    }
  };

  const isCheckedIn = Boolean(attendance?.checkIn);
  const isCheckedOut = Boolean(attendance?.checkOut);

  // Status computation
  let statusMode: "NOT_CHECKED_IN" | "WORKING" | "CHECKED_OUT" = "NOT_CHECKED_IN";
  if (isCheckedIn && !isCheckedOut) {
    statusMode = "WORKING";
  } else if (isCheckedIn && isCheckedOut) {
    statusMode = "CHECKED_OUT";
  }

  const handleCheckIn = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to check in");
      }
      success("Checked in successfully! Have a productive day.");
      onRefresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error checking in";
      error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setLoading(true);
    setShowConfirmCheckOut(false);
    try {
      const res = await fetch("/api/attendance/check-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to check out");
      }
      success(`Checked out successfully! Total duration: ${data.data.duration?.formatted || ""}`);
      onRefresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error checking out";
      error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 transition-all">
      <div className="flex items-center justify-between pb-4 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-gray-900">Attendance Clock</h3>
            <p className="text-xs text-gray-500">
              {currentDate ? `Date: ${currentDate}` : "Today's shift"}
            </p>
          </div>
        </div>

        <div>
          {statusMode === "NOT_CHECKED_IN" && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
              Not Checked In
            </span>
          )}
          {statusMode === "WORKING" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Currently Working
            </span>
          )}
          {statusMode === "CHECKED_OUT" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Day Completed
            </span>
          )}
        </div>
      </div>

      <div className="my-6">
        {statusMode === "NOT_CHECKED_IN" && (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className="w-16 h-16 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center mb-3 text-slate-400">
              <LogIn className="w-8 h-8 text-indigo-600 ml-0.5" />
            </div>
            <p className="text-sm font-medium text-gray-800">Ready to begin your workday?</p>
            <p className="text-xs text-gray-500 max-w-xs mt-1">
              Click the button below to clock in. Your working hours will begin tracking immediately.
            </p>
          </div>
        )}

        {statusMode === "WORKING" && attendance?.checkIn && (
          <div className="bg-emerald-50/60 rounded-xl p-4 border border-emerald-100/80">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium uppercase tracking-wider text-emerald-800">
                Active Session
              </span>
              <LiveTimer checkInTime={attendance.checkIn} />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-emerald-100/80">
              <div>
                <p className="text-xs text-emerald-700/80 font-medium">Clocked In At</p>
                <p className="text-sm font-semibold text-emerald-950 mt-0.5">
                  {formatTimeIST(attendance.checkIn)}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-700/80 font-medium">Shift Status</p>
                <p className="text-sm font-semibold text-emerald-950 mt-0.5">In Progress</p>
              </div>
            </div>
          </div>
        )}

        {statusMode === "CHECKED_OUT" && attendance?.checkIn && attendance?.checkOut && (
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200/80">
            <div className="flex items-center gap-2 mb-3 text-emerald-700">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Shift Successfully Completed
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-200/60">
              <div>
                <p className="text-xs text-gray-500 font-medium">In Time</p>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {formatTimeIST(attendance.checkIn)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Out Time</p>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {formatTimeIST(attendance.checkOut)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Net Duration</p>
                <p className="text-sm font-semibold text-indigo-700 mt-0.5">
                  {duration?.formatted || "Calculated"}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div>
        {statusMode === "NOT_CHECKED_IN" && (
          <button
            type="button"
            onClick={handleCheckIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {loading ? "Recording Check-In..." : "Clock In"}
          </button>
        )}

        {statusMode === "WORKING" && (
          <>
            {!showConfirmCheckOut ? (
              <button
                type="button"
                onClick={() => setShowConfirmCheckOut(true)}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Clock Out
              </button>
            ) : (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                <div className="flex items-start gap-2 text-rose-800 text-xs">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>
                    Are you sure you want to clock out? Once clocked out, your shift for today will end.
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCheckOut}
                    disabled={loading}
                    className="flex-1 py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? "Processing..." : "Confirm Clock Out"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmCheckOut(false)}
                    disabled={loading}
                    className="py-2 px-3 rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-medium transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {statusMode === "CHECKED_OUT" && (
          <div className="text-center py-2 px-3 rounded-xl bg-gray-50 border border-gray-200/60 text-xs text-gray-600">
            Attendance recorded for today. See you tomorrow!
          </div>
        )}
      </div>
    </div>
  );
}
