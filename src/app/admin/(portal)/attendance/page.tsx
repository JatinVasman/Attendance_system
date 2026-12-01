"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  AttendanceEditor,
  editorDefaultDate,
  type AttendanceRow,
  type EditorTarget,
} from "@/components/attendance/AttendanceEditor";
import { EmployeeSelect } from "@/components/EmployeeSelect";
import { StatusBadge, statusInfo } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { FormError, SelectField, TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader, Skeleton } from "@/components/ui/Layout";
import { Modal, ModalActions } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Person, SrOnly, Table, Td } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { useEmployees } from "@/hooks/useEmployees";
import { api, withQuery } from "@/lib/client";
import { ATTENDANCE_STATUSES } from "@/lib/policy";
import { formatDay, formatLate, formatMinutes, formatTime, todayIST } from "@/lib/time";

interface List {
  records: AttendanceRow[];
  page: number;
  total: number;
  totalPages: number;
}

export default function AdminAttendancePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <AttendanceManager />
    </Suspense>
  );
}

function AttendanceManager() {
  const issueFromUrl = useSearchParams().get("issue") ?? "";
  const employees = useEmployees();
  const [filters, setFilters] = useState(() => ({
    date: issueFromUrl ? "" : todayIST(),
    userId: "",
    status: "",
    issue: issueFromUrl,
  }));
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<EditorTarget>(null);
  const [deleting, setDeleting] = useState<AttendanceRow | null>(null);

  const { data, error, loading, reload } = useApi<List>(
    withQuery("/api/admin/attendance", { ...filters, page, limit: 20 })
  );
  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };
  const filtered = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Days people checked in, were on leave, or were marked by an admin">
        <Button variant="primary" onClick={() => setEditing("new")} icon={<Plus className="size-4" aria-hidden />}>
          Add attendance
        </Button>
      </PageHeader>

      <Card>
        <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <TextField label="Date" type="date" value={filters.date} onChange={(e) => setFilter("date", e.target.value)} />
          <EmployeeSelect employees={employees} value={filters.userId} onChange={(id) => setFilter("userId", id)} />
          <SelectField label="Status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
            <option value="">All statuses</option>
            {ATTENDANCE_STATUSES.map((s) => (
              <option key={s} value={s}>{statusInfo(s).label}</option>
            ))}
          </SelectField>
          <SelectField label="Needs attention" value={filters.issue} onChange={(e) => setFilter("issue", e.target.value)}>
            <option value="">Any</option>
            <option value="missing_checkout">Missing check-out</option>
          </SelectField>
          <Button
            disabled={!filtered}
            onClick={() => {
              setFilters({ date: "", userId: "", status: "", issue: "" });
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        </div>
      </Card>

      <Card flush>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : data.records.length === 0 ? (
          <EmptyState title="No attendance matches these filters">
            People who have not checked in have no record yet. See Today or Reports for absences.
          </EmptyState>
        ) : (
          <div className={loading ? "opacity-60 transition-opacity" : ""}>
            <Table
              head={["Employee", "Date", "Status", "Check-in", "Check-out", "Worked", "Remark", <SrOnly key="a">Actions</SrOnly>]}
            >
              {data.records.map((row) => (
                <tr key={row.id}>
                  <Td><Person name={row.user.name} code={row.user.employeeCode} /></Td>
                  <Td className="whitespace-nowrap">{formatDay(row.date)}</Td>
                  <Td><StatusBadge status={row.status} /></Td>
                  <Td className="tabular-nums whitespace-nowrap">
                    {formatTime(row.checkIn)}
                    {row.lateBy > 0 && <span className="block text-xs text-warn">{formatLate(row.lateBy)} late</span>}
                  </Td>
                  <Td className="tabular-nums whitespace-nowrap">
                    {row.missingCheckOut ? (
                      <span className="text-bad">Missing</span>
                    ) : row.checkIn && !row.checkOut ? (
                      <span className="text-ok">Working</span>
                    ) : (
                      formatTime(row.checkOut)
                    )}
                  </Td>
                  <Td className="tabular-nums whitespace-nowrap">{row.minutes ? formatMinutes(row.minutes) : "—"}</Td>
                  <Td className="max-w-52 truncate text-muted" title={row.remark ?? undefined}>{row.remark ?? "—"}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <IconButton label={`Edit ${row.user.name}, ${row.date}`} onClick={() => setEditing(row)}>
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton tone="danger" label={`Delete ${row.user.name}, ${row.date}`} onClick={() => setDeleting(row)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </Td>
                </tr>
              ))}
            </Table>
          </div>
        )}
        {data && <Pagination {...data} onChange={setPage} />}
      </Card>

      <AttendanceEditor
        target={editing}
        employees={employees}
        defaultDate={editorDefaultDate(filters.date)}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
      <DeleteDialog key={deleting?.id} row={deleting} onClose={() => setDeleting(null)} onDeleted={reload} />
    </div>
  );
}

function DeleteDialog({
  row,
  onClose,
  onDeleted,
}: {
  row: AttendanceRow | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const { pending, error, run } = useAction();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await run(() => api(`/api/admin/attendance/${row!.id}`, { method: "DELETE", body: { reason } }));
    if (saved) {
      toast.success("Attendance record deleted");
      onClose();
      onDeleted();
    }
  };

  return (
    <Modal open={row !== null} onClose={onClose} title="Delete attendance record?" busy={pending}>
      {row && (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-muted">
            {row.user.name} on {formatDay(row.date)}. The day will be treated as if nothing was recorded; a copy stays in
            the audit log.
          </p>
          <FormError message={error} />
          <TextField label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <ModalActions>
            <Button onClick={onClose} disabled={pending}>Keep record</Button>
            <Button type="submit" variant="danger" loading={pending}>Delete record</Button>
          </ModalActions>
        </form>
      )}
    </Modal>
  );
}
