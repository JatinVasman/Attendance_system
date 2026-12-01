"use client";
import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { Button, IconButton } from "./Button";
import { FormError } from "./Field";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** While true the dialog cannot be dismissed. */
  busy?: boolean;
}

/** Native <dialog>: focus trapping, Escape and background inertness come from the browser. */
export function Modal({ open, onClose, title, children, busy = false }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Start in the form rather than on the close button.
      dialog.querySelector<HTMLElement>("form :is(input, select, textarea)")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current && !busy) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl"
    >
      {open && (
        <div>
          <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-surface py-3 pr-3 pl-5">
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            <IconButton label="Close" onClick={onClose} disabled={busy}>
              <X className="size-5" />
            </IconButton>
          </header>
          <div className="p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function ModalActions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2.5 pt-2">{children}</div>;
}

interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  confirmLabel: string;
  tone?: "primary" | "danger";
  pending?: boolean;
  error?: string | null;
  children: React.ReactNode;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  confirmLabel,
  tone = "danger",
  pending = false,
  error = null,
  children,
}: ConfirmProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} busy={pending}>
      <div className="space-y-4">
        <div className="text-muted">{children}</div>
        <FormError message={error} />
        <ModalActions>
          <Button onClick={onClose} disabled={pending}>
            Keep as is
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={pending}>
            {confirmLabel}
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
}
