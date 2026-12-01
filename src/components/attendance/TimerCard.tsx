"use client";
import { useState } from "react";
import { Play, Square } from "lucide-react";
import { Elapsed } from "@/components/attendance/Elapsed";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormError, TextField } from "@/components/ui/Field";
import { Card, ErrorState, Skeleton } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { useNow } from "@/hooks/useNow";
import { api } from "@/lib/client";
import { formatMinutes, formatTime, minutesBetween } from "@/lib/time";

interface TimerState {
  timer: { startedAt: string; description: string } | null;
  checkedIn: boolean;
}

type StopResult =
  | { outcome: "saved"; session: { date: string; startAt: string; endAt: string } }
  | { outcome: "too_short" }
  | { outcome: "too_long"; startedAt: string; description: string };

interface Props {
  onSaved: (date: string) => void;
  onTooLong: (timer: { startedAt: string; description: string }) => void;
}

export function TimerCard({ onSaved, onTooLong }: Props) {
  const toast = useToast();
  const { data, error, reload } = useApi<TimerState>("/api/work-sessions/timer");
  const [description, setDescription] = useState("");
  const action = useAction();

  const timer = data?.timer ?? null;
  const now = useNow(timer !== null);

  if (error) return <Card flush><ErrorState message={error} onRetry={reload} /></Card>;
  if (!data) return <Skeleton className="h-40" />;

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    const started = await action.run(() => api("/api/work-sessions/timer", { method: "POST", body: { description } }));
    if (started) setDescription("");
    reload();
  };

  const stop = async () => {
    await action.run(async () => {
      const result = await api<StopResult>("/api/work-sessions/timer", { method: "DELETE" });
      if (result.outcome === "saved") {
        const { date, startAt, endAt } = result.session;
        toast.success(`Saved ${formatMinutes(minutesBetween(startAt, endAt))} of extra hours`);
        onSaved(date);
      } else if (result.outcome === "too_short") {
        toast.success("Timer stopped. Less than a minute, so nothing was saved.");
      } else {
        onTooLong(result);
      }
    });
    reload();
  };

  if (timer) {
    const seconds = Math.max(0, Math.floor((now - Date.parse(timer.startedAt)) / 1000));
    return (
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 flex-1 basis-56">
            <div className="flex items-center gap-3">
              <p className="text-5xl font-semibold tracking-tight tabular-nums" role="timer">
                <Elapsed seconds={seconds} />
              </p>
              <Badge tone="ok">Running</Badge>
            </div>
            <p className="mt-2 break-words">
              {timer.description}
              <span className="text-muted"> · since {formatTime(timer.startedAt)}</span>
            </p>
            <p className="mt-1 text-xs text-faint">Keeps running if you close this page. Checking in stops it.</p>
          </div>
          <Button
            size="lg"
            variant="danger"
            onClick={stop}
            loading={action.pending}
            icon={<Square className="size-4" aria-hidden />}
          >
            Stop timer
          </Button>
        </div>
        {action.error && <div className="mt-4"><FormError message={action.error} /></div>}
      </Card>
    );
  }

  return (
    <Card>
      <form onSubmit={start} className="space-y-4">
        <FormError message={action.error} />
        <div className="flex flex-wrap items-end gap-4">
          <TextField
            label="What are you working on?"
            className="flex-1 basis-64"
            required
            maxLength={300}
            disabled={data.checkedIn}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            disabled={data.checkedIn}
            loading={action.pending}
            icon={<Play className="size-4" aria-hidden />}
          >
            Start timer
          </Button>
        </div>
        {data.checkedIn && (
          <p className="text-muted">You are checked in, so this time already counts. Check out first to track extra hours.</p>
        )}
      </form>
    </Card>
  );
}
