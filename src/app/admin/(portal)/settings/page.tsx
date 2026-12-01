"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Settings,
  Save,
  Clock,
  Building,
  Calendar,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

interface SettingsState {
  office_name: string;
  office_start_time: string;
  office_end_time: string;
  weekly_off_day: string;
  late_threshold_minutes: string;
  remark_deadline_hour: string;
  half_day_hours: string;
  full_day_hours: string;
}

const defaultSettings: SettingsState = {
  office_name: "Head Office",
  office_start_time: "09:30",
  office_end_time: "18:30",
  weekly_off_day: "0", // 0 = Sunday
  late_threshold_minutes: "15",
  remark_deadline_hour: "21",
  half_day_hours: "4",
  full_day_hours: "8",
};

export default function AdminSettingsPage() {
  const { success, error: toastError } = useToast();

  const [form, setForm] = useState<SettingsState>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/settings");
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const data = await res.json();
      if (data.success && data.data?.settings) {
        setForm((prev) => ({
          ...prev,
          ...data.data.settings,
        }));
      } else {
        toastError(data.error || "Failed to load office settings");
      }
    } catch {
      toastError("Error connecting to settings service");
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: form }),
      });
      const data = await res.json();
      if (data.success) {
        success("Settings updated successfully!");
      } else {
        toastError(data.error || "Failed to update settings");
      }
    } catch {
      toastError("Error saving settings");
    } finally {
      setSaving(false);
    }
  };

  const updateField = (key: keyof SettingsState, val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  if (loading) {
    return (
      <div className="p-6 sm:p-8 space-y-6 max-w-4xl mx-auto">
        <div className="h-8 bg-gray-200 rounded-md w-48 animate-pulse" />
        <div className="space-y-4">
          <div className="h-48 bg-gray-200 rounded-xl animate-pulse" />
          <div className="h-48 bg-gray-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Office Settings</h1>
          <p className="text-sm text-gray-500 mt-1">
            Configure standard working hours, late arrival thresholds, and system defaults
          </p>
        </div>
        <Button
          onClick={fetchSettings}
          variant="outline"
          size="md"
          icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
        >
          Refresh
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* General Office Info */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
            <Building className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-gray-900 text-base">Organization & Workspace</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Office / Company Name
              </label>
              <input
                type="text"
                required
                value={form.office_name}
                onChange={(e) => updateField("office_name", e.target.value)}
                placeholder="e.g. Acme Headquarters"
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Weekly Off Day
              </label>
              <select
                value={form.weekly_off_day}
                onChange={(e) => updateField("weekly_off_day", e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="0">Sunday</option>
                <option value="6">Saturday</option>
                <option value="5">Friday</option>
                <option value="1">Monday</option>
              </select>
              <p className="text-xs text-gray-400 mt-1">Employees not scheduled on this day will show Weekly Off.</p>
            </div>
          </div>
        </div>

        {/* Working Hours & Shift Timing */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
            <Clock className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-gray-900 text-base">Office Shifts & Attendance Rules</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Standard Check-In Time
              </label>
              <input
                type="time"
                required
                value={form.office_start_time}
                onChange={(e) => updateField("office_start_time", e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">Official start of office work hours.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Standard Check-Out Time
              </label>
              <input
                type="time"
                required
                value={form.office_end_time}
                onChange={(e) => updateField("office_end_time", e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">Official end of office work hours.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Grace Period for Late Arrival (Minutes)
              </label>
              <input
                type="number"
                min="0"
                max="120"
                required
                value={form.late_threshold_minutes}
                onChange={(e) => updateField("late_threshold_minutes", e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">Arrivals beyond this will be flagged as late.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Daily Remark Cutoff Hour (24-hour clock)
              </label>
              <input
                type="number"
                min="12"
                max="23"
                required
                value={form.remark_deadline_hour}
                onChange={(e) => updateField("remark_deadline_hour", e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">
                E.g. 21 = 9:00 PM. Cutoff time to submit daily task summary.
              </p>
            </div>
          </div>
        </div>

        {/* Calculation Thresholds */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-gray-900 text-base">Duration Thresholds</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Half-Day Minimum Hours
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="8"
                required
                value={form.half_day_hours}
                onChange={(e) => updateField("half_day_hours", e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">Minimum hours to count as Half Day attendance.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Full-Day Minimum Hours
              </label>
              <input
                type="number"
                step="0.5"
                min="4"
                max="12"
                required
                value={form.full_day_hours}
                onChange={(e) => updateField("full_day_hours", e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">Minimum hours required for Full Day Present status.</p>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={saving}
            icon={<Save className="w-4 h-4" />}
          >
            Save All Settings
          </Button>
        </div>
      </form>
    </div>
  );
}
