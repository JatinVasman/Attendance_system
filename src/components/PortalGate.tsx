import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell, ShellSkeleton } from "./AppShell";
import { getSession, publicUser, type Portal } from "@/lib/auth";
import { getPolicy } from "@/lib/settings";

interface Props {
  portal: Portal;
  children: React.ReactNode;
}

/** Verifies the session on the server before any page of a portal is rendered. */
export function PortalGate(props: Props) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Gate {...props} />
    </Suspense>
  );
}

async function Gate({ portal, children }: Props) {
  const session = await getSession(portal);
  if (!session) redirect(portal === "admin" ? "/admin/login" : "/login");
  const { officeName } = await getPolicy();
  return (
    <AppShell portal={portal} user={publicUser(session.user)} officeName={officeName}>
      {children}
    </AppShell>
  );
}
