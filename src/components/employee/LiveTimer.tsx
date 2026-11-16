"use client";
import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface LiveTimerProps {
  checkInTime: string | Date;
  className?: string;
}

export function LiveTimer({ checkInTime, className = "" }: LiveTimerProps) {
  const [elapsed, setElapsed] = useState({ hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const startTime = new Date(checkInTime).getTime();

    const updateTimer = () => {
      const now = Date.now();
      const diffMs = Math.max(0, now - startTime);
      const totalSeconds = Math.floor(diffMs / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      setElapsed({ hours, minutes, seconds });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [checkInTime]);

  const pad = (n: number) => n.toString().padStart(2, "0");

  return (
    <div className={`inline-flex items-center gap-2 font-mono text-sm tracking-tight ${className}`}>
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
      </span>
      <Clock className="w-4 h-4 text-emerald-600 inline" />
      <span className="tabular-nums font-semibold text-emerald-700">
        {pad(elapsed.hours)}h {pad(elapsed.minutes)}m {pad(elapsed.seconds)}s
      </span>
    </div>
  );
}
