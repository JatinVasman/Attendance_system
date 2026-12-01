import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "./Button";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </header>
  );
}

export function Card({
  title,
  description,
  action,
  flush = false,
  className = "",
  children,
}: {
  title?: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  /** Let the content (a table, a list) run to the card's edges. */
  flush?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-line bg-surface ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-faint">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "" : title ? "px-5 pb-5" : "p-5"}>{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  note,
  tone = "text-ink",
}: {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className="px-5 py-4">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${tone}`}>{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-faint">{note}</dd>}
    </div>
  );
}

/** One strip of related figures, divided by hairlines at any column count. */
export function StatStrip({ columns = 4, children }: { columns?: 2 | 4; children: React.ReactNode }) {
  return (
    <dl
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line *:bg-surface ${
        columns === 4 ? "md:grid-cols-4" : ""
      }`}
    >
      {children}
    </dl>
  );
}

export function Notice({
  tone = "warn",
  children,
  action,
}: {
  tone?: "warn" | "bad" | "info";
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const color = { warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", info: "bg-info-soft text-info" }[tone];
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 ${color}`}>
      <p className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{children}</span>
      </p>
      {action}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="font-medium text-muted">{title}</p>
      {children && <p className="mt-1 text-xs text-faint">{children}</p>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="px-5 py-12 text-center">
      <p className="font-medium">{message}</p>
      <Button className="mt-4" onClick={onRetry} icon={<RefreshCw className="size-4" aria-hidden />}>
        Try again
      </Button>
    </div>
  );
}

export function Skeleton({ className = "h-40" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-2xl bg-line ${className}`} />;
}

export function LoadingRows({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 px-5 py-4">
          <div className="h-4 w-36 animate-pulse rounded bg-line" />
          <div className="h-4 flex-1 animate-pulse rounded bg-sunken" />
          <div className="h-4 w-20 animate-pulse rounded bg-line" />
        </div>
      ))}
    </div>
  );
}

export function RefreshButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <Button
      onClick={onClick}
      disabled={loading}
      icon={<RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} aria-hidden />}
    >
      Refresh
    </Button>
  );
}
