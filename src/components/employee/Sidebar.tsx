"use client";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarCheck2,
  FileText,
  CalendarOff,
  BarChart3,
  UserCircle,
  X,
  Sparkles,
  Building2,
} from "lucide-react";

interface EmployeeUser {
  id?: string;
  name: string;
  employeeCode: string;
  role?: string;
}

interface SidebarProps {
  user: EmployeeUser | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const navLinks = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "My Attendance",
    href: "/attendance",
    icon: CalendarCheck2,
  },
  {
    name: "Daily Remarks",
    href: "/remarks",
    icon: FileText,
  },
  {
    name: "Leave Requests",
    href: "/leave",
    icon: CalendarOff,
  },
  {
    name: "My Reports",
    href: "/my-reports",
    icon: BarChart3,
  },
  {
    name: "My Profile",
    href: "/profile",
    icon: UserCircle,
  },
];

export function Sidebar({ user, mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();

  const navContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        {/* Brand Logo & Name */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <Link href="/dashboard" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-gray-900 tracking-tight text-sm">
                  AttendanceHub
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                  Portal
                </span>
              </div>
              <p className="text-[11px] text-gray-400">Employee Workspace</p>
            </div>
          </Link>

          {/* Close button for mobile */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Section */}
        <div className="px-4 py-5 space-y-1">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Navigation
          </p>
          <nav className="space-y-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={onCloseMobile}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? "bg-indigo-50/80 text-indigo-700 font-semibold shadow-xs border border-indigo-100/60"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive ? "text-indigo-600" : "text-gray-400"
                    }`}
                  />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom User Card */}
      <div className="p-4 border-t border-gray-100">
        <div className="p-3 bg-gray-50/80 border border-gray-100 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
              {user?.name ? user.name.slice(0, 1).toUpperCase() : "E"}
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-gray-900 truncate">
                {user?.name || "Employee"}
              </p>
              <p className="text-[10px] text-gray-400 font-mono truncate">
                {user?.employeeCode || "---"}
              </p>
            </div>
          </div>
          <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" title="Online" />
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-gray-200/80 z-20">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          {/* Drawer content */}
          <div className="fixed inset-y-0 left-0 w-72 bg-white shadow-2xl z-10 flex flex-col">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
