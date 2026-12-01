import { z } from "zod";
import { findOpenShift } from "@/lib/attendance";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, isUniqueViolation, ok, parseBody } from "@/lib/http";
import { descriptionField, stopTimer } from "@/lib/work-session-store";

const select = { startedAt: true, description: true } as const;

export const GET = handler(async () => {
  const { user } = await requireEmployee();
  const [timer, shift] = await Promise.all([
    prisma.workTimer.findUnique({ where: { userId: user.id }, select }),
    findOpenShift(user.id, new Date()),
  ]);
  return ok({ timer, checkedIn: shift !== null });
});

/** Start. */
export const POST = handler(async (req) => {
  const { user } = await requireEmployee();
  const { description } = await parseBody(req, z.object({ description: descriptionField }));
  const now = new Date();
  if (await findOpenShift(user.id, now)) {
    throw new HttpError(409, "You are checked in, so this time already counts. Check out first.");
  }
  try {
    const timer = await prisma.workTimer.create({ data: { userId: user.id, startedAt: now, description }, select });
    return ok({ timer }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "Your timer is already running");
    throw error;
  }
});

/** Stop. */
export const DELETE = handler(async () => {
  const { user } = await requireEmployee();
  const result = await stopTimer(user.id, new Date());
  if (!result) throw new HttpError(409, "No timer is running");
  return ok(result);
});
