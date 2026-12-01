"use client";
import { useState } from "react";
import { MonthView, MonthViewSwitch, type MonthViewMode } from "@/components/attendance/MonthView";
import type { MonthData } from "@/components/attendance/types";
import { EmployeeSelect } from "@/components/EmployeeSelect";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui/Layout";
import { MonthStepper } from "@/components/ui/MonthStepper";
import { useApi } from "@/hooks/useApi";
import type { EmployeeOption } from "@/hooks/useEmployees";
import { withQuery } from "@/lib/client";
import { currentMonthIST } from "@/lib/time";

export default function AdminCalendarPage() {
  const [month, setMonth] = useState(() => currentMonthIST());
  const [view, setView] = useState<MonthViewMode>("calendar");
  const [chosen, setChosen] = useState("");
  const options = useApi<{ employees: EmployeeOption[] }>("/api/admin/employees/options");

  const employees = options.data?.employees ?? [];
  const userId = chosen || employees[0]?.id;

  return (
    <div className="space-y-6">
      <PageHeader title="Calendar" description="One employee's month, as they see it">
        <MonthStepper month={month} onChange={setMonth} />
        <MonthViewSwitch value={view} onChange={setView} />
      </PageHeader>

      {options.error ? (
        <Card flush><ErrorState message={options.error} onRetry={options.reload} /></Card>
      ) : !options.data ? (
        <Skeleton className="h-96" />
      ) : !userId ? (
        <Card flush><EmptyState title="No employees yet">Add people first to see their attendance here.</EmptyState></Card>
      ) : (
        <>
          <EmployeeSelect
            className="max-w-xs"
            employees={employees}
            value={userId}
            onChange={setChosen}
            placeholder="Choose an employee"
          />
          <EmployeeMonth userId={userId} month={month} view={view} />
        </>
      )}
    </div>
  );
}

function EmployeeMonth({ userId, month, view }: { userId: string; month: string; view: MonthViewMode }) {
  const { data, error, reload } = useApi<MonthData & { user: { id: string } }>(
    withQuery("/api/admin/attendance/month", { userId, month })
  );
  if (error) return <Card flush><ErrorState message={error} onRetry={reload} /></Card>;
  // Never show one employee's month under another's name while the next one loads.
  if (data?.month !== month || data.user.id !== userId) {
    return (
      <>
        <Skeleton className="h-24" />
        <Skeleton className="h-96" />
      </>
    );
  }
  return <MonthView data={data} view={view} missingHint="Add it on the Attendance page." />;
}
