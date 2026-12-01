"use client";
import { useState } from "react";
import { StatusBadge, statusInfo, TONE_CLASS } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Layout";
import { Modal } from "@/components/ui/Modal";
import type { Day } from "@/lib/policy";
import { formatDay, formatLate, formatMinutes, formatTime, todayIST, weekdayOf } from "@/lib/time";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const QUIET = new Set(["UPCOMING", "NOT_JOINED", "NOT_MARKED", "WEEKLY_OFF"]);
const LEGEND = ["PRESENT", "HALF_DAY", "LEAVE", "HOLIDAY", "ABSENT", "PENDING_REVIEW"];

export function MonthCalendar({ days, missingHint }: { days: Day[]; missingHint: string }) {
  const [selected, setSelected] = useState<Day | null>(null);
  const today = todayIST();
  const firstWeekday = days.length > 0 ? weekdayOf(`${days[0].date.slice(0, 7)}-01`) : 0;

  return (
    <Card>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {WEEKDAYS.map((name) => (
          <div key={name} className="pb-1 text-center text-xs font-medium text-faint">
            {name}
          </div>
        ))}
        {days.map((day) => {
          const { label, tone } = statusInfo(day.status);
          const quiet = QUIET.has(day.status);
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => setSelected(day)}
              // Placed by date, so the grid stays right even when some days are left out.
              style={{
                gridColumnStart: weekdayOf(day.date) + 1,
                gridRowStart: Math.floor((Number(day.date.slice(8)) - 1 + firstWeekday) / 7) + 2,
              }}
              aria-label={`${formatDay(day.date)}: ${day.holidayName ?? label}`}
              className={`flex min-h-14 flex-col items-start justify-between rounded-lg p-1.5 text-left transition-shadow hover:ring-2 hover:ring-brand-solid sm:min-h-20 sm:p-2 ${
                quiet ? "bg-sunken text-faint" : TONE_CLASS[tone]
              } ${day.date === today ? "ring-2 ring-brand-solid" : ""}`}
            >
              <span className="text-sm font-semibold tabular-nums">{Number(day.date.slice(8))}</span>
              <span className="hidden w-full min-w-0 sm:block">
                {day.status !== "UPCOMING" && day.status !== "NOT_JOINED" && (
                  <span className="block truncate text-xs">{day.holidayName ?? label}</span>
                )}
                {(day.minutes + day.extraMinutes > 0 || day.missingCheckOut) && (
                  <span className="block truncate text-xs tabular-nums">
                    {day.missingCheckOut ? "No check-out" : formatMinutes(day.minutes + day.extraMinutes)}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        {LEGEND.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>

      <DayDetails day={selected} missingHint={missingHint} onClose={() => setSelected(null)} />
    </Card>
  );
}

export function DayDetails({
  day,
  missingHint,
  onClose,
}: {
  day: Day | null;
  missingHint: string;
  onClose: () => void;
}) {
  return (
    <Modal
      open={day !== null}
      onClose={onClose}
      title={day ? formatDay(day.date, { weekday: "long", day: "numeric", month: "long" }) : ""}
    >
      {day && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={day.status} />
            {day.holidayName && <span className="text-muted">{day.holidayName}</span>}
            {day.lateBy > 0 && <span className="text-warn">Late by {formatLate(day.lateBy)}</span>}
          </div>
          <dl className="grid grid-cols-3 gap-4">
            {[
              ["Check-in", formatTime(day.checkIn)],
              ["Check-out", day.missingCheckOut ? "Missing" : formatTime(day.checkOut)],
              ["Worked", day.minutes ? formatMinutes(day.minutes) : "—"],
            ].map(([term, value]) => (
              <div key={term}>
                <dt className="text-xs text-muted">{term}</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {day.missingCheckOut && (
            <p className="text-bad">No check-out was recorded. {missingHint}</p>
          )}
          {day.extraWork.length > 0 && (
            <div>
              <p className="text-xs text-muted">Extra hours, {formatMinutes(day.extraMinutes)}</p>
              <ul className="mt-1 space-y-1">
                {day.extraWork.map((work) => (
                  <li key={work.startAt} className="break-words">
                    <span className="tabular-nums">
                      {formatTime(work.startAt)} – {formatTime(work.endAt)}
                    </span>
                    <span className="text-muted"> · {work.description}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {day.remark && (
            <div>
              <p className="text-xs text-muted">Work remark</p>
              <p className="mt-1 whitespace-pre-wrap break-words">{day.remark}</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
