"use client";
import React, { useState, useEffect } from "react";
import { FileText, Send, AlertCircle, Clock, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface RemarkCardProps {
  currentRemark?: string | null;
  remarkUpdatedAt?: string | null;
  onRefresh: () => void;
}

export function RemarkCard({ currentRemark, remarkUpdatedAt, onRefresh }: RemarkCardProps) {
  const { success, error } = useToast();
  const [remarkText, setRemarkText] = useState(currentRemark || "");
  const [loading, setLoading] = useState(false);
  const [isPastDeadline, setIsPastDeadline] = useState(false);
  const [isNearDeadline, setIsNearDeadline] = useState(false);
  const [hoursLeft, setHoursLeft] = useState<number | null>(null);

  // Sync internal state when prop changes
  useEffect(() => {
    if (currentRemark !== undefined && currentRemark !== null) {
      setRemarkText(currentRemark);
    }
  }, [currentRemark]);

  // Check IST time against 9:00 PM (21:00) IST deadline
  useEffect(() => {
    const checkDeadline = () => {
      try {
        const now = new Date();
        const istHourStr = now.toLocaleTimeString("en-US", {
          timeZone: "Asia/Kolkata",
          hour: "numeric",
          hour12: false,
        });
        const istHour = parseInt(istHourStr, 10);
        const deadlineHour = 21; // 9:00 PM IST

        if (istHour >= deadlineHour) {
          setIsPastDeadline(true);
          setIsNearDeadline(false);
          setHoursLeft(0);
        } else {
          setIsPastDeadline(false);
          const diff = deadlineHour - istHour;
          setHoursLeft(diff);
          setIsNearDeadline(diff <= 2); // 7 PM - 9 PM IST
        }
      } catch {
        // Fallback
      }
    };

    checkDeadline();
    const interval = setInterval(checkDeadline, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);

  const formatIST = (isoString?: string | null) => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remarkText.trim()) {
      error("Remark cannot be empty");
      return;
    }
    if (remarkText.length > 1000) {
      error("Remark cannot exceed 1000 characters");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/attendance/remark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remark: remarkText.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to submit remark");
      }
      success("Daily remark submitted successfully!");
      onRefresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error submitting remark";
      error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900">Today&apos;s Work Remark</h3>
              <p className="text-xs text-gray-500">
                Daily summary submitted before 9:00 PM IST
              </p>
            </div>
          </div>

          {currentRemark ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Submitted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="w-3.5 h-3.5" />
              Pending
            </span>
          )}
        </div>

        {/* Deadline Notice */}
        {isPastDeadline ? (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Deadline has passed:</span> Submissions close at 9:00 PM IST. If you missed submitting, please contact your supervisor.
            </div>
          </div>
        ) : isNearDeadline ? (
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-800">
            <Clock className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Reminder:</span> Approximately {hoursLeft} hour(s) left before the 9:00 PM IST daily deadline.
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="relative">
            <textarea
              rows={4}
              value={remarkText}
              onChange={(e) => setRemarkText(e.target.value)}
              disabled={loading || isPastDeadline}
              maxLength={1000}
              placeholder="Outline what you accomplished today, key progress made, or any blockers faced..."
              className="w-full p-3 text-sm bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none disabled:opacity-60 disabled:cursor-not-allowed"
            />
            <div className="flex items-center justify-between mt-1 text-xs text-gray-400 px-1">
              <span>
                {remarkUpdatedAt && (
                  <span className="text-gray-500">
                    Last updated at {formatIST(remarkUpdatedAt)} IST
                  </span>
                )}
              </span>
              <span
                className={`font-mono text-xs ${
                  remarkText.length > 900 ? "text-amber-600 font-semibold" : "text-gray-400"
                }`}
              >
                {remarkText.length} / 1000
              </span>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-end">
            <button
              type="submit"
              disabled={loading || isPastDeadline || !remarkText.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {loading
                ? "Submitting..."
                : currentRemark
                ? "Update Remark"
                : "Submit Today's Remark"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
