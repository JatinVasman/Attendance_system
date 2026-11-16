"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Search,
  Calendar,
  RefreshCw,
  Clock,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";

interface RemarkRecord {
  id: string;
  userId: string;
  attendanceDate: string;
  remark: string;
  remarkUpdatedAt: string | null;
  user: {
    id: string;
    employeeCode: string;
    name: string;
  };
}

interface SimpleUser {
  id: string;
  name: string;
  employeeCode: string;
}

export default function AdminRemarksPage() {
  const { error: toastError } = useToast();

  const [remarks, setRemarks] = useState<RemarkRecord[]>([]);
  const [employees, setEmployees] = useState<SimpleUser[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterDate, setFilterDate] = useState("");
  const [filterUser, setFilterUser] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Load employees for filter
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

  const fetchRemarks = useCallback(
    async (page = currentPage) => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          page: String(page),
          limit: "15",
        });
        if (filterDate) params.set("date", filterDate);
        if (filterUser) params.set("userId", filterUser);
        if (searchTerm.trim()) params.set("search", searchTerm.trim());

        const res = await fetch(`/api/admin/remarks?${params.toString()}`);
        if (res.status === 401) {
          window.location.href = "/admin/login";
          return;
        }
        const data = await res.json();
        if (data.success) {
          setRemarks(data.data.remarks || []);
          setTotal(data.data.total || 0);
          setTotalPages(data.data.totalPages || 1);
        } else {
          toastError(data.error || "Failed to load remarks");
        }
      } catch {
        toastError("Error loading remarks");
      } finally {
        setLoading(false);
      }
    },
    [currentPage, filterDate, filterUser, searchTerm, toastError]
  );

  useEffect(() => {
    fetchRemarks(currentPage);
  }, [currentPage, filterDate, filterUser, fetchRemarks]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchRemarks(1);
  };

  const handleResetFilters = () => {
    setFilterDate("");
    setFilterUser("");
    setSearchTerm("");
    setCurrentPage(1);
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Work Remarks</h1>
          <p className="text-sm text-gray-500 mt-1">Review daily tasks, summaries, and notes submitted by employees</p>
        </div>
        <Button
          onClick={() => fetchRemarks(currentPage)}
          variant="outline"
          size="md"
          icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
        >
          Refresh
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Search Text
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search remark keywords..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Date
            </label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Employee
            </label>
            <select
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <Button type="submit" variant="secondary" size="md" className="flex-1">
              Apply Filters
            </Button>
            {(filterDate || filterUser || searchTerm) && (
              <Button type="button" variant="ghost" size="md" onClick={handleResetFilters}>
                Clear
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* Remarks Table / Feed */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Work Remark / Summary</th>
                <th className="px-6 py-3.5">Submitted / Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="text-sm">Loading remarks...</p>
                  </td>
                </tr>
              ) : remarks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-400">
                    <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-600">No work remarks found</p>
                    <p className="text-xs text-gray-400 mt-0.5">Try widening your date or search filters</p>
                  </td>
                </tr>
              ) : (
                remarks.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-4 align-top whitespace-nowrap">
                      <div className="font-semibold text-gray-900">{r.user?.name}</div>
                      <div className="text-xs font-mono text-gray-400">{r.user?.employeeCode}</div>
                    </td>
                    <td className="px-6 py-4 align-top text-xs font-medium text-gray-700 whitespace-nowrap">
                      {r.attendanceDate}
                    </td>
                    <td className="px-6 py-4 align-top">
                      <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 text-gray-800 text-xs leading-relaxed whitespace-pre-wrap font-sans">
                        {r.remark}
                      </div>
                    </td>
                    <td className="px-6 py-4 align-top text-xs text-gray-400 whitespace-nowrap">
                      {r.remarkUpdatedAt ? (
                        <div>
                          <p className="font-medium text-gray-600">
                            {new Date(r.remarkUpdatedAt).toLocaleTimeString("en-IN", {
                              timeZone: "Asia/Kolkata",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            })}
                          </p>
                          <p className="text-[11px]">
                            {new Date(r.remarkUpdatedAt).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                            })}
                          </p>
                        </div>
                      ) : (
                        "-"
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
    </div>
  );
}
