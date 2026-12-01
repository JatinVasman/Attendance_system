"use client";
import Link from "next/link";
import { useShell } from "@/components/AppShell";
import { ClockCard, type Shift } from "@/components/attendance/ClockCard";
import { RemarkForm } from "@/components/attendance/RemarkForm";
import { Badge, LEAVE_TYPE_LABEL, StatusBadge } from "@/components/ui/Badge";
import { Card, EmptyState, ErrorState, Notice, PageHeader, RefreshButton, Skeleton, Stat, StatStrip } from "@/components/ui/Layout";
import { useApi } from "@/hooks/useApi";
import type { Summary } from "@/lib/policy";
import { formatDay, formatMinutes } from "@/lib/time";

interface Leave {
  id: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  status: string;
}

interface Dashboard {
  date: string;
  shift: Shift | null;
  remarkRecord: { remark: string | null; remarkUpdatedAt: string | null } | null;
  todayStatus: string;
  missingCheckOuts: string[];
  summary: Summary;
  pendingLeaves: Leave[];
  upcomingLeaves: Leave[];
  holidays: { id: string; date: string; name: string; type: string }[];
  policy: {
    officeStartTime: string;
    officeEndTime: string;
    fullDayHours: number;
    remarkDeadlineHour: number;
    remarkClosed: boolean;
  };
}

const shortDay = (date: string) => formatDay(date, { day: "numeric", month: "short" });

export default function EmployeeDashboardPage() {
  const { user } = useShell();
  const { data, error, loading, reload } = useApi<Dashboard>("/api/employee/dashboard");

  if (!data) {
    if (error) return <Card flush><ErrorState message={error} onRetry={reload} /></Card>;
    return (
      <div className="space-y-6">
        <Skeleton className="h-14" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  const { policy, summary } = data;
  const leaves = [...data.pendingLeaves, ...data.upcomingLeaves].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const offToday = ["LEAVE", "HOLIDAY", "WEEKLY_OFF"].includes(data.todayStatus) && !data.shift?.checkIn;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${user.name.split(" ")[0]}`}
        description={formatDay(data.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      >
        <RefreshButton onClick={reload} loading={loading} />
      </PageHeader>

      {data.missingCheckOuts.length > 0 && (
        <Notice tone="bad">
          No check-out recorded on {data.missingCheckOuts.map(shortDay).join(", ")}. Ask an administrator to correct it.
        </Notice>
      )}
      {offToday && (
        <Notice tone="info">
          {data.todayStatus === "LEAVE" ? "You are on approved leave today." : "The office is closed today."} You can
          still check in if you are working.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ClockCard
          shift={data.shift}
          today={data.date}
          fullDayHours={policy.fullDayHours}
          officeStartTime={policy.officeStartTime}
          officeEndTime={policy.officeEndTime}
          onChange={reload}
        />
        <RemarkForm
          remark={data.remarkRecord?.remark ?? null}
          updatedAt={data.remarkRecord?.remarkUpdatedAt ?? null}
          deadlineHour={policy.remarkDeadlineHour}
          closed={policy.remarkClosed}
          onSaved={reload}
        />
      </div>

      <section>
        <h2 className="mb-3 text-base font-semibold">This month</h2>
        <StatStrip>
          <Stat label="Present" value={summary.present} note={summary.halfDays ? `plus ${summary.halfDays} half` : "days"} />
          <Stat label="Hours worked" value={formatMinutes(summary.minutes)} note={`${formatMinutes(summary.averageMinutes)} a day`} />
          <Stat label="Late arrivals" value={summary.late} tone={summary.late ? "text-warn" : undefined} />
          <Stat label="Absent" value={summary.absent} tone={summary.absent ? "text-bad" : undefined} note={`${summary.leave} on leave`} />
        </StatStrip>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card
          title="Your leave"
          flush
          action={
            <Link href="/leave" className="font-medium text-brand underline-offset-4 hover:underline">
              Request leave
            </Link>
          }
        >
          {leaves.length === 0 ? (
            <EmptyState title="No pending or upcoming leave" />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {leaves.map((leave) => (
                <li key={leave.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>
                    <span className="font-medium">
                      {shortDay(leave.startDate)}
                      {leave.endDate !== leave.startDate && ` – ${shortDay(leave.endDate)}`}
                    </span>
                    <span className="text-muted"> · {LEAVE_TYPE_LABEL[leave.leaveType]}</span>
                  </span>
                  <StatusBadge status={leave.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Upcoming holidays" flush>
          {data.holidays.length === 0 ? (
            <EmptyState title="No holidays scheduled" />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {data.holidays.map((holiday) => (
                <li key={holiday.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>
                    <span className="font-medium">{holiday.name}</span>
                    <span className="text-muted">
                      {" "}
                      · {formatDay(holiday.date, { weekday: "short", day: "numeric", month: "short" })}
                    </span>
                  </span>
                  {holiday.type === "OPTIONAL" && <Badge>Optional</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
