"use client";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { TimerCard } from "@/components/attendance/TimerCard";
import { Button, IconButton } from "@/components/ui/Button";
import { FormError, TextAreaField, TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, Notice, PageHeader, Skeleton, Stat, StatStrip } from "@/components/ui/Layout";
import { ConfirmDialog, Modal, ModalActions } from "@/components/ui/Modal";
import { MonthStepper } from "@/components/ui/MonthStepper";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/client";
import { canEditEntry, ENTRY_WINDOW_DAYS } from "@/lib/entries";
import {
  addDays,
  currentMonthIST,
  formatDay,
  formatMinutes,
  formatMonth,
  formatTime,
  istDateOf,
  minutesBetween,
  todayIST,
  toTimeInput,
} from "@/lib/time";
import { endsNextDay, MAX_SESSION_HOURS, sessionTimes } from "@/lib/work-sessions";

interface Session {
  id: string;
  date: string;
  startAt: string;
  endAt: string;
  description: string;
}

/** A timer that ran too long to be credited as it stands. */
interface Prefill {
  startedAt: string;
  description: string;
}

interface MonthSessions {
  month: string;
  sessions: Session[];
  totalMinutes: number;
}

const longDay = (date: string) => formatDay(date, { weekday: "short", day: "numeric", month: "short" });
const timeRange = (s: Session) =>
  `${formatTime(s.startAt)} – ${formatTime(s.endAt)}${istDateOf(s.endAt) !== s.date ? " next day" : ""}`;

export default function ExtraHoursPage() {
  const toast = useToast();
  const [month, setMonth] = useState(() => currentMonthIST());
  const { data, error, reload } = useApi<MonthSessions>(`/api/work-sessions?month=${month}`);
  const [editing, setEditing] = useState<Session | "new" | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [deleting, setDeleting] = useState<Session | null>(null);
  const deleteAction = useAction();

  const ready = data?.month === month ? data : null;

  const remove = async () => {
    if (await deleteAction.run(() => api(`/api/work-sessions/${deleting!.id}`, { method: "DELETE" }))) {
      setDeleting(null);
      toast.success("Entry deleted");
      reload();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Extra hours" description="Work outside your checked-in shift, such as late night or early morning">
        <MonthStepper month={month} onChange={setMonth} />
        <Button
          onClick={() => {
            setPrefill(null);
            setEditing("new");
          }}
          icon={<Plus className="size-4" aria-hidden />}>
          Add hours
        </Button>
      </PageHeader>

      <TimerCard
        onSaved={(date) => {
          setMonth(date.slice(0, 7));
          reload();
        }}
        onTooLong={(timer) => {
          setPrefill(timer);
          setEditing("new");
        }}
      />

      {error ? (
        <Card flush><ErrorState message={error} onRetry={reload} /></Card>
      ) : !ready ? (
        <>
          <Skeleton className="h-24" />
          <Skeleton className="h-72" />
        </>
      ) : (
        <>
          <StatStrip columns={2}>
            <Stat label="Total" value={formatMinutes(ready.totalMinutes)} note={formatMonth(month)} />
            <Stat label="Entries" value={ready.sessions.length} />
          </StatStrip>

          <Card flush>
            {ready.sessions.length === 0 ? (
              <EmptyState title={`No extra hours in ${formatMonth(month)}`} />
            ) : (
              <ul className="divide-y divide-line">
                {ready.sessions.map((session) => {
                  const name = `${longDay(session.date)}, ${formatTime(session.startAt)}`;
                  return (
                    <li key={session.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="font-medium">
                          {longDay(session.date)}
                          <span className="font-normal text-muted tabular-nums"> · {timeRange(session)}</span>
                        </p>
                        <p className="break-words text-muted">{session.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums">
                          {formatMinutes(minutesBetween(session.startAt, session.endAt))}
                        </span>
                        {canEditEntry(session.date) && (
                          <span className="flex">
                            <IconButton label={`Edit ${name}`} onClick={() => setEditing(session)}>
                              <Pencil className="size-4" />
                            </IconButton>
                            <IconButton
                              tone="danger"
                              label={`Delete ${name}`}
                              onClick={() => {
                                deleteAction.setError(null);
                                setDeleting(session);
                              }}
                            >
                              <Trash2 className="size-4" />
                            </IconButton>
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <p className="text-xs text-faint">
            Extra hours are reported separately and do not change your attendance status. Entries can be added, changed
            or deleted for {ENTRY_WINDOW_DAYS} days.
          </p>
        </>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === null || editing === "new" ? "Add extra hours" : `Extra hours, ${longDay(editing.date)}`}
      >
        {editing !== null && (
          <SessionForm
            key={editing === "new" ? "new" : editing.id}
            session={editing === "new" ? null : editing}
            prefill={prefill}
            onClose={() => setEditing(null)}
            onSaved={(date) => {
              setEditing(null);
              toast.success("Extra hours saved");
              setMonth(date.slice(0, 7));
              reload();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Delete these hours?"
        confirmLabel="Delete entry"
        pending={deleteAction.pending}
        error={deleteAction.error}
      >
        {deleting && `${longDay(deleting.date)}, ${timeRange(deleting)}.`}
      </ConfirmDialog>
    </div>
  );
}

function SessionForm({
  session,
  prefill,
  onClose,
  onSaved,
}: {
  session: Session | null;
  prefill: Prefill | null;
  onClose: () => void;
  onSaved: (date: string) => void;
}) {
  const today = todayIST();
  const [form, setForm] = useState({
    date: session?.date ?? (prefill ? istDateOf(prefill.startedAt) : today),
    start: toTimeInput(session?.startAt ?? prefill?.startedAt),
    end: toTimeInput(session?.endAt),
    description: session?.description ?? prefill?.description ?? "",
  });
  const { pending, error, run } = useAction();
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const complete = form.date !== "" && form.start !== "" && form.end !== "";
  const times = complete ? sessionTimes(form.date, form.start, form.end) : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { date, ...rest } = form;
    const saved = await run(() =>
      session
        ? api(`/api/work-sessions/${session.id}`, { method: "PATCH", body: rest })
        : api("/api/work-sessions", { method: "POST", body: form })
    );
    if (saved) onSaved(date);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      {prefill && !session && (
        <Notice>Your timer ran for more than {MAX_SESSION_HOURS} hours, so nothing was saved. Enter when you stopped.</Notice>
      )}
      {!session && (
        <TextField
          label="Date you started"
          type="date"
          required
          min={addDays(today, -ENTRY_WINDOW_DAYS)}
          max={today}
          value={form.date}
          onChange={set("date")}
        />
      )}
      <div className="grid grid-cols-2 gap-4">
        <TextField label="From" type="time" required value={form.start} onChange={set("start")} />
        <TextField label="To" type="time" required value={form.end} onChange={set("end")} />
      </div>
      {times && (
        <p className="rounded-lg bg-sunken px-3.5 py-2.5 text-muted" aria-live="polite">
          {formatMinutes(minutesBetween(times.startAt, times.endAt))}
          {endsNextDay(form.start, form.end) && `, ending ${longDay(addDays(form.date, 1))}`}
        </p>
      )}
      <TextAreaField
        label="What did you work on?"
        required
        rows={3}
        maxLength={300}
        value={form.description}
        onChange={set("description")}
      />
      <ModalActions>
        <Button onClick={onClose} disabled={pending}>Discard</Button>
        <Button type="submit" variant="primary" loading={pending}>Save hours</Button>
      </ModalActions>
    </form>
  );
}
