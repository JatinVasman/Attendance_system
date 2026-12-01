"use client";
import { useState } from "react";
import { EmployeeSelect } from "@/components/EmployeeSelect";
import { LEAVE_TYPE_LABEL, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormError, TextAreaField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/Layout";
import { Modal, ModalActions } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { useEmployees } from "@/hooks/useEmployees";
import { api, withQuery } from "@/lib/client";
import { daySpan, formatDay, formatInstantDay } from "@/lib/time";

interface Leave {
  id: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
  status: string;
  adminComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
  user: { id: string; name: string; employeeCode: string };
  reviewedBy: { name: string } | null;
}

interface List {
  leaves: Leave[];
  page: number;
  total: number;
  totalPages: number;
}

type Decision = "APPROVED" | "REJECTED" | "CANCELLED";
const DECISIONS = {
  APPROVED: { title: "Approve leave", button: "Approve leave", variant: "primary", done: "Leave approved" },
  REJECTED: { title: "Reject leave", button: "Reject leave", variant: "danger", done: "Leave rejected" },
  CANCELLED: { title: "Revoke approved leave", button: "Revoke leave", variant: "danger", done: "Leave revoked" },
} as const;

type Filter = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | "ALL";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "ALL", label: "All" },
];

const dateRange = (l: Leave) =>
  l.startDate === l.endDate ? formatDay(l.startDate) : `${formatDay(l.startDate)} – ${formatDay(l.endDate)}`;

export default function AdminLeavesPage() {
  const employees = useEmployees();
  const [status, setStatus] = useState<Filter>("PENDING");
  const [userId, setUserId] = useState("");
  const [page, setPage] = useState(1);
  const [review, setReview] = useState<{ leave: Leave; decision: Decision } | null>(null);

  const { data, error, reload } = useApi<List>(
    withQuery("/api/admin/leaves", { status: status === "ALL" ? "" : status, userId, page, limit: 15 })
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Leave requests" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Segmented
          label="Filter by status"
          value={status}
          options={FILTERS}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <EmployeeSelect
          className="w-full sm:w-64"
          employees={employees}
          value={userId}
          onChange={(id) => {
            setUserId(id);
            setPage(1);
          }}
        />
      </div>

      <Card flush>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : data.leaves.length === 0 ? (
          <EmptyState title={status === "PENDING" ? "Nothing waiting for review" : "No requests here"} />
        ) : (
          <ul className="divide-y divide-line">
            {data.leaves.map((leave) => {
              const days = daySpan(leave.startDate, leave.endDate);
              return (
                <li key={leave.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0 max-w-prose flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold">{leave.user.name}</span>
                      <span className="text-faint tabular-nums">{leave.user.employeeCode}</span>
                      <StatusBadge status={leave.status} />
                    </p>
                    <p>
                      {dateRange(leave)}
                      <span className="text-muted">
                        {" "}
                        · {LEAVE_TYPE_LABEL[leave.leaveType]}
                        {leave.leaveType !== "HALF_DAY" && ` · ${days} calendar ${days === 1 ? "day" : "days"}`} ·
                        requested {formatInstantDay(leave.createdAt)}
                      </span>
                    </p>
                    <p className="break-words text-muted">{leave.reason}</p>
                    {leave.reviewedBy && (
                      <p className="text-xs text-faint">
                        {leave.reviewedBy.name}
                        {leave.reviewedAt && `, ${formatInstantDay(leave.reviewedAt)}`}
                        {leave.adminComment && `: “${leave.adminComment}”`}
                      </p>
                    )}
                  </div>
                  {leave.status === "PENDING" && (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => setReview({ leave, decision: "REJECTED" })}>Reject</Button>
                      <Button size="sm" variant="primary" onClick={() => setReview({ leave, decision: "APPROVED" })}>
                        Approve
                      </Button>
                    </div>
                  )}
                  {leave.status === "APPROVED" && (
                    <Button size="sm" onClick={() => setReview({ leave, decision: "CANCELLED" })}>Revoke</Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {data && <Pagination {...data} onChange={setPage} />}
      </Card>

      <ReviewDialog
        key={review ? review.leave.id + review.decision : "closed"}
        review={review}
        onClose={() => setReview(null)}
        onDone={reload}
      />
    </div>
  );
}

function ReviewDialog({
  review,
  onClose,
  onDone,
}: {
  review: { leave: Leave; decision: Decision } | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [comment, setComment] = useState("");
  const { pending, error, run } = useAction();
  const copy = DECISIONS[review?.decision ?? "APPROVED"];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await run(() =>
      api(`/api/admin/leaves/${review!.leave.id}`, {
        method: "PATCH",
        body: { status: review!.decision, adminComment: comment },
      })
    );
    if (saved) {
      toast.success(copy.done);
      onClose();
      onDone();
    }
  };

  return (
    <Modal open={review !== null} onClose={onClose} title={copy.title} busy={pending}>
      {review && (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <p className="font-medium">{review.leave.user.name}</p>
            <p className="text-muted">
              {dateRange(review.leave)} · {LEAVE_TYPE_LABEL[review.leave.leaveType]}
            </p>
            <p className="mt-1 break-words text-muted">{review.leave.reason}</p>
          </div>
          {review.decision !== "REJECTED" && (
            <p className="rounded-lg bg-sunken px-3.5 py-2.5 text-muted">
              {review.decision === "APPROVED"
                ? "Working days in this range will be marked in attendance. Holidays, weekly offs and days already worked are left alone."
                : "The days this leave marked in attendance will be cleared."}
            </p>
          )}
          <FormError message={error} />
          <TextAreaField
            label="Comment (optional)"
            rows={3}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            hint="The employee will see this"
          />
          <ModalActions>
            <Button onClick={onClose} disabled={pending}>Not now</Button>
            <Button type="submit" variant={copy.variant} loading={pending}>{copy.button}</Button>
          </ModalActions>
        </form>
      )}
    </Modal>
  );
}
