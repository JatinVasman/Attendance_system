"use client";
import { useState } from "react";
import { statusInfo } from "@/components/ui/Badge";
import { EmployeeSelect } from "@/components/EmployeeSelect";
import { Button } from "@/components/ui/Button";
import { FormError, SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Modal, ModalActions } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import type { EmployeeOption } from "@/hooks/useEmployees";
import { api } from "@/lib/client";
import { ATTENDANCE_STATUSES, type Day } from "@/lib/policy";
import { addDays, formatDay, istInstant, parseClock, todayIST, toTimeInput } from "@/lib/time";

export interface AttendanceRow extends Day {
  id: string;
  user: { id: string; name: string; employeeCode: string };
}

/** null = closed, "new" = add a record, otherwise the record being edited. */
export type EditorTarget = AttendanceRow | "new" | null;

interface Props {
  target: EditorTarget;
  employees: EmployeeOption[];
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
}

export function AttendanceEditor({ target, ...props }: Props) {
  const [busy, setBusy] = useState(false);
  const title =
    target === null || target === "new"
      ? "Add attendance"
      : `${target.user.name}, ${formatDay(target.date, { day: "numeric", month: "short", year: "numeric" })}`;
  return (
    <Modal open={target !== null} onClose={props.onClose} title={title} busy={busy}>
      {target !== null && (
        <EditorForm key={target === "new" ? "new" : target.id} record={target === "new" ? null : target} setBusy={setBusy} {...props} />
      )}
    </Modal>
  );
}

function EditorForm({
  record,
  employees,
  defaultDate,
  setBusy,
  onClose,
  onSaved,
}: Omit<Props, "target"> & { record: AttendanceRow | null; setBusy: (busy: boolean) => void }) {
  const toast = useToast();
  const { pending, error, run } = useAction();
  const [form, setForm] = useState({
    userId: "",
    date: record?.date ?? defaultDate,
    checkIn: toTimeInput(record?.checkIn),
    checkOut: toTimeInput(record?.checkOut),
    status: record?.status ?? "PRESENT",
    remark: record?.remark ?? "",
    reason: "",
  });

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const endsNextDay =
    form.checkIn !== "" && form.checkOut !== "" && parseClock(form.checkOut) <= parseClock(form.checkIn);

  /** Keep the exact stored instant when its time was not touched, so seconds are not lost. */
  const instant = (time: string, date: string, stored: string | null | undefined) => {
    if (!time) return null;
    const entered = istInstant(date, time);
    return stored && stored.slice(0, 16) === entered.slice(0, 16) ? stored : entered;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      checkIn: instant(form.checkIn, form.date, record?.checkIn),
      checkOut: instant(form.checkOut, endsNextDay ? addDays(form.date, 1) : form.date, record?.checkOut),
      status: form.status,
      remark: form.remark.trim() || null,
      reason: form.reason,
    };
    setBusy(true);
    const saved = await run(async () => {
      if (record) {
        await api(`/api/admin/attendance/${record.id}`, { method: "PATCH", body });
        toast.success("Attendance updated");
      } else {
        const { replaced } = await api<{ replaced: boolean }>("/api/admin/attendance", {
          method: "POST",
          body: { ...body, userId: form.userId, attendanceDate: form.date },
        });
        toast.success(replaced ? "Existing record for that day was replaced" : "Attendance added");
      }
    });
    setBusy(false);
    if (saved) {
      onClose();
      onSaved();
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      {!record && (
        <div className="grid gap-4 sm:grid-cols-2">
          <EmployeeSelect
            employees={employees}
            value={form.userId}
            onChange={(userId) => setForm((f) => ({ ...f, userId }))}
            placeholder="Choose an employee"
            required
          />
          <TextField label="Date" type="date" required value={form.date} onChange={set("date")} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <TextField label="Check-in" type="time" value={form.checkIn} onChange={set("checkIn")} />
        <TextField
          label="Check-out"
          type="time"
          value={form.checkOut}
          onChange={set("checkOut")}
          hint={endsNextDay ? "Ends the next day" : undefined}
        />
      </div>
      <SelectField label="Status" value={form.status} onChange={set("status")}>
        {ATTENDANCE_STATUSES.map((status) => (
          <option key={status} value={status}>{statusInfo(status).label}</option>
        ))}
      </SelectField>
      <TextAreaField label="Work remark" rows={3} maxLength={1000} value={form.remark} onChange={set("remark")} />
      <TextField
        label="Reason for this change"
        required
        maxLength={500}
        value={form.reason}
        onChange={set("reason")}
        placeholder="Forgot to check out; confirmed by manager"
        hint="Kept permanently in the audit log"
      />
      <ModalActions>
        <Button onClick={onClose} disabled={pending}>Discard</Button>
        <Button type="submit" variant="primary" loading={pending}>
          {record ? "Save changes" : "Add attendance"}
        </Button>
      </ModalActions>
    </form>
  );
}

export const editorDefaultDate = (filterDate: string) => filterDate || todayIST();
