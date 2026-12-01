"use client";
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { IconButton } from "./Button";

type Kind = "success" | "error";
interface Toast {
  id: number;
  kind: Kind;
  message: string;
}
interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const value = useMemo<ToastApi>(() => {
    const add = (kind: Kind, message: string) => {
      const id = nextId.current++;
      setToasts((all) => [...all.slice(-2), { id, kind, message }]);
      setTimeout(() => dismiss(id), kind === "error" ? 8000 : 4000);
    };
    return {
      success: (message) => add("success", message),
      error: (message) => add("error", message),
    };
  }, [dismiss]);

  return (
    <ToastContext value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:items-end"
      >
        {toasts.map(({ id, kind, message }) => (
          <div
            key={id}
            role={kind === "error" ? "alert" : "status"}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-line bg-surface py-2 pr-2 pl-4 shadow-lg"
          >
            {kind === "success" ? (
              <CheckCircle2 className="size-5 shrink-0 text-ok" aria-hidden />
            ) : (
              <AlertCircle className="size-5 shrink-0 text-bad" aria-hidden />
            )}
            <p className="flex-1">{message}</p>
            <IconButton label="Dismiss" onClick={() => dismiss(id)}>
              <X className="size-4" />
            </IconButton>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
