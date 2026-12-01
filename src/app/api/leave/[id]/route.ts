import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok } from "@/lib/http";

export const DELETE = handler<RouteContext<"/api/leave/[id]">>(async (_req, { params }) => {
  const { user } = await requireEmployee();
  const { id } = await params;
  const leave = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!leave) throw new HttpError(404, "Leave request not found");
  if (leave.userId !== user.id) throw new HttpError(403, "Forbidden");

  const { count } = await prisma.leaveRequest.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  if (count === 0) throw new HttpError(409, "Only pending requests can be cancelled");
  return ok({ message: "Leave cancelled" });
});
