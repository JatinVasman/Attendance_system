import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  const { id } = await params;
  const leave = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!leave) return apiError("Leave request not found", 404);
  if (leave.userId !== session.user.id) return apiError("Forbidden", 403);
  if (leave.status !== "PENDING") return apiError("Only pending leaves can be cancelled");

  await prisma.leaveRequest.update({ where: { id }, data: { status: "CANCELLED" } });
  return apiSuccess({ message: "Leave cancelled" });
}
