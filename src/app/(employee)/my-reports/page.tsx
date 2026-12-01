"use client";
import { useState } from "react";
import type { MonthData } from "@/components/attendance/types";
import { BarChart } from "@/components/BarChart";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, Stat, StatStrip } from "@/components/ui/Layout";
import { MonthStepper } from "@/components/ui/MonthStepper";
import { Table, Td } from "@/components/ui/Table";
import { useApi } from "@/hooks/useApi";
import type { Day } from "@/lib/policy";
import { currentMonthIST, formatDay, formatMinutes, formatMonth } from "@/lib/time";

export default function MyHoursPage() {
  const [month, setMonth] = useState(() => currentMonthIST());
  const { data, error, reload } = useApi<MonthData>(`/api/attendance/month?month=${month}`);
  const ready = data?.month === month ? data : null;

  const summary = ready?.summary;
  const target = (ready?.fullDayHours ?? 0) * 60;
  const total = (d: Day) => d.minutes + d.extraMinutes;
  const worked = ready?.days.filter((d) => total(d) > 0) ?? [];
  const fullDays = worked.filter((d) => d.minutes >= target).length;

  return (
    <div className="space-y-6">
      <PageHeader title="My hours" description="Monthly report of everything you worked, shifts and extra hours">
        <MonthStepper month={month} onChange={setMonth} />
      </PageHeader>

      {error ? (
        <Card flush><ErrorState message={error} onRetry={reload} /></Card>
      ) : !ready || !summary ? (
        <>
          <Skeleton className="h-24" />
          <Skeleton className="h-72" />
        </>
      ) : (
        <>
          <StatStrip>
            <Stat label="Total hours" value={formatMinutes(summary.minutes + summary.extraMinutes)} note={formatMonth(month)} />
            <Stat label="Shift hours" value={formatMinutes(summary.minutes)} note={`${formatMinutes(summary.averageMinutes)} a day`} />
            <Stat label="Extra hours" value={formatMinutes(summary.extraMinutes)} />
            <Stat label="Full days" value={fullDays} note={`${ready.fullDayHours}h or more in a shift`} />
          </StatStrip>

          <Card title="Hours by day" description="Shift and extra hours together">
            <BarChart
              label={`Hours worked each day in ${formatMonth(month)}`}
              max={Math.max(target, ...ready.days.map(total)) * 1.1}
              target={{ value: target, label: `Full day, ${ready.fullDayHours}h` }}
              bars={ready.days.map((d) => {
                const day = Number(d.date.slice(8));
                return {
                  key: d.date,
                  tick: day === 1 || day % 5 === 0 ? String(day) : "",
                  value: total(d),
                  detail: `${formatDay(d.date, { weekday: "short", day: "numeric", month: "short" })}: ${formatMinutes(total(d))}${d.extraMinutes ? `, ${formatMinutes(d.extraMinutes)} of it extra` : ""}`,
                  inactive: d.status === "WEEKLY_OFF" || d.status === "HOLIDAY",
                };
              })}
            />
          </Card>

          <Card title="Day by day" flush>
            {worked.length === 0 ? (
              <EmptyState title="No hours recorded this month" />
            ) : (
              <Table head={["Date", "Shift", "Extra", "Total", `Against ${ready.fullDayHours}h`]}>
                {[...worked].reverse().map((day) => {
                  const difference = total(day) - target;
                  return (
                    <tr key={day.date}>
                      <Td className="font-medium whitespace-nowrap">
                        {formatDay(day.date, { weekday: "short", day: "numeric", month: "short" })}
                      </Td>
                      <Td className="tabular-nums whitespace-nowrap">{day.minutes ? formatMinutes(day.minutes) : "—"}</Td>
                      <Td className="tabular-nums whitespace-nowrap">
                        {day.extraMinutes ? formatMinutes(day.extraMinutes) : "—"}
                      </Td>
                      <Td className="font-semibold tabular-nums whitespace-nowrap">{formatMinutes(total(day))}</Td>
                      <Td className={`tabular-nums whitespace-nowrap ${difference >= 0 ? "text-ok" : "text-warn"}`}>
                        {difference >= 0 ? "+" : "−"}
                        {formatMinutes(Math.abs(difference))}
                      </Td>
                    </tr>
                  );
                })}
                <tr className="bg-sunken font-semibold">
                  <Td>Month total</Td>
                  <Td className="tabular-nums whitespace-nowrap">{formatMinutes(summary.minutes)}</Td>
                  <Td className="tabular-nums whitespace-nowrap">{formatMinutes(summary.extraMinutes)}</Td>
                  <Td className="tabular-nums whitespace-nowrap">
                    {formatMinutes(summary.minutes + summary.extraMinutes)}
                  </Td>
                  <Td />
                </tr>
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
