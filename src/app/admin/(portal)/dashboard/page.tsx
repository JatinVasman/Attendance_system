"use client";
import { useState } from "react";
import Link from "next/link";
import { BarChart } from "@/components/BarChart";
import { LEAVE_TYPE_LABEL, StatusBadge } from "@/components/ui/Badge";
import { Card, EmptyState, ErrorState, Notice, PageHeader, RefreshButton, Skeleton, Stat, StatStrip } from "@/components/ui/Layout";
import { Segmented } from "@/components/ui/Segmented";
import { Person, Table, Td } from "@/components/ui/Table";
import { useApi } from "@/hooks/useApi";
import type { Day } from "@/lib/policy";
import { formatDay, formatLate, formatMinutes, formatTime } from "@/lib/time";

interface PersonRef {
  id: string;
  name: string;
  employeeCode: string;
}

interface Dashboard {
  date: string;
  overview: {
    totalEmployees: number;
    checkedIn: number;
    currentlyWorking: number;
    late: number;
    onLeave: number;
    notIn: number;
    pendingLeaves: number;
    missingCheckOuts: number;
  };
  roster: { user: PersonRef; day: Day }[];
  trend: { date: string; attended: number; closed: boolean }[];
  pendingLeaves: {
    id: string;
    startDate: string;
    endDate: string;
    leaveType: string;
    user: { name: string };
  }[];
  missingCheckOuts: { user: PersonRef; date: string }[];
}

type Filter = "all" | "working" | "not_in" | "late";
const short = (date: string) => formatDay(date, { day: "numeric", month: "short" });
const linkClass = "font-medium text-brand underline-offset-4 hover:underline";

export default function AdminDashboardPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const { data, error, loading, reload } = useApi<Dashboard>("/api/admin/dashboard");

  if (!data) {
    if (error) return <Card flush><ErrorState message={error} onRetry={reload} /></Card>;
    return (
      <div className="space-y-6">
        <Skeleton className="h-14" />
        <Skeleton className="h-24" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const { overview: o } = data;
  const roster = data.roster.filter(({ day }) => {
    if (filter === "working") return day.checkIn && !day.checkOut;
    if (filter === "late") return day.lateBy > 0;
    if (filter === "not_in") return !day.checkIn && ["NOT_MARKED", "ABSENT", "PENDING_REVIEW"].includes(day.status);
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today"
        description={formatDay(data.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      >
        <RefreshButton onClick={reload} loading={loading} />
      </PageHeader>

      {o.missingCheckOuts > 0 && (
        <Notice
          tone="bad"
          action={
            <Link href="/admin/attendance?issue=missing_checkout" className="font-medium underline underline-offset-4">
              Review
            </Link>
          }
        >
          {o.missingCheckOuts} {o.missingCheckOuts === 1 ? "shift has" : "shifts have"} no check-out in the last two weeks.
        </Notice>
      )}

      <StatStrip>
        <Stat label="Checked in" value={`${o.checkedIn} of ${o.totalEmployees}`} note={`${o.currentlyWorking} working now`} />
        <Stat label="Not in" value={o.notIn} note="expected today" />
        <Stat label="Late" value={o.late} tone={o.late ? "text-warn" : undefined} note="past the grace period" />
        <Stat label="On leave" value={o.onLeave} note={`${o.pendingLeaves} requests pending`} />
      </StatStrip>

      <Card
        title="Who's in"
        flush
        action={
          <Segmented
            label="Filter people"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Everyone" },
              { value: "working", label: "Working" },
              { value: "not_in", label: "Not in" },
              { value: "late", label: "Late" },
            ]}
          />
        }
      >
        {roster.length === 0 ? (
          <EmptyState title={data.roster.length === 0 ? "No active employees yet" : "Nobody matches this filter"}>
            {data.roster.length === 0 && (
              <Link href="/admin/employees" className={linkClass}>Add your first employee</Link>
            )}
          </EmptyState>
        ) : (
          <Table head={["Employee", "Status", "Check-in", "Check-out", "Worked", "Remark"]}>
            {roster.map(({ user, day }) => (
              <tr key={user.id}>
                <Td><Person name={user.name} code={user.employeeCode} /></Td>
                <Td><StatusBadge status={day.status} /></Td>
                <Td className="tabular-nums whitespace-nowrap">
                  {formatTime(day.checkIn)}
                  {day.lateBy > 0 && <span className="block text-xs text-warn">{formatLate(day.lateBy)} late</span>}
                </Td>
                <Td className="tabular-nums whitespace-nowrap">
                  {day.checkIn && !day.checkOut ? <span className="text-ok">Working</span> : formatTime(day.checkOut)}
                </Td>
                <Td className="tabular-nums whitespace-nowrap">{day.minutes ? formatMinutes(day.minutes) : "—"}</Td>
                <Td className="max-w-64 truncate text-muted" title={day.remark ?? undefined}>{day.remark ?? "—"}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Card title="Attendance, last 14 days" description="People who came in each day. Shaded days were closed.">
          <BarChart
            label="People who attended on each of the last 14 days"
            max={Math.max(o.totalEmployees, ...data.trend.map((t) => t.attended))}
            bars={data.trend.map((t, i) => ({
              key: t.date,
              tick: i % 3 === 1 ? short(t.date) : "",
              value: t.attended,
              detail: `${formatDay(t.date, { weekday: "short", day: "numeric", month: "short" })}: ${t.attended} in${t.closed ? " (closed)" : ""}`,
              inactive: t.closed,
            }))}
          />
        </Card>

        <Card
          title="Leave to review"
          flush
          action={<Link href="/admin/leaves" className={linkClass}>All requests</Link>}
        >
          {data.pendingLeaves.length === 0 ? (
            <EmptyState title="Nothing waiting for you" />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {data.pendingLeaves.map((leave) => (
                <li key={leave.id} className="px-5 py-3">
                  <p className="font-medium">{leave.user.name}</p>
                  <p className="text-muted">
                    {LEAVE_TYPE_LABEL[leave.leaveType]} · {short(leave.startDate)}
                    {leave.endDate !== leave.startDate && ` – ${short(leave.endDate)}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
