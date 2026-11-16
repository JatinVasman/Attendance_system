"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut, User, Menu, Calendar } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface EmployeeUser {
  id?: string;
  name: string;
  employeeCode: string;
  role?: string;
  mustChangePassword?: boolean;
}

interface HeaderProps {
  user: EmployeeUser | null;
  onOpenMobileMenu: () => void;
}

export function Header({ user, onOpenMobileMenu }: HeaderProps) {
  const router = useRouter();
  const { success, error } = useToast();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to logout");
      success("Logged out successfully");
      router.push("/login");
      router.refresh();
    } catch {
      error("Error signing out");
    } finally {
      setLoggingOut(false);
    }
  };

  const [todayFormatted, setTodayFormatted] = useState<string>("");

  useEffect(() => {
    setTodayFormatted(
      new Date().toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    );
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-200/80 px-4 sm:px-6 lg:px-8 py-3 transition-all">
      <div className="flex items-center justify-between gap-4">
        {/* Left Section: Mobile Menu Trigger + Today Date */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-gray-500 font-medium bg-gray-50 border border-gray-200/70 px-3 py-1.5 rounded-xl">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <span>IST: {todayFormatted}</span>
          </div>
        </div>

        {/* Right Section: User Profile Chip & Actions */}
        <div className="flex items-center gap-3">
          {user && (
            <Link
              href="/profile"
              className="group flex items-center gap-2.5 p-1 sm:pr-3 rounded-full hover:bg-gray-50 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white flex items-center justify-center font-semibold text-xs shadow-xs">
                {user.name ? user.name.slice(0, 2).toUpperCase() : "EM"}
              </div>
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors">
                  {user.name}
                </span>
                <span className="text-[10px] text-gray-400 font-mono tracking-wider">
                  {user.employeeCode}
                </span>
              </div>
            </Link>
          )}

          <div className="hidden sm:block h-5 w-[1px] bg-gray-200" />

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Log Out"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-gray-600 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
