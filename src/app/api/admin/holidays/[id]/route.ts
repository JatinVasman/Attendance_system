import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok } from "@/lib/http";

export const DELETE = handler<RouteContext<"/api/admin/holidays/[id]">>(async (_req, { params }) => {
  const { user: admin } = await requireAdmin();
  const { id } = await params;
  const holiday = await prisma.holiday.findUnique({ where: { id } });
  if (!holiday) throw new HttpError(404, "Holiday not found");

  await prisma.holiday.delete({ where: { id } });
  await logAudit({
    actorId: admin.id,
    action: "DELETE_HOLIDAY",
    targetId: id,
    oldValue: { date: holiday.date, name: holiday.name, type: holiday.type },
  });
  return ok({ message: "Holiday deleted" });
});
