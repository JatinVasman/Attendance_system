"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Palmtree,
  Plus,
  Trash2,
  Calendar,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

interface Holiday {
  id: string;
  date: string;
  name: string;
  type: string;
  createdAt: string;
}

export default function AdminHolidaysPage() {
  const { success, error: toastError } = useToast();

  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addDate, setAddDate] = useState("");
  const [addName, setAddName] = useState("");
  const [addType, setAddType] = useState("PUBLIC");
  const [addLoading, setAddLoading] = useState(false);

  const fetchHolidays = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/holidays");
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const data = await res.json();
      if (data.success) {
        setHolidays(data.data.holidays || []);
      } else {
        toastError(data.error || "Failed to load holidays");
      }
    } catch {
      toastError("Error loading holidays list");
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addDate || !addName.trim()) {
      toastError("Date and holiday name are required");
      return;
    }

    try {
      setAddLoading(true);
      const res = await fetch("/api/admin/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: addDate,
          name: addName.trim(),
          type: addType,
        }),
      });
      const data = await res.json();
      if (data.success) {
        success("Holiday added successfully");
        setIsAddOpen(false);
        setAddDate("");
        setAddName("");
        setAddType("PUBLIC");
        fetchHolidays();
      } else {
        toastError(data.error || "Failed to add holiday");
      }
    } catch {
      toastError("Error creating holiday");
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeleteHoliday = async (h: Holiday) => {
    if (!window.confirm(`Are you sure you want to delete "${h.name}" on ${h.date}?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/holidays/${h.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        success("Holiday deleted successfully");
        fetchHolidays();
      } else {
        toastError(data.error || "Failed to delete holiday");
      }
    } catch {
      toastError("Error deleting holiday");
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Office Holidays</h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure public and optional holidays observed by the organization
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={fetchHolidays}
            variant="outline"
            size="md"
            icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
          >
            Refresh
          </Button>
          <Button
            onClick={() => setIsAddOpen(true)}
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4" />}
          >
            Add Holiday
          </Button>
        </div>
      </div>

      {/* Holiday List Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900 text-sm">Official Holidays ({holidays.length})</h2>
          <span className="text-xs text-gray-500">Attendance status automatically marked on holidays</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Holiday Name</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="text-sm">Loading holidays...</p>
                  </td>
                </tr>
              ) : holidays.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-400">
                    <Palmtree className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-600">No holidays scheduled</p>
                    <p className="text-xs text-gray-400 mt-0.5">Click &apos;Add Holiday&apos; to schedule one</p>
                  </td>
                </tr>
              ) : (
                holidays.map((h) => {
                  const dateObj = new Date(h.date + "T00:00:00");
                  const dayName = isNaN(dateObj.getTime())
                    ? ""
                    : dateObj.toLocaleDateString("en-IN", { weekday: "long" });

                  return (
                    <tr key={h.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <div className="font-semibold text-gray-900 font-mono text-xs">{h.date}</div>
                        <div className="text-[11px] text-gray-500">{dayName}</div>
                      </td>
                      <td className="px-6 py-3.5 font-medium text-gray-900">{h.name}</td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            h.type === "PUBLIC"
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          {h.type}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          onClick={() => handleDeleteHoliday(h)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete holiday"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Holiday Modal */}
      <Modal
        open={isAddOpen}
        onClose={() => {
          if (!addLoading) setIsAddOpen(false);
        }}
        title="Add Office Holiday"
        size="md"
      >
        <form onSubmit={handleAddHoliday} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Holiday Date</label>
            <input
              type="date"
              required
              value={addDate}
              onChange={(e) => setAddDate(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <Input
            label="Holiday Name / Occasion"
            required
            placeholder="e.g. Independence Day, Diwali, New Year's Day"
            value={addName}
            onChange={(e) => setAddName(e.target.value)}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Holiday Type</label>
            <select
              value={addType}
              onChange={(e) => setAddType(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="PUBLIC">PUBLIC (Office Closed)</option>
              <option value="OPTIONAL">OPTIONAL (Restricted Holiday)</option>
            </select>
          </div>

          <div className="pt-3 flex justify-end gap-3 border-t border-gray-100">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsAddOpen(false)}
              disabled={addLoading}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={addLoading}>
              Save Holiday
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
