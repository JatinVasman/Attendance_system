"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  BarChart2,
  Download,
  Calendar,
  Filter,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";

function getTodayIST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function getCurrentMonthIST(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

interface ReportRow {
  "Employee Code": string;
  "Employee Name": string;
  "Date": string;
  "Check In": string;
  "Check Out": string;
  "Duration": string;
  "Status": string;
  "Remark": string;
}

export default function AdminReportsPage() {
  const { success, error: toastError } = useToast();

  const [reportType, setReportType] = useState<"daily" | "monthly" | "employee">("daily");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [selectedUserId, setSelectedUserId] = useState<string>("");

  useEffect(() => {
    setSelectedDate(getTodayIST());
    setSelectedMonth(getCurrentMonthIST());
  }, []);

  const [employees, setEmployees] = useState<{ id: string; name: string; employeeCode: string }[]>([]);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [downloadingXlsx, setDownloadingXlsx] = useState(false);

  // Load employees
  useEffect(() => {
    async function loadEmployees() {
      try {
        const res = await fetch("/api/admin/employees?limit=200");
        if (res.status === 401) {
          window.location.href = "/admin/login";
          return;
        }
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

  const buildQueryParams = useCallback(
    (format: "json" | "csv" | "xlsx") => {
      const params = new URLSearchParams({
        type: reportType,
        format,
      });

      if (reportType === "daily" && selectedDate) {
        params.set("date", selectedDate);
      } else if (reportType === "monthly" && selectedMonth) {
        params.set("month", selectedMonth);
      } else if (reportType === "employee") {
        if (selectedMonth) params.set("month", selectedMonth);
        if (selectedUserId) params.set("userId", selectedUserId);
      }

      if (selectedUserId && reportType !== "employee") {
        params.set("userId", selectedUserId);
      }

      return params.toString();
    },
    [reportType, selectedDate, selectedMonth, selectedUserId]
  );

  const fetchPreview = useCallback(async () => {
    try {
      setLoading(true);
      const query = buildQueryParams("json");
      const res = await fetch(`/api/admin/reports?${query}`);
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const data = await res.json();
      if (data.success) {
        setRows(data.data.rows || []);
        setTotal(data.data.total || 0);
      } else {
        toastError(data.error || "Failed to load report preview");
      }
    } catch {
      toastError("Error fetching report data");
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams, toastError]);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  const handleDownload = (format: "csv" | "xlsx") => {
    const query = buildQueryParams(format);
    const url = `/api/admin/reports?${query}`;
    if (format === "csv") setDownloadingCsv(true);
    else setDownloadingXlsx(true);

    // Trigger download via hidden anchor
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `report-${reportType}.${format}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      setDownloadingCsv(false);
      setDownloadingXlsx(false);
      success(`${format.toUpperCase()} export initiated!`);
    }, 1000);
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Reports & Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">
            Generate and export custom attendance and payroll reports
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => handleDownload("csv")}
            variant="outline"
            size="md"
            loading={downloadingCsv}
            icon={<FileText className="w-4 h-4 text-emerald-600" />}
          >
            Export CSV
          </Button>
          <Button
            onClick={() => handleDownload("xlsx")}
            variant="outline"
            size="md"
            loading={downloadingXlsx}
            icon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          >
            Export Excel (.xlsx)
          </Button>
        </div>
      </div>

      {/* Report Controls Card */}
      <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
        {/* Report Type Radio Buttons */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
            Report Type
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: "daily", title: "Daily Report", desc: "All employees for a single day" },
              { id: "monthly", title: "Monthly Report", desc: "Aggregated office records for a month" },
              { id: "employee", title: "Employee Report", desc: "Detailed records for a specific employee" },
            ].map((t) => (
              <label
                key={t.id}
                className={`flex flex-col p-3.5 rounded-xl border cursor-pointer transition-all ${
                  reportType === t.id
                    ? "border-indigo-600 bg-indigo-50/40 text-indigo-900 shadow-xs ring-1 ring-indigo-600"
                    : "border-gray-200 hover:border-gray-300 bg-white text-gray-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="reportType"
                    checked={reportType === t.id}
                    onChange={() => setReportType(t.id as "daily" | "monthly" | "employee")}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="font-semibold text-sm">{t.title}</span>
                </div>
                <span className="text-xs text-gray-500 mt-1 pl-5">{t.desc}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Dynamic Filters depending on type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
          {reportType === "daily" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Target Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {(reportType === "monthly" || reportType === "employee") && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                Select Month
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Employee {reportType === "employee" ? "(Required)" : "(Optional filter)"}
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="">
                {reportType === "employee" ? "Select an employee..." : "All Employees"}
              </option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <Button
              onClick={fetchPreview}
              variant="secondary"
              size="md"
              className="w-full"
              icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
            >
              Update Preview
            </Button>
          </div>
        </div>
      </div>

      {/* Report Preview Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-gray-900 text-sm">
              Report Preview ({total} {total === 1 ? "record" : "records"})
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Showing compiled attendance data ready for export</p>
          </div>
          <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2.5 py-1 rounded-md">
            Format: {reportType.toUpperCase()}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Code</th>
                <th className="px-6 py-3.5">Employee Name</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Check In</th>
                <th className="px-6 py-3.5">Check Out</th>
                <th className="px-6 py-3.5">Duration</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="text-sm">Compiling report data...</p>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    <BarChart2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-600">No records found for this criteria</p>
                    <p className="text-xs text-gray-400 mt-0.5">Try adjusting the date range or employee selection</p>
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-mono text-xs font-bold text-gray-700">
                      {row["Employee Code"]}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-gray-900">{row["Employee Name"]}</td>
                    <td className="px-6 py-3.5 text-xs text-gray-600 whitespace-nowrap">{row["Date"]}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-gray-600 whitespace-nowrap">
                      {row["Check In"]}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-gray-600 whitespace-nowrap">
                      {row["Check Out"]}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-700 font-medium whitespace-nowrap">
                      {row["Duration"]}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge status={row["Status"]} />
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-500 max-w-xs truncate" title={row["Remark"]}>
                      {row["Remark"] || "-"}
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
