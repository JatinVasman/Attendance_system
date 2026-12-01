"use client";
import { useState } from "react";
import { MonthView, MonthViewSwitch, type MonthViewMode } from "@/components/attendance/MonthView";
import type { MonthData } from "@/components/attendance/types";
import { Card, ErrorState, PageHeader, Skeleton } from "@/components/ui/Layout";
import { MonthStepper } from "@/components/ui/MonthStepper";
import { useApi } from "@/hooks/useApi";
import { currentMonthIST } from "@/lib/time";

export default function MyAttendancePage() {
  const [month, setMonth] = useState(() => currentMonthIST());
  const [view, setView] = useState<MonthViewMode>("calendar");
  const { data, error, reload } = useApi<MonthData>(`/api/attendance/month?month=${month}`);

  return (
    <div className="space-y-6">
      <PageHeader title="My attendance">
        <MonthStepper month={month} onChange={setMonth} />
        <MonthViewSwitch value={view} onChange={setView} />
      </PageHeader>
      {error ? (
        <Card flush><ErrorState message={error} onRetry={reload} /></Card>
      ) : data?.month === month ? (
        <MonthView data={data} view={view} missingHint="Ask an administrator to correct this day." />
      ) : (
        <>
          <Skeleton className="h-24" />
          <Skeleton className="h-96" />
        </>
      )}
    </div>
  );
}
