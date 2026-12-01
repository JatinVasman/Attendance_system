"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  Bus,
  CalendarCheck2,
  CalendarOff,
  Clock,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Palmtree,
  Settings,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { PublicUser, Portal } from "@/lib/auth";
import { api, errorMessage, hardNavigate } from "@/lib/client";

const NAV = {
  employee: [
    { href: "/dashboard", label: "Today", icon: LayoutDashboard },
    { href: "/attendance", label: "My attendance", icon: CalendarCheck2 },
    { href: "/remarks", label: "Work remarks", icon: FileText },
    { href: "/leave", label: "Leave", icon: CalendarOff },
    { href: "/extra-hours", label: "Extra hours", icon: Moon },
    { href: "/expenses", label: "Travel expenses", icon: Bus },
    { href: "/my-reports", label: "My hours", icon: BarChart3 },
    { href: "/profile", label: "Account", icon: UserCircle },
  ],
  admin: [
    { href: "/admin/dashboard", label: "Today", icon: LayoutDashboard },
    { href: "/admin/attendance", label: "Attendance", icon: Clock },
    { href: "/admin/calendar", label: "Calendar", icon: CalendarCheck2 },
    { href: "/admin/leaves", label: "Leave requests", icon: CalendarOff },
    { href: "/admin/employees", label: "People", icon: Users },
    { href: "/admin/remarks", label: "Work remarks", icon: FileText },
    { href: "/admin/expenses", label: "Travel expenses", icon: Bus },
    { href: "/admin/reports", label: "Reports", icon: BarChart3 },
    { href: "/admin/holidays", label: "Holidays", icon: Palmtree },
    { href: "/admin/audit-logs", label: "Audit log", icon: History },
    { href: "/admin/settings", label: "Settings", icon: Settings },
    { href: "/admin/account", label: "Account", icon: UserCircle },
  ],
} satisfies Record<Portal, unknown>;

const ACCOUNT_PATH: Record<Portal, string> = { employee: "/profile", admin: "/admin/account" };
const LOGIN_PATH: Record<Portal, string> = { employee: "/login", admin: "/admin/login" };

interface ShellContext {
  user: PublicUser;
  portal: Portal;
  /** Call after the user replaces a temporary password. */
  passwordChanged: () => void;
}
const Context = createContext<ShellContext | null>(null);

export function useShell(): ShellContext {
  const value = useContext(Context);
  if (!value) throw new Error("useShell must be used inside AppShell");
  return value;
}

export function AppShell({
  portal,
  user: initialUser,
  officeName,
  children,
}: {
  portal: Portal;
  user: PublicUser;
  officeName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [user, setUser] = useState(initialUser);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const accountPath = ACCOUNT_PATH[portal];
  const locked = user.mustChangePassword;

  // The API refuses everything else until a temporary password is replaced.
  useEffect(() => {
    if (locked && pathname !== accountPath) router.replace(accountPath);
  }, [locked, pathname, accountPath, router]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await api(`/api/auth/logout?portal=${portal}`, { method: "POST" });
      hardNavigate(LOGIN_PATH[portal]);
    } catch (error) {
      toast.error(errorMessage(error));
      setSigningOut(false);
    }
  };

  const items = locked ? NAV[portal].filter((item) => item.href === accountPath) : NAV[portal];

  return (
    <Context
      value={{ user, portal, passwordChanged: () => setUser((u) => ({ ...u, mustChangePassword: false })) }}
    >
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-brand-solid px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-surface px-4 py-2 lg:hidden">
          <IconButton label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu className="size-5" />
          </IconButton>
          <span className="truncate font-semibold">{officeName}</span>
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">
          {locked && pathname !== accountPath ? null : children}
        </main>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-surface transition-transform lg:visible lg:translate-x-0 ${
          menuOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 px-4 py-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-solid text-white">
            <Building2 className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{officeName}</p>
            <p className="text-xs text-faint">{portal === "admin" ? "Administration" : "Employee portal"}</p>
          </div>
          <IconButton label="Close menu" className="lg:hidden" onClick={() => setMenuOpen(false)}>
            <X className="size-5" />
          </IconButton>
        </div>

        <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              aria-current={pathname === href ? "page" : undefined}
              className="flex h-10 items-center gap-3 rounded-lg px-3 font-medium text-muted transition-colors hover:bg-sunken hover:text-ink aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand"
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          <div className="px-3 pb-2">
            <p className="truncate font-medium">{user.name}</p>
            <p className="text-xs text-faint">{user.employeeCode}</p>
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start px-3"
            onClick={signOut}
            loading={signingOut}
            icon={<LogOut className="size-4" aria-hidden />}
          >
            Sign out
          </Button>
        </div>
      </aside>
    </Context>
  );
}

export function ShellSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-dvh">
      <div className="hidden w-60 border-r border-line bg-surface lg:block" />
      <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-line" />
        <div className="h-28 animate-pulse rounded-2xl bg-line" />
        <div className="h-80 animate-pulse rounded-2xl bg-line" />
      </div>
    </div>
  );
}
