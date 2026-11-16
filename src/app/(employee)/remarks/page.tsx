"use client";
import React, { useEffect, useState, useCallback } from "react";
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Calendar,
  Send,
  Search,
} from "lucide-react";
import { RemarkCard } from "@/components/employee/RemarkCard";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";

interface AttendanceRecord {
  id?: string;
  attendanceDate: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  remark?: string | null;
  remarkUpdatedAt?: string | null;
}

export default function DailyRemarksPage() {
  const { error } = useToast();
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [pastRecords, setPastRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch today's attendance
      const todayRes = await fetch("/api/attendance/today");
      const todayJson = await todayRes.json();
      if (todayJson.success && todayJson.data?.attendance) {
        setTodayRecord(todayJson.data.attendance);
      }

      // 2. Fetch history for past remarks
      const historyRes = await fetch("/api/attendance/my-history?limit=40");
      const historyJson = await historyRes.json();
      if (historyJson.success && historyJson.data?.records) {
        setPastRecords(historyJson.data.records);
      }
    } catch {
      error("Failed to load remarks data");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredHistory = pastRecords
    .filter((r) => r.remark && r.remark.trim().length > 0)
    .filter(
      (r) =>
        r.attendanceDate.includes(searchQuery) ||
        r.remark?.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const formatISTTime = (isoString?: string | null) => {
    if (!isoString) return "";
    try {
      return new Date(isoString).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
          Daily Remarks & Work Logs
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Document your daily contributions and progress. All remarks must be submitted by 9:00 PM IST.
        </p>
      </div>

      {/* Top Grid: Today's Remark Form & Remark Guidelines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RemarkCard
            currentRemark={todayRecord?.remark}
            remarkUpdatedAt={todayRecord?.remarkUpdatedAt}
            onRefresh={fetchData}
          />
        </div>

        {/* Guidelines Card */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <HelpCircle className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-gray-900">Remark Guidelines</h3>
            </div>

            <div className="mt-4 space-y-3 text-xs text-gray-600 leading-relaxed">
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 flex-shrink-0" />
                <p>
                  <strong className="text-gray-900">Completed Deliverables:</strong> List key tasks, tickets, or code commits achieved during your shift.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 flex-shrink-0" />
                <p>
                  <strong className="text-gray-900">Blockers & Hurdles:</strong> Note any dependencies, waiting items, or technical obstacles.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 flex-shrink-0" />
                <p>
                  <strong className="text-gray-900">Next Steps:</strong> Outline your primary goals and focus areas for the following workday.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-gray-100 text-[11px] text-gray-400">
            Timely remarks help team leads verify attendance and calculate performance accurately.
          </div>
        </div>
      </div>

      {/* Past Remarks History */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-base font-semibold text-gray-900">Past Submitted Remarks</h3>
            <p className="text-xs text-gray-500">History of your daily work logs across previous shifts</p>
          </div>

          <div className="relative w-full sm:w-64">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <Search className="w-3.5 h-3.5" />
            </div>
            <input
              type="text"
              placeholder="Search past logs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-gray-400">Loading history...</div>
        ) : filteredHistory.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-400">
            {searchQuery ? "No matching remarks found" : "No previous remarks submitted yet"}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredHistory.map((rec) => (
              <div key={rec.id || rec.attendanceDate} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-gray-900">
                      {rec.attendanceDate}
                    </span>
                    <Badge status={rec.status} />
                  </div>
                  {rec.remarkUpdatedAt && (
                    <span className="text-[11px] text-gray-400">
                      Submitted at {formatISTTime(rec.remarkUpdatedAt)} IST
                    </span>
                  )}
                </div>
                <div className="p-3 bg-gray-50/70 border border-gray-100 rounded-xl text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {rec.remark}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
