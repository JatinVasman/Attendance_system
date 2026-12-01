"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Clock,
  Calendar,
  Filter,
  Plus,
  Edit2,
  RefreshCw,
  Search,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";

function getTodayIST(): string {
  const d = new Date();
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // Returns YYYY-MM-DD
}

function fmtTime(iso: string | null | undefined): string {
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

// Convert ISO to time string HH:MM for time inputs
function isoToTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const hours = d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hour12: false,
    });
    const minutes = d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      minute: "2-digit",
    });
    return `${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}`;
  } catch {
    return "";
  }
}

// Combine date and time string in IST
function timeToIsoString(dateStr: string, timeStr: string): string | null {
  if (!timeStr) return null;
  // Format as ISO string assuming IST (+05:30)
  return `${dateStr}T${timeStr}:00+05:30`;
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

interface SimpleUser {
  id: string;
  name: string;
  employeeCode: string;
}

export default function AdminAttendancePage() {
  const { success, error: toastError } = useToast();

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<SimpleUser[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterDate, setFilterDate] = useState<string>("");
  const [filterUser, setFilterUser] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");

  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [editStatus, setEditStatus] = useState("PRESENT");
  const [editRemark, setEditRemark] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  // Add Manual Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addUserId, setAddUserId] = useState("");
  const [addDate, setAddDate] = useState("");
  const [addCheckIn, setAddCheckIn] = useState("09:00");
  const [addCheckOut, setAddCheckOut] = useState("18:00");
  const [addStatus, setAddStatus] = useState("PRESENT");
  const [addRemark, setAddRemark] = useState("");
  const [addReason, setAddReason] = useState("");
  const [addLoading, setAddLoading] = useState(false);

  useEffect(() => {
    const today = getTodayIST();
    setFilterDate(today);
    setAddDate(today);
  }, []);

  // Load employee list for dropdowns
  const loadEmployees = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/employees?limit=100");
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const json = await res.json();
      if (json.success && Array.isArray(json.data?.employees)) {
        setEmployees(json.data.employees);
      }
    } catch {
      // fail silently for dropdown
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const fetchAttendance = useCallback(
    async (page = currentPage) => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          page: String(page),
          limit: "15",
        });
        if (filterDate) params.set("date", filterDate);
        if (filterUser) params.set("userId", filterUser);
        if (filterStatus) params.set("status", filterStatus);

        const res = await fetch(`/api/admin/attendance?${params.toString()}`);
        if (res.status === 401) {
          window.location.href = "/admin/login";
          return;
        }
        const data = await res.json();
        if (data.success) {
          const list = data.data.records || data.data.attendances || [];
          setRecords(list);
          setTotal(data.data.total || 0);
          setTotalPages(data.data.totalPages || Math.ceil((data.data.total || 0) / 15) || 1);
        } else {
          toastError(data.error || "Failed to load attendance records");
        }
      } catch {
        toastError("Error fetching attendance");
      } finally {
        setLoading(false);
      }
    },
    [currentPage, filterDate, filterUser, filterStatus, toastError]
  );

  useEffect(() => {
    fetchAttendance(currentPage);
  }, [currentPage, filterDate, filterUser, filterStatus, fetchAttendance]);

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchAttendance(1);
  };

  const handleResetFilters = () => {
    setFilterDate("");
    setFilterUser("");
    setFilterStatus("");
    setCurrentPage(1);
  };

  // Open Edit Modal
  const openEditModal = (rec: AttendanceRecord) => {
    setEditingRecord(rec);
    setEditCheckIn(isoToTimeInput(rec.checkIn));
    setEditCheckOut(isoToTimeInput(rec.checkOut));
    setEditStatus(rec.status);
    setEditRemark(rec.remark || "");
    setEditReason("");
    setIsEditOpen(true);
  };

  // Submit Edit Attendance
  const handleUpdateAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    if (!editReason.trim()) {
      toastError("A reason is mandatory for modifying attendance records");
      return;
    }

    try {
      setEditLoading(true);
      const checkInIso = editCheckIn
        ? timeToIsoString(editingRecord.attendanceDate, editCheckIn)
        : null;
      const checkOutIso = editCheckOut
        ? timeToIsoString(editingRecord.attendanceDate, editCheckOut)
        : null;

      const res = await fetch(`/api/admin/attendance/${editingRecord.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkIn: checkInIso,
          checkOut: checkOutIso,
          status: editStatus,
          remark: editRemark.trim() || null,
          reason: editReason.trim(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        success("Attendance record updated successfully");
        setIsEditOpen(false);
        fetchAttendance(currentPage);
      } else {
        toastError(data.error || "Failed to update attendance");
      }
    } catch {
      toastError("Error updating attendance record");
    } finally {
      setEditLoading(false);
    }
  };

  // Submit Add Manual Attendance
  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addUserId) {
      toastError("Please select an employee");
      return;
    }
    if (!addDate) {
      toastError("Date is required");
      return;
    }
    if (!addReason.trim()) {
      toastError("Reason is mandatory for manual entry");
      return;
    }

    try {
      setAddLoading(true);
      const checkInIso = addCheckIn ? timeToIsoString(addDate, addCheckIn) : null;
      const checkOutIso = addCheckOut ? timeToIsoString(addDate, addCheckOut) : null;

      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: addUserId,
          attendanceDate: addDate,
          checkIn: checkInIso,
          checkOut: checkOutIso,
          status: addStatus,
          remark: addRemark.trim() || null,
          reason: addReason.trim(),
        }),
      });

      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      const data = await res.json();
      if (data.success) {
        success("Attendance record saved successfully");
        setIsAddOpen(false);
        setAddUserId("");
        setAddReason("");
        setAddRemark("");
        fetchAttendance(currentPage);
      } else {
        toastError(data.error || "Failed to create attendance record");
      }
    } catch {
      toastError("Error saving manual attendance");
    } finally {
      setAddLoading(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Attendance Records</h1>
          <p className="text-sm text-gray-500 mt-1">Review, filter, and manually adjust employee attendance</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => fetchAttendance(currentPage)}
            variant="outline"
            size="md"
            icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
          >
            Refresh
          </Button>
          <Button
            onClick={() => {
              loadEmployees();
              setIsAddOpen(true);
            }}
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4" />}
          >
            Manual Attendance
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <form onSubmit={handleApplyFilter} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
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
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
            >
              <option value="">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Status
            </label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="LEAVE">Leave</option>
              <option value="HOLIDAY">Holiday</option>
              <option value="WEEKLY_OFF">Weekly Off</option>
              <option value="PENDING_REVIEW">Pending Review</option>
            </select>
          </div>

          <div className="flex gap-2">
            <Button type="submit" variant="secondary" size="md" className="flex-1">
              Filter
            </Button>
            {(filterDate || filterUser || filterStatus) && (
              <Button type="button" variant="ghost" size="md" onClick={handleResetFilters}>
                Clear
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* Records Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Check In</th>
                <th className="px-6 py-3.5">Check Out</th>
                <th className="px-6 py-3.5">Duration</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Remark</th>
                <th className="px-6 py-3.5 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="text-sm">Loading attendance records...</p>
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-600">No attendance records found</p>
                    <p className="text-xs text-gray-400 mt-0.5">Try altering the date or filters above</p>
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-gray-900">{rec.user?.name}</div>
                      <div className="text-xs font-mono text-gray-400">{rec.user?.employeeCode}</div>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-600 font-medium whitespace-nowrap">
                      {rec.attendanceDate}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-gray-600 whitespace-nowrap">
                      {fmtTime(rec.checkIn)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-gray-600 whitespace-nowrap">
                      {fmtTime(rec.checkOut)}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-600 whitespace-nowrap">
                      {rec.duration ? (
                        <span className="font-medium text-gray-800">
                          {rec.duration.hours}h {rec.duration.minutes}m
                        </span>
                      ) : rec.checkIn && !rec.checkOut ? (
                        <span className="text-xs text-indigo-600 font-medium">Working</span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge status={rec.status} />
                    </td>
                    <td className="px-6 py-3.5">
                      {rec.remark ? (
                        <span className="text-xs text-gray-600 max-w-xs truncate block" title={rec.remark}>
                          {rec.remark}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 italic">None</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        onClick={() => openEditModal(rec)}
                        className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                        title="Edit record"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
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

      {/* Edit Record Modal */}
      <Modal
        open={isEditOpen}
        onClose={() => {
          if (!editLoading) setIsEditOpen(false);
        }}
        title={`Edit Attendance - ${editingRecord?.user?.name} (${editingRecord?.attendanceDate})`}
        size="md"
      >
        <form onSubmit={handleUpdateAttendance} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check-in Time</label>
              <input
                type="time"
                value={editCheckIn}
                onChange={(e) => setEditCheckIn(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check-out Time</label>
              <input
                type="time"
                value={editCheckOut}
                onChange={(e) => setEditCheckOut(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="LEAVE">Leave</option>
              <option value="HOLIDAY">Holiday</option>
              <option value="WEEKLY_OFF">Weekly Off</option>
              <option value="PENDING_REVIEW">Pending Review</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Work Remark</label>
            <textarea
              rows={2}
              value={editRemark}
              onChange={(e) => setEditRemark(e.target.value)}
              placeholder="Employee's remark..."
              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Audit Reason <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Employee forgot to punch out; verified by manager"
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <p className="text-xs text-gray-400 mt-1">This reason will be recorded permanently in the audit log.</p>
          </div>

          <div className="pt-3 flex justify-end gap-3 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={() => setIsEditOpen(false)} disabled={editLoading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={editLoading}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Manual Attendance Modal */}
      <Modal
        open={isAddOpen}
        onClose={() => {
          if (!addLoading) setIsAddOpen(false);
        }}
        title="Record Manual Attendance"
        size="md"
      >
        <form onSubmit={handleAddManual} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700">
                Employee <span className="text-red-500">*</span>
              </label>
              {employees.length === 0 && (
                <button
                  type="button"
                  onClick={loadEmployees}
                  className="text-xs text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Refresh list
                </button>
              )}
            </div>
            <select
              required
              value={addUserId}
              onChange={(e) => setAddUserId(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="">
                {employees.length === 0 ? "Loading employees... (click refresh)" : "Select an employee..."}
              </option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={addDate}
                onChange={(e) => setAddDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check In</label>
              <input
                type="time"
                value={addCheckIn}
                onChange={(e) => setAddCheckIn(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check Out</label>
              <input
                type="time"
                value={addCheckOut}
                onChange={(e) => setAddCheckOut(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={addStatus}
              onChange={(e) => setAddStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="LEAVE">Leave</option>
              <option value="HOLIDAY">Holiday</option>
              <option value="WEEKLY_OFF">Weekly Off</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Remark</label>
            <textarea
              rows={2}
              value={addRemark}
              onChange={(e) => setAddRemark(e.target.value)}
              placeholder="Optional remark or task summary"
              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Reason for Manual Entry <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Fingerprint scanner failure; attendance approved by HR"
              value={addReason}
              onChange={(e) => setAddReason(e.target.value)}
              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="pt-3 flex justify-end gap-3 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={() => setIsAddOpen(false)} disabled={addLoading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={addLoading}>
              Save Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
