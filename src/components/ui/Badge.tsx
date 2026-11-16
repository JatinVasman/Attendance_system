import React from "react";

export type BadgeVariant =
  | "default"
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "purple"
  | "gray";

interface BadgeProps {
  children?: React.ReactNode;
  variant?: BadgeVariant;
  status?: string;
  className?: string;
}

const statusVariantMap: Record<string, { bg: string; text: string; label?: string }> = {
  PRESENT: { bg: "bg-green-50 border-green-200", text: "text-green-700", label: "Present" },
  ABSENT: { bg: "bg-red-50 border-red-200", text: "text-red-700", label: "Absent" },
  HALF_DAY: { bg: "bg-amber-50 border-amber-200", text: "text-amber-700", label: "Half Day" },
  LEAVE: { bg: "bg-blue-50 border-blue-200", text: "text-blue-700", label: "Leave" },
  HOLIDAY: { bg: "bg-purple-50 border-purple-200", text: "text-purple-700", label: "Holiday" },
  WEEKLY_OFF: { bg: "bg-gray-100 border-gray-200", text: "text-gray-600", label: "Weekly Off" },
  PENDING_REVIEW: { bg: "bg-orange-50 border-orange-200", text: "text-orange-700", label: "Pending Review" },
  PENDING: { bg: "bg-orange-50 border-orange-200", text: "text-orange-700", label: "Pending" },
  APPROVED: { bg: "bg-emerald-50 border-emerald-200", text: "text-emerald-700", label: "Approved" },
  REJECTED: { bg: "bg-rose-50 border-rose-200", text: "text-rose-700", label: "Rejected" },
  CANCELLED: { bg: "bg-gray-100 border-gray-200", text: "text-gray-600", label: "Cancelled" },
  ACTIVE: { bg: "bg-green-50 border-green-200", text: "text-green-700", label: "Active" },
  INACTIVE: { bg: "bg-gray-100 border-gray-200", text: "text-gray-500", label: "Inactive" },
  ADMIN: { bg: "bg-indigo-50 border-indigo-200", text: "text-indigo-700", label: "Admin" },
  EMPLOYEE: { bg: "bg-slate-100 border-slate-200", text: "text-slate-700", label: "Employee" },
};

const variantClasses: Record<BadgeVariant, { bg: string; text: string }> = {
  default: { bg: "bg-gray-100 border-gray-200", text: "text-gray-700" },
  success: { bg: "bg-green-50 border-green-200", text: "text-green-700" },
  danger: { bg: "bg-red-50 border-red-200", text: "text-red-700" },
  warning: { bg: "bg-amber-50 border-amber-200", text: "text-amber-700" },
  info: { bg: "bg-blue-50 border-blue-200", text: "text-blue-700" },
  purple: { bg: "bg-purple-50 border-purple-200", text: "text-purple-700" },
  gray: { bg: "bg-gray-100 border-gray-200", text: "text-gray-600" },
};

export function Badge({ children, variant = "default", status, className = "" }: BadgeProps) {
  let styling = variantClasses[variant];
  let text = children;

  if (status && statusVariantMap[status.toUpperCase()]) {
    const config = statusVariantMap[status.toUpperCase()];
    styling = { bg: config.bg, text: config.text };
    if (!children) {
      text = config.label || status.replace("_", " ");
    }
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styling.bg} ${styling.text} ${className}`}
    >
      {text || status}
    </span>
  );
}
