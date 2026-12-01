"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { LEAVE_TYPE_LABEL, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormError, SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/Layout";
import { ConfirmDialog, Modal, ModalActions } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/client";
import { addDays, daySpan, formatDay, formatInstantDay, todayIST } from "@/lib/time";

interface Leave {
  id: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
  status: string;
  adminComment: string | null;
  reviewedAt: string | null;
  reviewedBy: { name: string } | null;
  createdAt: string;
}

const FILTERS = ["ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
type Filter = (typeof FILTERS)[number];
const BLANK = { startDate: "", endDate: "", leaveType: "CASUAL", reason: "" };

const dateRange = (leave: { startDate: string; endDate: string }) =>
  leave.startDate === leave.endDate
    ? formatDay(leave.startDate)
    : `${formatDay(leave.startDate)} – ${formatDay(leave.endDate)}`;

export default function LeavePage() {
  const toast = useToast();
  const { data, error, reload } = useApi<{ leaves: Leave[] }>("/api/leave/my-requests");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [cancelling, setCancelling] = useState<Leave | null>(null);
  const submitAction = useAction();
  const cancelAction = useAction();

  const leaves = data?.leaves ?? [];
  const shown = leaves.filter((l) => filter === "ALL" || l.status === filter);
  const halfDay = form.leaveType === "HALF_DAY";

  const openForm = () => {
    setForm(BLANK);
    submitAction.setError(null);
    setFormOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await submitAction.run(() =>
      api("/api/leave/request", {
        method: "POST",
        body: { ...form, endDate: halfDay ? form.startDate : form.endDate },
      })
    );
    if (saved) {
      setFormOpen(false);
      toast.success("Leave request sent for approval");
      reload();
    }
  };

  const cancel = async () => {
    const saved = await cancelAction.run(() => api(`/api/leave/${cancelling!.id}`, { method: "DELETE" }));
    if (saved) {
      setCancelling(null);
      toast.success("Leave request cancelled");
      reload();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Leave">
        <Button variant="primary" onClick={openForm} icon={<Plus className="size-4" aria-hidden />}>
          Request leave
        </Button>
      </PageHeader>

      <Segmented
        label="Filter by status"
        value={filter}
        onChange={setFilter}
        options={FILTERS.map((value) => {
          const count = value === "ALL" ? leaves.length : leaves.filter((l) => l.status === value).length;
          const name = value === "ALL" ? "All" : value[0] + value.slice(1).toLowerCase();
          return { value, label: `${name} (${count})` };
        })}
      />

      <Card flush>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : shown.length === 0 ? (
          <EmptyState title="No leave requests here" />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((leave) => {
              const days = daySpan(leave.startDate, leave.endDate);
              return (
                <li key={leave.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0 max-w-prose flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold">{dateRange(leave)}</span>
                      <StatusBadge status={leave.status} />
                    </p>
                    <p className="text-muted">
                      {LEAVE_TYPE_LABEL[leave.leaveType]}
                      {leave.leaveType !== "HALF_DAY" && ` · ${days} calendar ${days === 1 ? "day" : "days"}`} · requested{" "}
                      {formatInstantDay(leave.createdAt)}
                    </p>
                    <p className="break-words">{leave.reason}</p>
                    {leave.reviewedBy && (
                      <p className="text-muted">
                        {leave.reviewedBy.name}
                        {leave.reviewedAt && `, ${formatInstantDay(leave.reviewedAt)}`}
                        {leave.adminComment && `: “${leave.adminComment}”`}
                      </p>
                    )}
                  </div>
                  {leave.status === "PENDING" && (
                    <Button
                      size="sm"
                      onClick={() => {
                        cancelAction.setError(null);
                        setCancelling(leave);
                      }}
                    >
                      Cancel request
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Request leave" busy={submitAction.pending}>
        <form onSubmit={submit} className="space-y-4">
          <FormError message={submitAction.error} />
          <SelectField
            label="Type"
            value={form.leaveType}
            onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
          >
            {Object.entries(LEAVE_TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </SelectField>
          <div className={`grid gap-4 ${halfDay ? "" : "sm:grid-cols-2"}`}>
            <TextField
              label={halfDay ? "Date" : "First day"}
              type="date"
              required
              min={addDays(todayIST(), -30)}
              value={form.startDate}
              onChange={(e) => {
                const startDate = e.target.value;
                setForm({ ...form, startDate, endDate: form.endDate < startDate ? startDate : form.endDate });
              }}
            />
            {!halfDay && (
              <TextField
                label="Last day"
                type="date"
                required
                min={form.startDate || undefined}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            )}
          </div>
          <TextAreaField
            label="Reason"
            required
            rows={3}
            maxLength={500}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            hint="Holidays and weekly offs inside the range are not counted as leave."
          />
          <ModalActions>
            <Button onClick={() => setFormOpen(false)} disabled={submitAction.pending}>Discard</Button>
            <Button type="submit" variant="primary" loading={submitAction.pending}>Send request</Button>
          </ModalActions>
        </form>
      </Modal>

      <ConfirmDialog
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        onConfirm={cancel}
        title="Cancel this request?"
        confirmLabel="Cancel request"
        pending={cancelAction.pending}
        error={cancelAction.error}
      >
        {cancelling && `${LEAVE_TYPE_LABEL[cancelling.leaveType]} leave, ${dateRange(cancelling)}.`}
      </ConfirmDialog>
    </div>
  );
}
