import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok } from "@/lib/http";

/** Every employee, unpaginated and minimal, for filter and form dropdowns. */
export const GET = handler(async () => {
  await requireAdmin();
  const employees = await prisma.user.findMany({
    where: { role: "EMPLOYEE" },
    select: { id: true, employeeCode: true, name: true, isActive: true },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
  return ok({ employees });
});
