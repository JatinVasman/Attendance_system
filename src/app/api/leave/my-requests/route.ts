import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiSuccess, apiUnauthorized } from "@/lib/response";

export async function GET() {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  const leaves = await prisma.leaveRequest.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: { reviewedBy: { select: { name: true } } },
  });

  return apiSuccess({ leaves });
}
