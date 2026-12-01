"use client";
import { useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { EmployeeSelect } from "@/components/EmployeeSelect";
import { StatusBadge } from "@/components/ui/Badge";
import { TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/Layout";
import { Segmented } from "@/components/ui/Segmented";
import { Table, Td } from "@/components/ui/Table";
import { useApi } from "@/hooks/useApi";
import { useEmployees } from "@/hooks/useEmployees";
import { withQuery } from "@/lib/client";
import { currentMonthIST, formatDay, formatMonth, todayIST } from "@/lib/time";

type Type = "monthly" | "detailed" | "daily";
const TYPES: { value: Type; label: string; description: string }[] = [
  { value: "monthly", label: "Monthly totals", description: "One row per employee, for payroll. Working days leave out weekly offs, public holidays and days before joining; a half day counts as 0.5. Excel also includes the day-by-day log." },
  { value: "detailed", label: "Monthly log", description: "One row per employee per day, absences included." },
  { value: "daily", label: "Single day", description: "Everyone's status on one date." },
];
const PREVIEW_ROWS = 200;
const LONG = new Set(["Remark", "Extra Work"]);

interface Report {
  period: string;
  columns: string[];
  rows: Record<string, string | number>[];
  total: number;
}

export default function AdminReportsPage() {
  const employees = useEmployees();
  const [type, setType] = useState<Type>("monthly");
  const [date, setDate] = useState(() => todayIST());
  const [month, setMonth] = useState(() => currentMonthIST());
  const [userId, setUserId] = useState("");

  const params = { type, userId, ...(type === "daily" ? { date } : { month }) };
  const { data, error, loading, reload } = useApi<Report>(withQuery("/api/admin/reports", params));
  const exportUrl = (format: string) => withQuery("/api/admin/reports", { ...params, format });
  const period = data && (data.period.length === 7 ? formatMonth(data.period) : formatDay(data.period));

  const download =
    "inline-flex h-10 items-center gap-2 rounded-lg px-4 font-medium whitespace-nowrap transition-colors";

  return (
    <div className="space-y-6">
      <PageHeader title="Reports">
        <a href={exportUrl("csv")} download className={`${download} border border-line-strong bg-surface hover:bg-sunken`}>
          <FileText className="size-4" aria-hidden /> Download CSV
        </a>
        <a href={exportUrl("xlsx")} download className={`${download} bg-brand-solid text-white hover:bg-brand-hover`}>
          <FileSpreadsheet className="size-4" aria-hidden /> Download Excel
        </a>
      </PageHeader>

      <Card>
        <Segmented label="Report type" value={type} onChange={setType} options={TYPES} />
        <p className="mt-2 text-muted">{TYPES.find((t) => t.value === type)!.description}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
          {type === "daily" ? (
            <TextField label="Date" type="date" required value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          ) : (
            <TextField label="Month" type="month" required value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          )}
          <EmployeeSelect employees={employees} value={userId} onChange={setUserId} />
        </div>
      </Card>

      <Card
        title={data ? `${period}` : "Preview"}
        description={
          data
            ? data.total > PREVIEW_ROWS
              ? `First ${PREVIEW_ROWS} of ${data.total} rows. Downloads contain all of them.`
              : `${data.total} ${data.total === 1 ? "row" : "rows"}`
            : undefined
        }
        flush
      >
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : data.rows.length === 0 ? (
          <EmptyState title="Nothing recorded for this period" />
        ) : (
          <div className={loading ? "opacity-60 transition-opacity" : ""}>
            <Table head={data.columns}>
              {data.rows.slice(0, PREVIEW_ROWS).map((row, i) => (
                <tr key={i}>
                  {data.columns.map((column) => (
                    <Td
                      key={column}
                      className={`tabular-nums ${LONG.has(column) ? "max-w-64 truncate text-muted" : "whitespace-nowrap"}`}
                      title={LONG.has(column) ? String(row[column]) : undefined}
                    >
                      {column === "Status" ? <StatusBadge status={String(row[column])} /> : row[column] === "" ? "—" : row[column]}
                    </Td>
                  ))}
                </tr>
              ))}
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
