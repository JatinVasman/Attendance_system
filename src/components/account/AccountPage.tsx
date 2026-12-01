"use client";
import { useState } from "react";
import { useShell } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { FormError, PasswordField } from "@/components/ui/Field";
import { Card, Notice, PageHeader } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { api } from "@/lib/client";

const EMPTY = { current: "", next: "", confirm: "" };

export function AccountPage() {
  const { user, portal, passwordChanged } = useShell();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const { pending, error, setError, run } = useAction();

  const field = (key: keyof typeof EMPTY) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value })),
    required: true,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.next !== form.confirm) {
      setError("The new passwords do not match");
      return;
    }
    const saved = await run(() =>
      api("/api/auth/change-password", {
        method: "POST",
        body: { portal, currentPassword: form.current, newPassword: form.next },
      })
    );
    if (saved) {
      setForm(EMPTY);
      passwordChanged();
      toast.success("Password changed. Other devices have been signed out.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Account" />
      {user.mustChangePassword && (
        <Notice>You signed in with a temporary password. Choose your own to continue.</Notice>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_2fr]">
        <Card title="Your details">
          <dl className="space-y-3">
            {[
              ["Name", user.name],
              ["ID", user.employeeCode],
              ["Role", user.role === "ADMIN" ? "Administrator" : "Employee"],
            ].map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4">
                <dt className="text-muted">{term}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 border-t border-line pt-4 text-xs text-faint">
            To correct your name or ID, contact an administrator.
          </p>
        </Card>

        <Card title="Change password">
          <form onSubmit={submit} className="max-w-md space-y-4">
            <FormError message={error} />
            <PasswordField label="Current password" autoComplete="current-password" {...field("current")} />
            <PasswordField
              label="New password"
              hint="At least 8 characters"
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              {...field("next")}
            />
            <PasswordField label="Repeat new password" autoComplete="new-password" {...field("confirm")} />
            <Button type="submit" variant="primary" loading={pending}>
              Change password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
