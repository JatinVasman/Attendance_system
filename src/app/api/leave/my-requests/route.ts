import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, ok } from "@/lib/http";

export const GET = handler(async () => {
  const { user } = await requireEmployee();
  const leaves = await prisma.leaveRequest.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { reviewedBy: { select: { name: true } } },
  });
  return ok({ leaves });
});
