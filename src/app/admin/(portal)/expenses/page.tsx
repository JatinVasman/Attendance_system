"use client";
import { useState } from "react";
import { EmployeeSelect } from "@/components/EmployeeSelect";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, Stat, StatStrip } from "@/components/ui/Layout";
import { MonthStepper } from "@/components/ui/MonthStepper";
import { Pagination } from "@/components/ui/Pagination";
import { Person, Table, Td } from "@/components/ui/Table";
import { useApi } from "@/hooks/useApi";
import { useEmployees } from "@/hooks/useEmployees";
import { withQuery } from "@/lib/client";
import { formatRupees } from "@/lib/expenses";
import { currentMonthIST, formatDay, formatMonth } from "@/lib/time";

interface PersonRef {
  id: string;
  name: string;
  employeeCode: string;
}

interface MonthExpenses {
  month: string;
  expenses: { id: string; date: string; amountPaise: number; description: string; user: PersonRef }[];
  people: { user: PersonRef; days: number; totalPaise: number }[];
  totalPaise: number;
  page: number;
  total: number;
  totalPages: number;
}

export default function AdminExpensesPage() {
  const employees = useEmployees();
  const [month, setMonth] = useState(() => currentMonthIST());
  const [userId, setUserId] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<MonthExpenses>(
    withQuery("/api/admin/expenses", { month, userId, page, limit: 20 })
  );
  const ready = data?.month === month ? data : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Travel expenses" description="Daily travel costs entered by employees">
        <MonthStepper
          month={month}
          onChange={(next) => {
            setMonth(next);
            setPage(1);
          }}
        />
      </PageHeader>
      <EmployeeSelect
        className="max-w-xs"
        employees={employees}
        value={userId}
        onChange={(id) => {
          setUserId(id);
          setPage(1);
        }}
      />

      {error ? (
        <Card flush><ErrorState message={error} onRetry={reload} /></Card>
      ) : !ready ? (
        <>
          <Skeleton className="h-24" />
          <Skeleton className="h-72" />
        </>
      ) : (
        <div className={`space-y-6 ${loading ? "opacity-60 transition-opacity" : ""}`}>
          <StatStrip columns={2}>
            <Stat label="Total" value={formatRupees(ready.totalPaise)} note={formatMonth(month)} />
            <Stat label="Employees with expenses" value={ready.people.length} note={`${ready.total} daily ${ready.total === 1 ? "entry" : "entries"}`} />
          </StatStrip>

          {ready.total === 0 ? (
            <Card flush><EmptyState title={`No travel expenses in ${formatMonth(month)}`} /></Card>
          ) : (
            <>
              <Card title="Total by employee" description="Also included in the monthly totals report" flush>
                <ul className="divide-y divide-line border-t border-line">
                  {ready.people.map(({ user, days, totalPaise }) => (
                    <li key={user.id} className="flex items-center justify-between gap-4 px-5 py-3">
                      <Person name={user.name} code={user.employeeCode} />
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{formatRupees(totalPaise)}</p>
                        <p className="text-xs text-faint">{days} {days === 1 ? "day" : "days"}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card title="Daily entries" flush>
                <Table head={["Date", "Employee", "Amount", "Description"]}>
                  {ready.expenses.map((expense) => (
                    <tr key={expense.id}>
                      <Td className="whitespace-nowrap">
                        {formatDay(expense.date, { weekday: "short", day: "numeric", month: "short" })}
                      </Td>
                      <Td><Person name={expense.user.name} code={expense.user.employeeCode} /></Td>
                      <Td className="font-medium tabular-nums whitespace-nowrap">{formatRupees(expense.amountPaise)}</Td>
                      <Td className="w-full min-w-48 break-words text-muted">{expense.description}</Td>
                    </tr>
                  ))}
                </Table>
                <Pagination {...ready} onChange={setPage} />
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}
