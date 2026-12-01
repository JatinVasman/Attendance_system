"use client";
import { useState } from "react";
import Link from "next/link";
import { Building2, Shield } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormError, PasswordField, TextField } from "@/components/ui/Field";
import { useAction } from "@/hooks/useAction";
import type { Portal, PublicUser } from "@/lib/auth";
import { api, hardNavigate } from "@/lib/client";

const COPY = {
  employee: {
    icon: Building2,
    title: "Sign in",
    subtitle: "Clock in, log your work and request leave",
    idLabel: "Employee ID",
    placeholder: "EMP001",
    other: { prompt: "Administrator?", label: "Admin sign-in", href: "/admin/login" },
  },
  admin: {
    icon: Shield,
    title: "Admin sign-in",
    subtitle: "Manage attendance, leave and reports",
    idLabel: "Admin ID",
    placeholder: "ADMIN001",
    other: { prompt: "Not an administrator?", label: "Employee sign-in", href: "/login" },
  },
} satisfies Record<Portal, unknown>;

export function LoginForm({ portal }: { portal: Portal }) {
  const [employeeCode, setEmployeeCode] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const { pending, error, run } = useAction();
  const copy = COPY[portal];
  const Icon = copy.icon;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { user } = await api<{ user: PublicUser }>("/api/auth/login", {
        method: "POST",
        body: { employeeCode, password, portal },
      });
      setDone(true);
      hardNavigate(user.role === "ADMIN" ? "/admin/dashboard" : "/dashboard");
    });
  };

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-solid text-white">
            <Icon className="size-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">{copy.title}</h1>
          <p className="mt-1 text-muted">{copy.subtitle}</p>
        </div>

        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-surface p-5">
          <FormError message={error} />
          <TextField
            label={copy.idLabel}
            placeholder={copy.placeholder}
            value={employeeCode}
            onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
            autoComplete="username"
            autoCapitalize="characters"
            spellCheck={false}
            required
          />
          <PasswordField
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <Button type="submit" variant="primary" className="w-full" loading={pending || done}>
            Sign in
          </Button>
        </form>

        <p className="mt-5 text-muted">
          {copy.other.prompt}{" "}
          <Link href={copy.other.href} className="font-medium text-brand underline-offset-4 hover:underline">
            {copy.other.label}
          </Link>
        </p>
      </div>
    </main>
  );
}
