"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Calendar,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  MessageSquare,
  AlertCircle,
  Clock,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";

interface LeaveItem {
  id: string;
  userId: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
  status: string;
  adminComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    employeeCode: string;
    name: string;
  };
  reviewedBy?: {
    name: string;
  } | null;
}

export default function AdminLeavesPage() {
  const { success, error: toastError } = useToast();

  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterStatus, setFilterStatus] = useState<string>("PENDING");
  const [filterUser, setFilterUser] = useState<string>("");
  const [employees, setEmployees] = useState<{ id: string; name: string; employeeCode: string }[]>([]);

  // Action Modal State (for approving or rejecting with comment)
  const [actionLeave, setActionLeave] = useState<LeaveItem | null>(null);
  const [actionType, setActionType] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [adminComment, setAdminComment] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Load employee list for filter
  useEffect(() => {
    async function loadEmployees() {
      try {
        const res = await fetch("/api/admin/employees?limit=200");
        const json = await res.json();
        if (json.success) {
          setEmployees(json.data.employees || []);
        }
      } catch {
        // fail silently
      }
    }
    loadEmployees();
  }, []);

  const fetchLeaves = useCallback(
    async (page = currentPage) => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          page: String(page),
          limit: "15",
        });
        if (filterStatus) params.set("status", filterStatus);
        if (filterUser) params.set("userId", filterUser);

        const res = await fetch(`/api/admin/leaves?${params.toString()}`);
        if (res.status === 401) {
          window.location.href = "/admin/login";
          return;
        }
        const data = await res.json();
        if (data.success) {
          setLeaves(data.data.leaves || []);
          setTotal(data.data.total || 0);
          setTotalPages(data.data.totalPages || 1);
        } else {
          toastError(data.error || "Failed to load leave requests");
        }
      } catch {
        toastError("Error fetching leave requests");
      } finally {
        setLoading(false);
      }
    },
    [currentPage, filterStatus, filterUser, toastError]
  );

  useEffect(() => {
    fetchLeaves(currentPage);
  }, [currentPage, filterStatus, filterUser, fetchLeaves]);

  const openActionModal = (leave: LeaveItem, type: "APPROVED" | "REJECTED") => {
    setActionLeave(leave);
    setActionType(type);
    setAdminComment("");
  };

  const handleReviewLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLeave) return;

    try {
      setActionLoading(true);
      const res = await fetch(`/api/admin/leaves/${actionLeave.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: actionType,
          adminComment: adminComment.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (data.success) {
        success(`Leave request ${actionType.toLowerCase()} successfully`);
        setActionLeave(null);
        fetchLeaves(currentPage);
      } else {
        toastError(data.error || "Failed to review leave request");
      }
    } catch {
      toastError("Error updating leave request");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Leave Management</h1>
          <p className="text-sm text-gray-500 mt-1">Review, approve, and track employee leave applications</p>
        </div>
        <Button
          onClick={() => fetchLeaves(currentPage)}
          variant="outline"
          size="md"
          icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
        >
          Refresh
        </Button>
      </div>

      {/* Filter Tabs & Dropdowns */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
          {[
            { label: "Pending", value: "PENDING" },
            { label: "Approved", value: "APPROVED" },
            { label: "Rejected", value: "REJECTED" },
            { label: "All Statuses", value: "" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setFilterStatus(tab.value);
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filterStatus === tab.value
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <select
            value={filterUser}
            onChange={(e) => {
              setFilterUser(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="">Filter by Employee (All)</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.employeeCode})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Leaves List / Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Dates</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Reason</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Admin Comment</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="text-sm">Loading leave requests...</p>
                  </td>
                </tr>
              ) : leaves.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                    <Calendar className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-600">No leave requests found</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {filterStatus ? `No ${filterStatus.toLowerCase()} requests currently` : "No requests match the filters"}
                    </p>
                  </td>
                </tr>
              ) : (
                leaves.map((l) => (
                  <tr key={l.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-gray-900">{l.user?.name}</div>
                      <div className="text-xs font-mono text-gray-400">{l.user?.employeeCode}</div>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-700 whitespace-nowrap">
                      <div className="font-medium">
                        {l.startDate === l.endDate ? l.startDate : `${l.startDate} → ${l.endDate}`}
                      </div>
                      <div className="text-[11px] text-gray-400">
                        Applied {new Date(l.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                        {l.leaveType}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <p className="text-xs text-gray-600 max-w-xs break-words" title={l.reason}>
                        {l.reason}
                      </p>
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge status={l.status} />
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-500">
                      {l.adminComment ? (
                        <div>
                          <p className="italic text-gray-600">&ldquo;{l.adminComment}&rdquo;</p>
                          {l.reviewedBy && (
                            <p className="text-[10px] text-gray-400 mt-0.5">By {l.reviewedBy.name}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {l.status === "PENDING" ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openActionModal(l, "APPROVED")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-green-50 text-green-700 hover:bg-green-100 transition-colors cursor-pointer border border-green-200"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            onClick={() => openActionModal(l, "REJECTED")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100 transition-colors cursor-pointer border border-red-200"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">Resolved</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={(p) => setCurrentPage(p)}
          totalItems={total}
          itemsPerPage={15}
        />
      </div>

      {/* Approve/Reject Confirmation Modal */}
      <Modal
        open={!!actionLeave}
        onClose={() => {
          if (!actionLoading) setActionLeave(null);
        }}
        title={`${actionType === "APPROVED" ? "Approve" : "Reject"} Leave Request`}
        size="md"
      >
        <form onSubmit={handleReviewLeave} className="space-y-4">
          <div
            className={`p-4 rounded-xl border text-sm ${
              actionType === "APPROVED"
                ? "bg-green-50 border-green-200 text-green-900"
                : "bg-red-50 border-red-200 text-red-900"
            }`}
          >
            <p className="font-semibold">
              Are you sure you want to {actionType === "APPROVED" ? "approve" : "reject"} this leave?
            </p>
            <div className="mt-2 text-xs space-y-0.5">
              <p>
                <strong>Employee:</strong> {actionLeave?.user?.name} ({actionLeave?.user?.employeeCode})
              </p>
              <p>
                <strong>Dates:</strong> {actionLeave?.startDate} to {actionLeave?.endDate} ({actionLeave?.leaveType})
              </p>
              <p>
                <strong>Reason:</strong> {actionLeave?.reason}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Admin Comment / Note <span className="text-xs text-gray-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={3}
              value={adminComment}
              onChange={(e) => setAdminComment(e.target.value)}
              placeholder={
                actionType === "APPROVED"
                  ? "e.g. Approved. Please ensure handover of critical tasks."
                  : "e.g. Insufficient coverage on these dates."
              }
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="pt-3 flex justify-end gap-3 border-t border-gray-100">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setActionLeave(null)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={actionType === "APPROVED" ? "primary" : "danger"}
              loading={actionLoading}
            >
              Confirm {actionType === "APPROVED" ? "Approval" : "Rejection"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
