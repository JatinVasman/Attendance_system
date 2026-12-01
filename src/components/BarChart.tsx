"use client";
import { useState } from "react";

export interface Bar {
  key: string;
  /** Axis label; leave empty to skip. */
  tick: string;
  value: number;
  /** Full description, used for the tooltip and for screen readers. */
  detail: string;
  /** Shaded to show the day was not expected to have data. */
  inactive?: boolean;
}

interface Props {
  bars: Bar[];
  max: number;
  label: string;
  target?: { value: number; label: string };
}

/** A single-series column chart. The whole column is the hover and focus target, not just the bar. */
export function BarChart({ bars, max, label, target }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const scale = Math.max(max, target?.value ?? 0, 1);
  const percent = (value: number) => `${(value / scale) * 100}%`;

  return (
    <figure aria-label={label} className="relative pt-9">
      {active !== null && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 z-10 rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-surface"
          style={{
            left: `${((active + 0.5) / bars.length) * 100}%`,
            transform: `translateX(-${((active + 0.5) / bars.length) * 100}%)`,
          }}
        >
          {bars[active].detail}
        </div>
      )}
      {target && (
        <p className="mb-2 flex items-center justify-end gap-2 text-xs text-faint">
          <span aria-hidden className="w-5 border-t border-dashed border-ink" />
          {target.label}
        </p>
      )}
      <div className="relative h-44 border-b border-line-strong">
        {target && (
          <div
            className="pointer-events-none absolute inset-x-0 z-[1] border-t border-dashed border-ink"
            style={{ bottom: percent(target.value) }}
          />
        )}
        <div className="flex h-full">
          {bars.map((bar, i) => (
            <div
              key={bar.key}
              role="img"
              tabIndex={0}
              aria-label={bar.detail}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className={`flex min-w-0 flex-1 items-end justify-center px-px ${bar.inactive ? "bg-sunken" : ""} ${
                active === i ? "bg-sunken" : ""
              }`}
            >
              {bar.value > 0 && (
                <div className="w-full max-w-6 rounded-t-sm bg-chart" style={{ height: percent(bar.value) }} />
              )}
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-1.5 flex text-center text-xs text-faint tabular-nums">
        {bars.map((bar) => (
          <span key={bar.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
            {bar.tick}
          </span>
        ))}
      </div>
    </figure>
  );
}
