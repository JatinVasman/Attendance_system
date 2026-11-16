import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifyPassword, hashPassword } from "@/lib/password";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});

export async function POST(req: Request) {
  let session;
  try {
    session = await requireAuth();
  } catch {
    return apiUnauthorized();
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request");
  }

  const result = schema.safeParse(body);
  if (!result.success) return apiError("New password must be at least 8 characters");

  const { currentPassword, newPassword } = result.data;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return apiUnauthorized();

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) return apiError("Current password is incorrect");

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: false },
  });

  return apiSuccess({ message: "Password changed successfully" });
}
