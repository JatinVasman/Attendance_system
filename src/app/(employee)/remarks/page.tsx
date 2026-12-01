"use client";
import { useState } from "react";
import { RemarkForm } from "@/components/attendance/RemarkForm";
import { TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader, Skeleton } from "@/components/ui/Layout";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { useDebounced } from "@/hooks/useDebounced";
import { withQuery } from "@/lib/client";
import { formatDay, formatTime } from "@/lib/time";

interface Today {
  remarkRecord: { remark: string | null; remarkUpdatedAt: string | null } | null;
  policy: { remarkDeadlineHour: number; remarkClosed: boolean };
}

interface RemarkList {
  remarks: { id: string; attendanceDate: string; remark: string; remarkUpdatedAt: string | null }[];
  page: number;
  total: number;
  totalPages: number;
}

export default function RemarksPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = useDebounced(search);
  const today = useApi<Today>("/api/employee/dashboard");
  const list = useApi<RemarkList>(withQuery("/api/attendance/remarks", { page, limit: 10, search: query }));

  return (
    <div className="space-y-6">
      <PageHeader title="Work remarks" description="A short daily summary of what you worked on" />

      {today.data ? (
        <RemarkForm
          remark={today.data.remarkRecord?.remark ?? null}
          updatedAt={today.data.remarkRecord?.remarkUpdatedAt ?? null}
          deadlineHour={today.data.policy.remarkDeadlineHour}
          closed={today.data.policy.remarkClosed}
          onSaved={() => {
            today.reload();
            list.reload();
          }}
        />
      ) : today.error ? (
        <Card flush><ErrorState message={today.error} onRetry={today.reload} /></Card>
      ) : (
        <Skeleton className="h-72" />
      )}

      <Card title="History" flush>
        <div className="px-5 pb-4">
          <TextField
            label="Search your remarks"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="max-w-sm"
          />
        </div>
        {list.error ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <LoadingRows rows={4} />
        ) : list.data.remarks.length === 0 ? (
          <EmptyState title={query ? "No remarks match your search" : "No remarks yet"} />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {list.data.remarks.map((item) => (
              <li key={item.id} className="grid gap-1 px-5 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                <div>
                  <p className="font-medium">
                    {formatDay(item.attendanceDate, { weekday: "short", day: "numeric", month: "short" })}
                  </p>
                  {item.remarkUpdatedAt && <p className="text-xs text-faint">{formatTime(item.remarkUpdatedAt)}</p>}
                </div>
                <p className="max-w-prose whitespace-pre-wrap break-words">{item.remark}</p>
              </li>
            ))}
          </ul>
        )}
        {list.data && <Pagination {...list.data} onChange={setPage} />}
      </Card>
    </div>
  );
}
