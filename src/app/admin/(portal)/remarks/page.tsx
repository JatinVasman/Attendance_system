"use client";
import { useState } from "react";
import { EmployeeSelect } from "@/components/EmployeeSelect";
import { TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/Layout";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { useDebounced } from "@/hooks/useDebounced";
import { useEmployees } from "@/hooks/useEmployees";
import { withQuery } from "@/lib/client";
import { formatDay, formatTime } from "@/lib/time";

interface List {
  remarks: {
    id: string;
    attendanceDate: string;
    remark: string;
    remarkUpdatedAt: string | null;
    user: { name: string; employeeCode: string };
  }[];
  page: number;
  total: number;
  totalPages: number;
}

export default function AdminRemarksPage() {
  const employees = useEmployees();
  const [filters, setFilters] = useState({ search: "", date: "", userId: "" });
  const [page, setPage] = useState(1);
  const query = useDebounced(filters);
  const { data, error, reload } = useApi<List>(withQuery("/api/admin/remarks", { ...query, page, limit: 15 }));

  const set = (key: keyof typeof filters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Work remarks" description="Daily summaries submitted by employees" />
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Search" type="search" value={filters.search} onChange={(e) => set("search", e.target.value)} />
          <TextField label="Date" type="date" value={filters.date} onChange={(e) => set("date", e.target.value)} />
          <EmployeeSelect employees={employees} value={filters.userId} onChange={(id) => set("userId", id)} />
        </div>
      </Card>
      <Card flush>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : data.remarks.length === 0 ? (
          <EmptyState title="No remarks match these filters" />
        ) : (
          <ul className="divide-y divide-line">
            {data.remarks.map((item) => (
              <li key={item.id} className="grid gap-1 px-5 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <div>
                  <p className="font-medium">{item.user.name}</p>
                  <p className="text-xs text-faint">
                    {formatDay(item.attendanceDate)}
                    {item.remarkUpdatedAt && `, ${formatTime(item.remarkUpdatedAt)}`}
                  </p>
                </div>
                <p className="max-w-prose whitespace-pre-wrap break-words">{item.remark}</p>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination {...data} onChange={setPage} />}
      </Card>
    </div>
  );
}
