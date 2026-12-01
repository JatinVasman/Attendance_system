import { z } from "zod";
import { requireAdmin, requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok, parseBody, passwordSchema } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";
import { hitRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  portal: z.enum(["employee", "admin"]).default("employee"),
  currentPassword: z.string().min(1, "Enter your current password").max(200),
  newPassword: passwordSchema,
});

export const POST = handler(async (req) => {
  const { portal, currentPassword, newPassword } = await parseBody(req, schema);
  const require = portal === "admin" ? requireAdmin : requireEmployee;
  const { id: sessionId, user } = await require({ allowTemporaryPassword: true });

  if (hitRateLimit(`password:${user.id}`, 10, 15 * 60_000)) {
    throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.");
  }
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new HttpError(400, "Current password is incorrect");
  }
  if (currentPassword === newPassword) {
    throw new HttpError(400, "Choose a password different from your current one");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
    }),
    // Anyone else signed in with the old password is signed out.
    prisma.session.deleteMany({ where: { userId: user.id, id: { not: sessionId } } }),
  ]);
  return ok({ message: "Password changed" });
});
