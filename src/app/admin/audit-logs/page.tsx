"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  History,
  Filter,
  RefreshCw,
  Clock,
  Shield,
  User,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";

interface AuditLogItem {
  id: string;
  actorId: string;
  action: string;
  targetId: string | null;
  oldValue: string | null;
  newValue: string | null;
  reason: string | null;
  createdAt: string;
  actor: {
    employeeCode: string;
    name: string;
  };
}

export default function AdminAuditLogsPage() {
  const { error: toastError } = useToast();

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterAction, setFilterAction] = useState("");

  const fetchLogs = useCallback(
    async (page = currentPage) => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        });
        if (filterAction) params.set("action", filterAction);

        const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
        if (res.status === 401) {
          window.location.href = "/admin/login";
          return;
        }
        const data = await res.json();
        if (data.success) {
          setLogs(data.data.logs || []);
          setTotal(data.data.total || 0);
          setTotalPages(data.data.totalPages || 1);
        } else {
          toastError(data.error || "Failed to load audit logs");
        }
      } catch {
        toastError("Error fetching audit logs");
      } finally {
        setLoading(false);
      }
    },
    [currentPage, filterAction, toastError]
  );

  useEffect(() => {
    fetchLogs(currentPage);
  }, [currentPage, filterAction, fetchLogs]);

  const handleActionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFilterAction(e.target.value);
    setCurrentPage(1);
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">System Audit Logs</h1>
          <p className="text-sm text-gray-500 mt-1">
            Immutable tracking of administrative actions, data edits, and permission changes
          </p>
        </div>
        <Button
          onClick={() => fetchLogs(currentPage)}
          variant="outline"
          size="md"
          icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
        >
          Refresh Logs
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">
            Filter Action:
          </label>
          <select
            value={filterAction}
            onChange={handleActionChange}
            className="w-full sm:w-64 px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="">All Actions</option>
            <option value="ATTENDANCE_EDIT">ATTENDANCE_EDIT</option>
            <option value="ATTENDANCE_MANUAL">ATTENDANCE_MANUAL</option>
            <option value="LEAVE_APPROVE">LEAVE_APPROVE</option>
            <option value="LEAVE_REJECT">LEAVE_REJECT</option>
            <option value="EMPLOYEE_CREATE">EMPLOYEE_CREATE</option>
            <option value="EMPLOYEE_UPDATE">EMPLOYEE_UPDATE</option>
            <option value="SETTINGS_UPDATE">SETTINGS_UPDATE</option>
            <option value="HOLIDAY_CREATE">HOLIDAY_CREATE</option>
            <option value="HOLIDAY_DELETE">HOLIDAY_DELETE</option>
          </select>
        </div>

        <p className="text-xs text-gray-400">
          Total Recorded: <span className="font-semibold text-gray-700">{total}</span>
        </p>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Timestamp</th>
                <th className="px-6 py-3.5">Actor</th>
                <th className="px-6 py-3.5">Action</th>
                <th className="px-6 py-3.5">Target</th>
                <th className="px-6 py-3.5">Reason / Justification</th>
                <th className="px-6 py-3.5">Changes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="text-sm">Loading audit records...</p>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    <History className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-600">No audit logs found</p>
                    <p className="text-xs text-gray-400 mt-0.5">Actions taken by administrators will appear here</p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  return (
                    <tr key={log.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500 font-mono">
                        <div>
                          {new Date(log.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {new Date(log.createdAt).toLocaleTimeString("en-IN", {
                            timeZone: "Asia/Kolkata",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                            hour12: true,
                          })}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-semibold text-gray-900 text-xs">
                          {log.actor?.name || "System"}
                        </div>
                        <div className="text-[11px] font-mono text-gray-400">
                          {log.actor?.employeeCode || log.actorId}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium bg-gray-100 text-gray-800">
                          {log.action}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-gray-500">
                        {log.targetId ? log.targetId.substring(0, 12) + "..." : "-"}
                      </td>

                      <td className="px-6 py-4">
                        {log.reason ? (
                          <p className="text-xs text-gray-700 max-w-xs">{log.reason}</p>
                        ) : (
                          <span className="text-xs text-gray-400 italic">No reason logged</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-xs font-mono">
                        {log.oldValue || log.newValue ? (
                          <div className="space-y-1 max-w-xs">
                            {log.oldValue && (
                              <div className="truncate text-red-600 bg-red-50 px-1.5 py-0.5 rounded text-[11px]">
                                - {log.oldValue}
                              </div>
                            )}
                            {log.newValue && (
                              <div className="truncate text-green-700 bg-green-50 px-1.5 py-0.5 rounded text-[11px]">
                                + {log.newValue}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={(p) => setCurrentPage(p)}
          totalItems={total}
          itemsPerPage={20}
        />
      </div>
    </div>
  );
}
