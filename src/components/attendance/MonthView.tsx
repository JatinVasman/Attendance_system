"use client";
import { useState } from "react";
import { DayDetails, MonthCalendar } from "@/components/attendance/MonthCalendar";
import type { MonthData } from "@/components/attendance/types";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, Stat, StatStrip } from "@/components/ui/Layout";
import { Segmented } from "@/components/ui/Segmented";
import { SrOnly, Table, Td } from "@/components/ui/Table";
import type { Day } from "@/lib/policy";
import { formatDay, formatMinutes, formatMonth, formatTime } from "@/lib/time";

export type MonthViewMode = "calendar" | "list";

export function MonthViewSwitch({ value, onChange }: { value: MonthViewMode; onChange: (v: MonthViewMode) => void }) {
  return (
    <Segmented
      label="View"
      value={value}
      onChange={onChange}
      options={[
        { value: "calendar", label: "Calendar" },
        { value: "list", label: "List" },
      ]}
    />
  );
}

interface Props {
  data: MonthData;
  view: MonthViewMode;
  /** What the reader can do about a missing check-out. */
  missingHint: string;
}

/** One employee's month. Shared by both portals so they always show the same thing. */
export function MonthView({ data, view, missingHint }: Props) {
  const [selected, setSelected] = useState<Day | null>(null);
  const { days, summary, month } = data;
  const listed = days.filter((d) => d.extraMinutes > 0 || (d.status !== "UPCOMING" && d.status !== "NOT_JOINED")).reverse();

  return (
    <div className="space-y-6">
      <StatStrip>
        <Stat label="Present" value={summary.present} note={`${summary.halfDays} half days`} />
        <Stat
          label="Absent"
          value={summary.absent}
          tone={summary.absent ? "text-bad" : undefined}
          note={`${summary.leave} on leave`}
        />
        <Stat
          label="Late arrivals"
          value={summary.late}
          tone={summary.late ? "text-warn" : undefined}
          note={`${summary.attendanceRate}% attendance`}
        />
        <Stat
          label="Total hours"
          value={formatMinutes(summary.minutes + summary.extraMinutes)}
          note={summary.extraMinutes ? `${formatMinutes(summary.extraMinutes)} of it extra` : "shifts and extra hours"}
        />
      </StatStrip>

      {days.length === 0 ? (
        <Card flush><EmptyState title={`Nothing recorded in ${formatMonth(month)}`} /></Card>
      ) : view === "calendar" ? (
        <MonthCalendar days={days} missingHint={missingHint} />
      ) : (
        <Card flush>
          {listed.length === 0 ? (
            <EmptyState title={`Nothing to show for ${formatMonth(month)}`} />
          ) : (
            <Table head={["Date", "Status", "Check-in", "Check-out", "Shift", "Extra", <SrOnly key="a">Actions</SrOnly>]}>
              {listed.map((day) => (
                <tr key={day.date}>
                  <Td className="font-medium whitespace-nowrap">
                    {formatDay(day.date, { weekday: "short", day: "numeric", month: "short" })}
                  </Td>
                  <Td><StatusBadge status={day.status} /></Td>
                  <Td className="tabular-nums whitespace-nowrap">
                    {formatTime(day.checkIn)}
                    {day.lateBy > 0 && <span className="ml-2 text-xs text-warn">late</span>}
                  </Td>
                  <Td className="tabular-nums whitespace-nowrap">
                    {day.missingCheckOut ? <span className="text-bad">Missing</span> : formatTime(day.checkOut)}
                  </Td>
                  <Td className="tabular-nums whitespace-nowrap">{day.minutes ? formatMinutes(day.minutes) : "—"}</Td>
                  <Td className="tabular-nums whitespace-nowrap">
                    {day.extraMinutes ? formatMinutes(day.extraMinutes) : "—"}
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setSelected(day)}>Details</Button>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      <DayDetails day={selected} missingHint={missingHint} onClose={() => setSelected(null)} />
    </div>
  );
}
