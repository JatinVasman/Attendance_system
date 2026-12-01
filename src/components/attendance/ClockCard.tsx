"use client";
import { useState } from "react";
import { LogIn, LogOut } from "lucide-react";
import { Elapsed } from "@/components/attendance/Elapsed";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Layout";
import { ConfirmDialog } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useNow } from "@/hooks/useNow";
import { api, errorMessage } from "@/lib/client";
import { formatDay, formatMinutes, formatTime, minutesBetween } from "@/lib/time";

export interface Shift {
  id: string;
  attendanceDate: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
}

interface Props {
  shift: Shift | null;
  today: string;
  fullDayHours: number;
  officeStartTime: string;
  officeEndTime: string;
  onChange: () => void;
}

export function ClockCard({ shift, today, fullDayHours, officeStartTime, officeEndTime, onChange }: Props) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const checkIn = useAction();
  const checkOut = useAction();

  const working = Boolean(shift?.checkIn && !shift.checkOut);
  const finished = Boolean(shift?.checkIn && shift.checkOut);
  const now = useNow(working);

  const elapsed = working ? Math.max(0, Math.floor((now - Date.parse(shift!.checkIn!)) / 1000)) : 0;
  const minutes = finished ? minutesBetween(shift!.checkIn!, shift!.checkOut!) : Math.floor(elapsed / 60);
  const remaining = fullDayHours * 60 - minutes;
  const progress = Math.min(100, (minutes / (fullDayHours * 60)) * 100);

  const clockIn = () =>
    checkIn.run(async () => {
      try {
        await api("/api/attendance/check-in", { method: "POST" });
        toast.success("Checked in. Have a good day.");
      } catch (error) {
        toast.error(errorMessage(error));
      }
      onChange();
    });

  const clockOut = async () => {
    const saved = await checkOut.run(async () => {
      const { formatted } = await api<{ formatted: string }>("/api/attendance/check-out", { method: "POST" });
      toast.success(`Checked out after ${formatted}.`);
    });
    if (saved) {
      setConfirming(false);
      onChange();
    }
  };

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-muted">
            {working ? "Time worked" : finished ? "Worked today" : `Office hours ${officeStartTime}–${officeEndTime}`}
          </p>
          <p className="mt-1 text-5xl font-semibold tracking-tight tabular-nums" role={working ? "timer" : undefined}>
            {working ? <Elapsed seconds={elapsed} /> : formatMinutes(minutes)}
          </p>
        </div>
        {working ? (
          <Badge tone="ok">Working now</Badge>
        ) : finished ? (
          <StatusBadge status={shift!.status} />
        ) : (
          <Badge>Not checked in</Badge>
        )}
      </div>

      <div
        role="progressbar"
        aria-label="Progress towards a full day"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-5 h-2 overflow-hidden rounded-full bg-sunken"
      >
        <div className="h-full rounded-full bg-chart transition-[width]" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-xs text-faint">
        {remaining <= 0 ? "Full day reached" : `${formatMinutes(remaining)} to a full day`}
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
        <div>
          <dt className="text-xs text-muted">Check-in</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {formatTime(shift?.checkIn)}
            {shift?.checkIn && shift.attendanceDate !== today && (
              <span className="text-faint"> on {formatDay(shift.attendanceDate, { day: "numeric", month: "short" })}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Check-out</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{formatTime(shift?.checkOut)}</dd>
        </div>
      </dl>

      {!finished && (
        <Button
          size="lg"
          variant={working ? "danger" : "primary"}
          className="mt-5 w-full"
          onClick={working ? () => setConfirming(true) : clockIn}
          loading={checkIn.pending}
          icon={working ? <LogOut className="size-5" aria-hidden /> : <LogIn className="size-5" aria-hidden />}
        >
          {working ? "Check out" : "Check in"}
        </Button>
      )}

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={clockOut}
        title="Check out?"
        confirmLabel="Check out"
        pending={checkOut.pending}
        error={checkOut.error}
      >
        You have worked {formatMinutes(minutes)}. You cannot check in again for this day.
      </ConfirmDialog>
    </Card>
  );
}
