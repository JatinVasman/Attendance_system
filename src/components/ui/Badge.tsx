import React from "react";

export type Tone = "ok" | "warn" | "bad" | "info" | "holiday" | "brand" | "neutral";

export const TONE_CLASS: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
  holiday: "bg-holiday-soft text-holiday",
  brand: "bg-brand-soft text-brand",
  neutral: "bg-sunken text-muted",
};

const STATUS: Record<string, { label: string; tone: Tone }> = {
  PRESENT: { label: "Present", tone: "ok" },
  HALF_DAY: { label: "Half day", tone: "warn" },
  ABSENT: { label: "Absent", tone: "bad" },
  LEAVE: { label: "On leave", tone: "info" },
  HOLIDAY: { label: "Holiday", tone: "holiday" },
  WEEKLY_OFF: { label: "Weekly off", tone: "neutral" },
  PENDING_REVIEW: { label: "Needs review", tone: "warn" },
  NOT_MARKED: { label: "Not in yet", tone: "neutral" },
  UPCOMING: { label: "Upcoming", tone: "neutral" },
  NOT_JOINED: { label: "Not joined", tone: "neutral" },
  PENDING: { label: "Pending", tone: "warn" },
  APPROVED: { label: "Approved", tone: "ok" },
  REJECTED: { label: "Rejected", tone: "bad" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export const statusInfo = (status: string) => STATUS[status] ?? { label: status, tone: "neutral" as Tone };

export const LEAVE_TYPE_LABEL: Record<string, string> = {
  CASUAL: "Casual",
  SICK: "Sick",
  UNPAID: "Unpaid",
  HALF_DAY: "Half day",
  OTHER: "Other",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASS[tone]}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const { label, tone } = statusInfo(status);
  return <Badge tone={tone}>{label}</Badge>;
}
