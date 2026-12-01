"use client";
import { Fragment, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { SelectField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/Layout";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";
import { withQuery } from "@/lib/client";
import { formatInstantDay, formatTime } from "@/lib/time";

interface Log {
  id: string;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  reason: string | null;
  createdAt: string;
  actor: { name: string; employeeCode: string };
}

interface List {
  logs: Log[];
  page: number;
  total: number;
  totalPages: number;
}

const actionLabel = (action: string) => {
  const words = action.toLowerCase().replaceAll("_", " ");
  return words[0].toUpperCase() + words.slice(1);
};

type Fields = Record<string, unknown>;
const HIDDEN = new Set(["id", "userId", "createdAt", "updatedAt", "remarkUpdatedAt", "reason"]);

function parse(json: string | null): Fields {
  try {
    const value = json ? JSON.parse(json) : {};
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

function show(value: unknown): string {
  if (value === null || value === undefined || value === "") return "empty";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value)) {
    return `${formatInstantDay(value)}, ${formatTime(value)}`;
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/** Only the fields that differ; for new or deleted things, everything on record. */
function Changes({ log }: { log: Log }) {
  const before = parse(log.oldValue);
  const after = parse(log.newValue);
  const isEdit = log.oldValue !== null && log.newValue !== null;
  const keys = Object.keys(log.newValue !== null ? after : before).filter(
    (key) => !HIDDEN.has(key) && (!isEdit || !(key in before) || show(before[key]) !== show(after[key]))
  );
  if (keys.length === 0) return null;

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      {keys.map((key) => (
        <Fragment key={key}>
          <dt className="text-faint">{key}</dt>
          <dd className="min-w-0 break-words">
            {isEdit && key in before && <span className="text-muted line-through">{show(before[key])}</span>}
            {isEdit && key in before && " → "}
            {show(log.newValue !== null ? after[key] : before[key])}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

export default function AdminAuditLogPage() {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<List>(withQuery("/api/admin/audit-logs", { action, page, limit: 20 }));

  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="Every change made by an administrator">
        <SelectField
          label="Action"
          className="w-full sm:w-56"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All actions</option>
          {AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>{actionLabel(a)}</option>
          ))}
        </SelectField>
      </PageHeader>

      <Card flush>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : data.logs.length === 0 ? (
          <EmptyState title="No entries" />
        ) : (
          <ul className="divide-y divide-line">
            {data.logs.map((log) => (
              <li key={log.id} className="grid gap-2 px-5 py-4 md:grid-cols-[13rem_1fr] md:gap-6">
                <div>
                  <p className="font-medium">{log.actor.name}</p>
                  <p className="text-xs text-faint tabular-nums">
                    {formatInstantDay(log.createdAt)}, {formatTime(log.createdAt)}
                  </p>
                </div>
                <div className="min-w-0 space-y-2">
                  <p className="flex flex-wrap items-center gap-2">
                    <Badge>{actionLabel(log.action)}</Badge>
                    {log.reason && <span>{log.reason}</span>}
                  </p>
                  <Changes log={log} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination {...data} onChange={setPage} />}
      </Card>
    </div>
  );
}
