import { PortalGate } from "@/components/PortalGate";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <PortalGate portal="admin">{children}</PortalGate>;
}
