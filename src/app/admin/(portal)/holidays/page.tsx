"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { FormError, SelectField, TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/Layout";
import { ConfirmDialog, Modal, ModalActions } from "@/components/ui/Modal";
import { SrOnly, Table, Td } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/client";
import { formatDay, todayIST } from "@/lib/time";

interface Holiday {
  id: string;
  date: string;
  name: string;
  type: string;
}

const BLANK = { date: "", name: "", type: "PUBLIC" };

export default function AdminHolidaysPage() {
  const toast = useToast();
  const [year, setYear] = useState(() => Number(todayIST().slice(0, 4)));
  const { data, error, reload } = useApi<{ year: string; holidays: Holiday[] }>(`/api/admin/holidays?year=${year}`);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [deleting, setDeleting] = useState<Holiday | null>(null);
  const addAction = useAction();
  const deleteAction = useAction();

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await addAction.run(() => api("/api/admin/holidays", { method: "POST", body: form }))) {
      toast.success("Holiday added");
      setAdding(false);
      setYear(Number(form.date.slice(0, 4)));
      reload();
    }
  };

  const remove = async () => {
    if (await deleteAction.run(() => api(`/api/admin/holidays/${deleting!.id}`, { method: "DELETE" }))) {
      toast.success("Holiday deleted");
      setDeleting(null);
      reload();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Holidays" description="Public holidays are never counted as absences">
        <div className="flex items-center rounded-lg border border-line-strong bg-surface">
          <IconButton label="Previous year" onClick={() => setYear((y) => y - 1)}>
            <ChevronLeft className="size-4" />
          </IconButton>
          <span className="w-14 text-center font-medium tabular-nums" aria-live="polite">{year}</span>
          <IconButton label="Next year" onClick={() => setYear((y) => y + 1)}>
            <ChevronRight className="size-4" />
          </IconButton>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="size-4" aria-hidden />}
          onClick={() => {
            setForm(BLANK);
            addAction.setError(null);
            setAdding(true);
          }}
        >
          Add holiday
        </Button>
      </PageHeader>

      <Card flush>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows rows={4} />
        ) : data.holidays.length === 0 ? (
          <EmptyState title={`No holidays in ${year}`} />
        ) : (
          <Table head={["Date", "Holiday", "Type", <SrOnly key="a">Actions</SrOnly>]}>
            {data.holidays.map((holiday) => (
              <tr key={holiday.id}>
                <Td className="whitespace-nowrap">
                  {formatDay(holiday.date, { weekday: "long", day: "numeric", month: "long" })}
                </Td>
                <Td className="font-medium">{holiday.name}</Td>
                <Td>
                  {holiday.type === "PUBLIC" ? <Badge tone="holiday">Office closed</Badge> : <Badge>Optional</Badge>}
                </Td>
                <Td className="text-right">
                  <IconButton
                    tone="danger"
                    label={`Delete ${holiday.name}`}
                    onClick={() => {
                      deleteAction.setError(null);
                      setDeleting(holiday);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add holiday" busy={addAction.pending}>
        <form onSubmit={add} className="space-y-4">
          <FormError message={addAction.error} />
          <TextField label="Date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <TextField label="Name" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <SelectField
            label="Type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            hint="Optional holidays are shown to employees, but the office counts as open."
          >
            <option value="PUBLIC">Public, office closed</option>
            <option value="OPTIONAL">Optional</option>
          </SelectField>
          <ModalActions>
            <Button onClick={() => setAdding(false)} disabled={addAction.pending}>Discard</Button>
            <Button type="submit" variant="primary" loading={addAction.pending}>Add holiday</Button>
          </ModalActions>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title={`Delete ${deleting?.name ?? ""}?`}
        confirmLabel="Delete holiday"
        pending={deleteAction.pending}
        error={deleteAction.error}
      >
        {deleting && `${formatDay(deleting.date)} becomes a working day again, so people without attendance will count as absent.`}
      </ConfirmDialog>
    </div>
  );
}
