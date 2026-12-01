"use client";
import React, { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const CONTROL =
  "w-full rounded-lg border border-line-strong bg-surface text-ink placeholder:text-faint transition-colors hover:border-faint focus:border-brand-solid focus:outline-2 focus:-outline-offset-1 focus:outline-brand-solid disabled:cursor-not-allowed disabled:bg-sunken disabled:text-muted";
const SINGLE = `${CONTROL} h-10 px-3`;

interface FieldProps {
  label: string;
  hint?: React.ReactNode;
  className?: string;
}

function Field({
  label,
  hint,
  className = "",
  children,
}: FieldProps & { children: (ids: { id: string; "aria-describedby"?: string }) => React.ReactNode }) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children({ id, "aria-describedby": hint ? hintId : undefined })}
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-faint">
          {hint}
        </p>
      )}
    </div>
  );
}

type Props<T> = FieldProps & Omit<T, "id" | "className">;

export function TextField({ label, hint, className, ...props }: Props<React.InputHTMLAttributes<HTMLInputElement>>) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(ids) => <input {...ids} className={SINGLE} {...props} />}
    </Field>
  );
}

export function SelectField({ label, hint, className, ...props }: Props<React.SelectHTMLAttributes<HTMLSelectElement>>) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(ids) => <select {...ids} className={SINGLE} {...props} />}
    </Field>
  );
}

export function TextAreaField({
  label,
  hint,
  className,
  ...props
}: Props<React.TextareaHTMLAttributes<HTMLTextAreaElement>>) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(ids) => <textarea {...ids} className={`${CONTROL} min-h-20 resize-y px-3 py-2.5`} {...props} />}
    </Field>
  );
}

export function PasswordField({ label, hint, className, ...props }: Props<React.InputHTMLAttributes<HTMLInputElement>>) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} hint={hint} className={className}>
      {(ids) => (
        <div className="relative">
          <input {...ids} {...props} type={visible ? "text" : "password"} className={`${SINGLE} pr-11`} />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-faint hover:text-ink"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  );
}

export function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-line p-3.5">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-faint">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line-strong transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-brand-solid peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-solid"
      />
    </label>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-bad-soft px-3.5 py-2.5 text-sm text-bad">
      {message}
    </p>
  );
}
