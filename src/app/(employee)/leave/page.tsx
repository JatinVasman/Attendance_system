"use client";
import React, { useEffect, useState, useCallback } from "react";
import {
  CalendarOff,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  Calendar,
  AlertCircle,
  MessageSquare,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

interface LeaveItem {
  id: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
  status: string;
  adminComment?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: { name: string } | null;
  createdAt: string;
}

const LEAVE_TYPES = [
  { value: "CASUAL", label: "Casual Leave" },
  { value: "SICK", label: "Sick Leave" },
  { value: "HALF_DAY", label: "Half Day Leave" },
  { value: "UNPAID", label: "Unpaid Leave" },
  { value: "OTHER", label: "Other" },
];

export default function LeaveRequestsPage() {
  const { success, error } = useToast();
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Form states
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [leaveType, setLeaveType] = useState("CASUAL");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const fetchLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/leave/my-requests");
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load leave requests");
      }
      setLeaves(json.data.leaves || []);
    } catch (err: unknown) {
      error(err instanceof Error ? err.message : "Error loading leave requests");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!startDate || !endDate) {
      setFormError("Both start and end dates are required");
      return;
    }
    if (startDate > endDate) {
      setFormError("Start date cannot be after end date");
      return;
    }
    if (!reason.trim()) {
      setFormError("Please provide a reason for the leave request");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/leave/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate,
          leaveType,
          reason: reason.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to submit leave request");
      }

      success("Leave request submitted successfully for approval");
      setModalOpen(false);
      // Reset form
      setStartDate("");
      setEndDate("");
      setLeaveType("CASUAL");
      setReason("");
      fetchLeaves();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error submitting request";
      setFormError(msg);
      error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelLeave = async (id: string) => {
    if (!window.confirm("Are you sure you want to cancel this pending leave request?")) {
      return;
    }

    setCancellingId(id);
    try {
      const res = await fetch(`/api/leave/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to cancel leave request");
      }
      success("Leave request cancelled successfully");
      fetchLeaves();
    } catch (err: unknown) {
      error(err instanceof Error ? err.message : "Error cancelling leave");
    } finally {
      setCancellingId(null);
    }
  };

  const calculateDays = (start: string, end: string) => {
    try {
      const s = new Date(start).getTime();
      const e = new Date(end).getTime();
      const diffDays = Math.round((e - s) / (1000 * 3600 * 24)) + 1;
      return diffDays > 0 ? `${diffDays} day${diffDays > 1 ? "s" : ""}` : "1 day";
    } catch {
      return "1 day";
    }
  };

  const formatIST = (isoString?: string | null) => {
    if (!isoString) return "";
    try {
      return new Date(isoString).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "";
    }
  };

  // Filter leaves
  const filteredLeaves = leaves.filter((item) => {
    if (filterStatus === "ALL") return true;
    return item.status === filterStatus;
  });

  const pendingCount = leaves.filter((l) => l.status === "PENDING").length;
  const approvedCount = leaves.filter((l) => l.status === "APPROVED").length;
  const rejectedCount = leaves.filter((l) => l.status === "REJECTED").length;

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
            Leave Requests
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Apply for leave, track request statuses, and review manager approvals.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Apply for Leave</span>
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Total Applied</p>
          <p className="text-lg font-bold text-gray-900 mt-1">{leaves.length}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">All time applications</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Pending Review</p>
          <p className="text-lg font-bold text-amber-600 mt-1">{pendingCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Awaiting manager action</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Approved</p>
          <p className="text-lg font-bold text-emerald-600 mt-1">{approvedCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Confirmed time off</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Rejected</p>
          <p className="text-lg font-bold text-rose-600 mt-1">{rejectedCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Declined requests</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 space-y-5">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pb-4 border-b border-gray-100">
          {["ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED"].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                filterStatus === status
                  ? "bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100/80 shadow-2xs"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {status === "ALL" ? "All Requests" : status.charAt(0) + status.slice(1).toLowerCase()}
              <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] bg-gray-100 text-gray-600">
                {status === "ALL"
                  ? leaves.length
                  : leaves.filter((l) => l.status === status).length}
              </span>
            </button>
          ))}
        </div>

        {/* Requests List */}
        {loading ? (
          <div className="py-12 text-center text-xs text-gray-400">Loading leave requests...</div>
        ) : filteredLeaves.length === 0 ? (
          <div className="py-12 text-center">
            <CalendarOff className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-xs font-medium text-gray-500">No leave requests found</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {filterStatus === "ALL"
                ? "You haven't submitted any leave applications yet."
                : `No requests match status "${filterStatus}".`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredLeaves.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-gray-200/80 bg-white hover:border-gray-300 transition-colors shadow-2xs flex flex-col md:flex-row md:items-start justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-gray-900">
                      {item.startDate} &rarr; {item.endDate}
                    </span>
                    <span className="text-xs text-gray-500 font-medium">
                      ({calculateDays(item.startDate, item.endDate)})
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-gray-100 text-gray-700">
                      {item.leaveType}
                    </span>
                    <Badge status={item.status} />
                  </div>

                  <p className="text-xs text-gray-600 leading-relaxed">
                    <strong className="text-gray-700">Reason:</strong> {item.reason}
                  </p>

                  {/* Review feedback info if available */}
                  {(item.reviewedBy || item.adminComment) && (
                    <div className="mt-2 p-2.5 rounded-lg bg-gray-50 border border-gray-100 text-xs text-gray-600 space-y-1">
                      {item.reviewedBy && (
                        <div className="flex items-center gap-1.5 text-gray-500 text-[11px]">
                          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                          <span>
                            Reviewed by <strong>{item.reviewedBy.name}</strong> on {formatIST(item.reviewedAt)}
                          </span>
                        </div>
                      )}
                      {item.adminComment && (
                        <p className="text-xs text-gray-700">
                          <strong className="text-gray-900">Admin Comment:</strong> {item.adminComment}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="text-[11px] text-gray-400">
                    Requested on {formatIST(item.createdAt)}
                  </div>
                </div>

                {/* Actions */}
                {item.status === "PENDING" && (
                  <div className="flex items-center gap-2 self-end md:self-start">
                    <button
                      type="button"
                      onClick={() => handleCancelLeave(item.id)}
                      disabled={cancellingId === item.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{cancellingId === item.id ? "Cancelling..." : "Cancel Request"}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Apply Leave Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Apply for Leave"
        size="md"
      >
        <form onSubmit={handleApplyLeave} className="space-y-4">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-gray-50/50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-gray-50/50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-gray-50/50 border border-gray-300 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            >
              {LEAVE_TYPES.map((lt) => (
                <option key={lt.value} value={lt.value}>
                  {lt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Reason / Justification
            </label>
            <textarea
              required
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide context for your leave request (e.g. personal family event, medical appointment)..."
              className="w-full p-3 text-xs bg-gray-50/50 border border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 resize-none"
            />
            <p className="text-[10px] text-gray-400 text-right mt-0.5">
              {reason.length} / 500 characters
            </p>
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Submitting..." : "Submit Leave Application"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
