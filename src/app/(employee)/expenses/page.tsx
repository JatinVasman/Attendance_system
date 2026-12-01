"use client";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { FormError, TextAreaField, TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, Stat, StatStrip } from "@/components/ui/Layout";
import { ConfirmDialog, Modal, ModalActions } from "@/components/ui/Modal";
import { MonthStepper } from "@/components/ui/MonthStepper";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/client";
import { canEditEntry, ENTRY_WINDOW_DAYS } from "@/lib/entries";
import { formatRupees } from "@/lib/expenses";
import { addDays, currentMonthIST, formatDay, formatMonth, todayIST } from "@/lib/time";

interface Expense {
  id: string;
  date: string;
  amountPaise: number;
  description: string;
}

interface MonthExpenses {
  month: string;
  expenses: Expense[];
  totalPaise: number;
}

const longDay = (date: string) => formatDay(date, { weekday: "short", day: "numeric", month: "short" });

export default function TravelExpensesPage() {
  const toast = useToast();
  const [month, setMonth] = useState(() => currentMonthIST());
  const { data, error, reload } = useApi<MonthExpenses>(`/api/expenses?month=${month}`);
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const deleteAction = useAction();

  const ready = data?.month === month ? data : null;

  const remove = async () => {
    if (await deleteAction.run(() => api(`/api/expenses/${deleting!.id}`, { method: "DELETE" }))) {
      setDeleting(null);
      toast.success("Expense deleted");
      reload();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Travel expenses" description="What you spent on work travel, one entry per day">
        <MonthStepper month={month} onChange={setMonth} />
        <Button variant="primary" onClick={() => setEditing("new")} icon={<Plus className="size-4" aria-hidden />}>
          Add expense
        </Button>
      </PageHeader>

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
            <Stat label="Total" value={formatRupees(ready.totalPaise)} note={formatMonth(month)} />
            <Stat label="Days with travel" value={ready.expenses.length} />
          </StatStrip>

          <Card flush>
            {ready.expenses.length === 0 ? (
              <EmptyState title={`No travel expenses in ${formatMonth(month)}`} />
            ) : (
              <ul className="divide-y divide-line">
                {ready.expenses.map((expense) => (
                  <li key={expense.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-medium">{longDay(expense.date)}</p>
                      <p className="break-words text-muted">{expense.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums">{formatRupees(expense.amountPaise)}</span>
                      {canEditEntry(expense.date) && (
                        <span className="flex">
                          <IconButton label={`Edit ${longDay(expense.date)}`} onClick={() => setEditing(expense)}>
                            <Pencil className="size-4" />
                          </IconButton>
                          <IconButton
                            tone="danger"
                            label={`Delete ${longDay(expense.date)}`}
                            onClick={() => {
                              deleteAction.setError(null);
                              setDeleting(expense);
                            }}
                          >
                            <Trash2 className="size-4" />
                          </IconButton>
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <p className="text-xs text-faint">
            Entries can be added, changed or deleted for {ENTRY_WINDOW_DAYS} days.
          </p>
        </>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === null || editing === "new" ? "Add travel expense" : `Travel expense, ${longDay(editing.date)}`}
      >
        {editing !== null && (
          <ExpenseForm
            key={editing === "new" ? "new" : editing.id}
            expense={editing === "new" ? null : editing}
            onClose={() => setEditing(null)}
            onSaved={(date) => {
              setEditing(null);
              toast.success("Expense saved");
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
        title="Delete this expense?"
        confirmLabel="Delete expense"
        pending={deleteAction.pending}
        error={deleteAction.error}
      >
        {deleting && `${formatRupees(deleting.amountPaise)} on ${longDay(deleting.date)}.`}
      </ConfirmDialog>
    </div>
  );
}

function ExpenseForm({
  expense,
  onClose,
  onSaved,
}: {
  expense: Expense | null;
  onClose: () => void;
  onSaved: (date: string) => void;
}) {
  const today = todayIST();
  const [form, setForm] = useState({
    date: expense?.date ?? today,
    amount: expense ? (expense.amountPaise / 100).toFixed(2) : "",
    description: expense?.description ?? "",
  });
  const { pending, error, run } = useAction();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { date, amount, description } = form;
    const saved = await run(() =>
      expense
        ? api(`/api/expenses/${expense.id}`, { method: "PATCH", body: { amount, description } })
        : api("/api/expenses", { method: "POST", body: { date, amount, description } })
    );
    if (saved) onSaved(date);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      <div className={`grid gap-4 ${expense ? "" : "sm:grid-cols-2"}`}>
        {!expense && (
          <TextField
            label="Date"
            type="date"
            required
            min={addDays(today, -ENTRY_WINDOW_DAYS)}
            max={today}
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
        )}
        <TextField
          label="Amount (₹)"
          type="text"
          inputMode="decimal"
          required
          autoComplete="off"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
        />
      </div>
      <TextAreaField
        label="Description"
        required
        rows={3}
        maxLength={200}
        placeholder="Metro from home to client office and back"
        hint="If you made several trips, enter the day's total and list them here."
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />
      <ModalActions>
        <Button onClick={onClose} disabled={pending}>Discard</Button>
        <Button type="submit" variant="primary" loading={pending}>Save expense</Button>
      </ModalActions>
    </form>
  );
}
