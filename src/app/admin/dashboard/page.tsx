"use client";
import { useEffect, useState, useCallback } from "react";
import { Users, Clock, CheckCircle, Calendar, RefreshCw, AlertTriangle, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";

function fmtTime(iso: string | null | undefined) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return "-";
  }
}

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  subtext?: string;
  href?: string;
}

function StatCard({ label, value, icon: Icon, color, subtext, href }: StatCardProps) {
  const content = (
    <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:border-gray-300 transition-all">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-500">{label}</span>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      <div className="flex items-baseline justify-between">
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {href && (
          <span className="text-xs text-indigo-600 font-medium flex items-center gap-0.5 hover:underline">
            View <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
      {subtext && <p className="text-xs text-gray-400 mt-1">{subtext}</p>}
    </div>
  );

  return href ? <Link href={href} className="block">{content}</Link> : content;
}

interface AttendanceRecord {
  id: string;
  userId: string;
  attendanceDate: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  remark: string | null;
  user: {
    id: string;
    employeeCode: string;
    name: string;
  };
  duration: { hours: number; minutes: number } | null;
}

interface DashboardData {
  overview: {
    totalEmployees: number;
    presentToday: number;
    currentlyWorking: number;
    pendingLeaves: number;
  };
  todayAttendances: AttendanceRecord[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch("/api/admin/dashboard");
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        setError(json.error || "Failed to load dashboard data");
      }
    } catch {
      setError("Failed to fetch dashboard data. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-7 bg-gray-200 rounded-md w-40 animate-pulse" />
            <div className="h-4 bg-gray-200 rounded-md w-60 animate-pulse" />
          </div>
          <div className="h-9 bg-gray-200 rounded-lg w-24 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-gray-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-gray-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center max-w-lg mx-auto">
          <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-red-900 mb-1">Failed to load overview</h2>
          <p className="text-sm text-red-700 mb-4">{error}</p>
          <button
            onClick={fetchData}
            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { overview, todayAttendances } = data || {
    overview: { totalEmployees: 0, presentToday: 0, currentlyWorking: 0, pendingLeaves: 0 },
    todayAttendances: [],
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Dashboard Overview</h1>
          <p className="text-sm text-gray-500 mt-1">Real-time attendance and office activity overview</p>
        </div>
        <button
          onClick={fetchData}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 active:bg-gray-100 transition-colors shadow-sm disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-indigo-600" : "text-gray-500"}`} />
          <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
        </button>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Employees"
          value={overview?.totalEmployees ?? 0}
          icon={Users}
          color="bg-blue-50 text-blue-600"
          subtext="Active in organization"
          href="/admin/employees"
        />
        <StatCard
          label="Present Today"
          value={overview?.presentToday ?? 0}
          icon={CheckCircle}
          color="bg-green-50 text-green-600"
          subtext="Checked in today"
          href="/admin/attendance"
        />
        <StatCard
          label="Currently Working"
          value={overview?.currentlyWorking ?? 0}
          icon={Clock}
          color="bg-indigo-50 text-indigo-600"
          subtext="In office right now"
        />
        <StatCard
          label="Pending Leaves"
          value={overview?.pendingLeaves ?? 0}
          icon={Calendar}
          color="bg-orange-50 text-orange-600"
          subtext="Requests awaiting review"
          href="/admin/leaves"
        />
      </div>

      {/* Today's Attendance Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-gray-900 text-base">Today&apos;s Attendance</h2>
            <p className="text-xs text-gray-500 mt-0.5">Showing live records for the current day</p>
          </div>
          <Link
            href="/admin/attendance"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-1"
          >
            All records &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Check In</th>
                <th className="px-6 py-3.5">Check Out</th>
                <th className="px-6 py-3.5">Duration</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Daily Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {!todayAttendances || todayAttendances.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-500">No attendance records for today</p>
                    <p className="text-xs text-gray-400 mt-0.5">Records will appear as employees check in</p>
                  </td>
                </tr>
              ) : (
                todayAttendances.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-gray-900">{a.user?.name}</div>
                      <div className="text-xs font-mono text-gray-400">{a.user?.employeeCode}</div>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-gray-600">
                      {fmtTime(a.checkIn)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-gray-600">
                      {fmtTime(a.checkOut)}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-600">
                      {a.duration ? (
                        <span className="font-medium text-gray-800">
                          {a.duration.hours}h {a.duration.minutes}m
                        </span>
                      ) : a.checkIn && !a.checkOut ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-indigo-600 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse" />
                          In progress
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge status={a.status} />
                    </td>
                    <td className="px-6 py-3.5">
                      {a.remark ? (
                        <div className="max-w-xs truncate text-xs text-gray-600" title={a.remark}>
                          <span className="inline-block w-2 h-2 rounded-full bg-green-500 mr-1.5" />
                          {a.remark}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 italic">Not submitted</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
