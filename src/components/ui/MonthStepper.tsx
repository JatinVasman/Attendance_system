"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "./Button";
import { currentMonthIST, formatMonth, shiftMonth } from "@/lib/time";

export function MonthStepper({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="flex items-center rounded-lg border border-line-strong bg-surface">
      <IconButton label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft className="size-4" />
      </IconButton>
      <span className="min-w-36 text-center font-medium" aria-live="polite">
        {formatMonth(month)}
      </span>
      <IconButton
        label="Next month"
        onClick={() => onChange(shiftMonth(month, 1))}
        disabled={month >= shiftMonth(currentMonthIST(), 3)}
      >
        <ChevronRight className="size-4" />
      </IconButton>
    </div>
  );
}
