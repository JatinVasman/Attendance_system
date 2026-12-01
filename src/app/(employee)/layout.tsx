import { PortalGate } from "@/components/PortalGate";

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  return <PortalGate portal="employee">{children}</PortalGate>;
}
