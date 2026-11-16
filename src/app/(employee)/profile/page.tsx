"use client";
import React, { useEffect, useState, useCallback } from "react";
import {
  User,
  KeyRound,
  ShieldCheck,
  Building2,
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Clock,
  Info,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface UserProfile {
  id: string;
  employeeCode: string;
  name: string;
  role: string;
  mustChangePassword: boolean;
  isActive: boolean;
}

export default function ProfilePage() {
  const { success, error } = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (data.success && data.data?.user) {
        setProfile(data.data.user);
      }
    } catch {
      // Handled
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!currentPassword) {
      setFormError("Current password is required");
      return;
    }
    if (newPassword.length < 8) {
      setFormError("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError("New password and confirm password do not match");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/employee/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update password");
      }

      success("Password updated successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      fetchProfile();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error updating password";
      setFormError(msg);
      error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const hasMinLength = newPassword.length >= 8;
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
          My Profile & Security
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Manage your account credentials, security settings, and view employment details.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Profile Card & System Policy */}
        <div className="space-y-6">
          {/* User Info Card */}
          <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm">
            <div className="flex items-center gap-4 pb-5 border-b border-gray-100">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-md shadow-indigo-100">
                {profile?.name ? profile.name.slice(0, 2).toUpperCase() : "EM"}
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">{profile?.name || "Loading..."}</h3>
                <span className="inline-block mt-0.5 text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {profile?.employeeCode || "---"}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between py-1">
                <span className="text-gray-500">System Role</span>
                <span className="font-semibold text-gray-800">{profile?.role || "EMPLOYEE"}</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-gray-500">Account Status</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {profile?.isActive ? "Active" : "Suspended"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-gray-500">Password Status</span>
                <span
                  className={`font-semibold ${
                    profile?.mustChangePassword ? "text-amber-600" : "text-emerald-600"
                  }`}
                >
                  {profile?.mustChangePassword ? "Temporary (Update Required)" : "Secured"}
                </span>
              </div>
            </div>
          </div>

          {/* System Workplace Policies */}
          <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <Info className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-700">
                Attendance Policy
              </h3>
            </div>
            <div className="space-y-3 text-xs text-gray-600 leading-relaxed">
              <div className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>Standard Working Hours:</strong> 8 hours per shift excluding designated breaks.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>Daily Remark Cutoff:</strong> All remarks must be submitted by 9:00 PM IST on the active shift date.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>Leave Applications:</strong> Must be submitted at least 24 hours in advance whenever possible.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Change Password Card */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200/80 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 pb-5 border-b border-gray-100">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900">Change Password</h2>
              <p className="text-xs text-gray-500">
                Update your account password to keep your profile secure
              </p>
            </div>
          </div>

          {formError && (
            <div className="mt-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="mt-6 space-y-4 max-w-lg">
            {/* Current Password */}
            <div>
              <label
                htmlFor="currentPassword"
                className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5"
              >
                Current Password
              </label>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="currentPassword"
                  type={showCurrent ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full pl-10 pr-10 py-2.5 text-xs bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label
                htmlFor="newPassword"
                className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5"
              >
                New Password
              </label>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  id="newPassword"
                  type={showNew ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full pl-10 pr-10 py-2.5 text-xs bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  id="confirmPassword"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-type new password"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
                />
              </div>
            </div>

            {/* Requirements Checklist */}
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${
                    hasMinLength ? "text-emerald-600" : "text-gray-300"
                  }`}
                />
                <span className={hasMinLength ? "text-gray-800 font-medium" : "text-gray-400"}>
                  Minimum 8 characters in length
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${
                    passwordsMatch ? "text-emerald-600" : "text-gray-300"
                  }`}
                />
                <span className={passwordsMatch ? "text-gray-800 font-medium" : "text-gray-400"}>
                  Passwords match
                </span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting || !hasMinLength || !passwordsMatch}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Updating Password..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
