"use client";
import { useEffect, useState } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { usePathname, useRouter } from "next/navigation";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/admin/login";

  const [authorized, setAuthorized] = useState<boolean>(isLoginPage);
  const [checking, setChecking] = useState<boolean>(!isLoginPage);

  useEffect(() => {
    if (isLoginPage) {
      setAuthorized(true);
      setChecking(false);
      return;
    }

    let isMounted = true;
    async function verifyAdmin() {
      try {
        const res = await fetch("/api/admin/me");
        if (!res.ok) {
          if (isMounted) router.replace("/admin/login");
          return;
        }
        const data = await res.json();
        if (data.success && data.data?.user?.role === "ADMIN") {
          if (isMounted) {
            setAuthorized(true);
            setChecking(false);
          }
        } else {
          if (isMounted) router.replace("/admin/login");
        }
      } catch {
        if (isMounted) router.replace("/admin/login");
      }
    }

    verifyAdmin();

    return () => {
      isMounted = false;
    };
  }, [isLoginPage, router, pathname]);

  if (isLoginPage) {
    return <main className="min-h-screen bg-gray-50">{children}</main>;
  }

  if (checking) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-gray-500">Checking admin authorization...</p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return null;
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto bg-gray-50">
        {children}
      </main>
    </div>
  );
}
