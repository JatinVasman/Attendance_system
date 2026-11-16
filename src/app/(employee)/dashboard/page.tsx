"use client";
import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ClockInOutCard,
  AttendanceRecord,
  DurationInfo,
} from "@/components/employee/ClockInOutCard";
import { RemarkCard } from "@/components/employee/RemarkCard";
import {
  CalendarDays,
  Clock,
  Sparkles,
  CalendarOff,
  ChevronRight,
  PartyPopper,
  CheckCircle,
  Timer,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";

interface Holiday {
  id: string;
  date: string;
  name: string;
  type: string;
}

interface PendingLeave {
  id: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
  status: string;
}

interface DashboardData {
  today: {
    attendance: AttendanceRecord | null;
    duration: DurationInfo | null;
    date: string;
  };
  monthly: {
    presentDays: number;
    totalHours: number;
    totalMinutes: number;
  };
  pendingLeaves: PendingLeave[];
  upcomingHolidays: Holiday[];
  user: {
    id: string;
    name: string;
    employeeCode: string;
    mustChangePassword: boolean;
  };
}

export default function EmployeeDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("Welcome");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 17) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  const fetchDashboardData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch("/api/employee/dashboard");
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load dashboard data");
      }
      setData(json.data);
      setErrorMsg(null);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error loading dashboard");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);


  const formatDateDisplay = (dateStr: string) => {
    try {
      const [year, month, day] = dateStr.split("-").map(Number);
      const d = new Date(year, month - 1, day);
      return d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 bg-gray-200/80 rounded-2xl w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-24 bg-gray-200/80 rounded-2xl" />
          <div className="h-24 bg-gray-200/80 rounded-2xl" />
          <div className="h-24 bg-gray-200/80 rounded-2xl" />
          <div className="h-24 bg-gray-200/80 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-gray-200/80 rounded-2xl" />
          <div className="h-80 bg-gray-200/80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-gray-200 shadow-sm">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-gray-900">Dashboard Unavailable</h3>
        <p className="text-xs text-gray-500 mt-1">{errorMsg || "Unable to fetch information"}</p>
        <button
          type="button"
          onClick={() => fetchDashboardData()}
          className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          Try Again
        </button>
      </div>
    );
  }

  const { today, monthly, pendingLeaves, upcomingHolidays, user } = data;
  const isCheckedIn = Boolean(today.attendance?.checkIn);
  const isCheckedOut = Boolean(today.attendance?.checkOut);

  return (
    <div className="space-y-6">
      {/* Welcome Hero Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100/80">
              {user.employeeCode}
            </span>
            <span className="text-xs text-gray-400">&bull;</span>
            <span className="text-xs text-gray-500">
              {formatDateDisplay(today.date)}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
            {greeting}, {user.name}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Welcome to your daily workspace. Stay on top of your attendance, daily remarks, and leave requests.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchDashboardData(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-medium transition-colors self-start sm:self-auto cursor-pointer"
          title="Refresh dashboard"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-indigo-600" : ""}`} />
          <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
        </button>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today's Status */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Today&apos;s Status</p>
            <p className="text-lg font-bold text-gray-900 mt-1">
              {!isCheckedIn
                ? "Not Started"
                : !isCheckedOut
                ? "In Progress"
                : "Completed"}
            </p>
            <div className="mt-1">
              <span
                className={`inline-block text-[11px] font-medium ${
                  !isCheckedIn
                    ? "text-gray-500"
                    : !isCheckedOut
                    ? "text-emerald-600"
                    : "text-blue-600"
                }`}
              >
                {!isCheckedIn
                  ? "Clock in when ready"
                  : !isCheckedOut
                  ? "Timer running"
                  : "Recorded successfully"}
              </span>
            </div>
          </div>
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
              !isCheckedIn
                ? "bg-gray-100 text-gray-500"
                : !isCheckedOut
                ? "bg-emerald-50 text-emerald-600"
                : "bg-blue-50 text-blue-600"
            }`}
          >
            {!isCheckedIn ? (
              <Clock className="w-5 h-5" />
            ) : !isCheckedOut ? (
              <Timer className="w-5 h-5 animate-pulse" />
            ) : (
              <CheckCircle className="w-5 h-5" />
            )}
          </div>
        </div>

        {/* Card 2: Monthly Attendance */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">This Month&apos;s Presence</p>
            <p className="text-lg font-bold text-gray-900 mt-1">
              {monthly.presentDays} <span className="text-xs font-normal text-gray-500">days</span>
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Present attendance entries</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <CalendarDays className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Total Monthly Hours */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Logged Hours (Month)</p>
            <p className="text-lg font-bold text-gray-900 mt-1">
              {monthly.totalHours}h {monthly.totalMinutes}m
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Across all completed shifts</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Pending Leaves */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Pending Leaves</p>
            <p className="text-lg font-bold text-gray-900 mt-1">
              {pendingLeaves.length}{" "}
              <span className="text-xs font-normal text-gray-500">requests</span>
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Awaiting admin review</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <CalendarOff className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Actions Grid (Clock In/Out & Remark) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ClockInOutCard
          attendance={today.attendance}
          duration={today.duration}
          currentDate={today.date}
          onRefresh={() => fetchDashboardData(true)}
        />

        <RemarkCard
          currentRemark={today.attendance?.remark}
          remarkUpdatedAt={today.attendance?.remarkUpdatedAt}
          onRefresh={() => fetchDashboardData(true)}
        />
      </div>

      {/* Bottom Information Grid: Upcoming Holidays & Pending Leaves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Holidays Card */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
                <PartyPopper className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-gray-900">Upcoming Holidays</h3>
            </div>
            <span className="text-xs text-gray-400">Office Calendar</span>
          </div>

          <div className="mt-4 divide-y divide-gray-100">
            {upcomingHolidays.length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-400">No upcoming holidays scheduled</p>
            ) : (
              upcomingHolidays.map((holiday) => (
                <div key={holiday.id} className="py-3 flex items-center justify-between first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex flex-col items-center justify-center text-center font-bold text-xs flex-shrink-0">
                      <span>{holiday.date.split("-")[2]}</span>
                      <span className="text-[9px] uppercase font-medium">
                        {new Date(holiday.date).toLocaleDateString("en-IN", { month: "short" })}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-900">{holiday.name}</p>
                      <p className="text-[11px] text-gray-400">{holiday.date}</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-50 text-purple-700 border border-purple-100">
                    {holiday.type}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Leave Requests Card */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                  <CalendarOff className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-gray-900">Pending Leave Requests</h3>
              </div>
              <Link
                href="/leave"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="mt-4 divide-y divide-gray-100">
              {pendingLeaves.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-xs text-gray-400">You have no pending leave applications</p>
                  <Link
                    href="/leave"
                    className="inline-block mt-2 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Apply for leave &rarr;
                  </Link>
                </div>
              ) : (
                pendingLeaves.map((leave) => (
                  <div key={leave.id} className="py-3 flex items-center justify-between first:pt-0 last:pb-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-gray-900">
                          {leave.startDate} to {leave.endDate}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 font-medium">
                          {leave.leaveType}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 truncate max-w-xs mt-0.5">
                        {leave.reason}
                      </p>
                    </div>
                    <Badge status="PENDING" />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Need time off?</span>
            <Link
              href="/leave"
              className="font-semibold text-indigo-600 hover:text-indigo-800"
            >
              + Submit New Request
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
