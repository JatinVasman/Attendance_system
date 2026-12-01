import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canEditEntry, ENTRY_WINDOW_DAYS } from "@/lib/entries";
import { handler, HttpError, ok, parseBody } from "@/lib/http";
import { checkedTimes, sessionFields, sessionSelect } from "@/lib/work-session-store";

type Context = RouteContext<"/api/work-sessions/[id]">;

/** Looks only among the employee's own entries, so other people's are simply not found. */
async function findEditable(id: string, userId: string) {
  const session = await prisma.workSession.findFirst({ where: { id, userId } });
  if (!session) throw new HttpError(404, "Entry not found");
  if (!canEditEntry(session.date)) {
    throw new HttpError(400, `Entries older than ${ENTRY_WINDOW_DAYS} days can no longer be changed`);
  }
  return session;
}

export const PATCH = handler<Context>(async (req, { params }) => {
  const { user } = await requireEmployee();
  const { id } = await params;
  const { start, end, description } = await parseBody(req, z.object(sessionFields));
  const existing = await findEditable(id, user.id);
  const session = await prisma.$transaction(async (tx) => {
    const times = await checkedTimes(tx, {
      userId: user.id,
      date: existing.date,
      start,
      end,
      existing,
    });
    return tx.workSession.update({ where: { id }, data: { description, ...times }, select: sessionSelect });
  });
  return ok({ session });
});

export const DELETE = handler<Context>(async (_req, { params }) => {
  const { user } = await requireEmployee();
  const { id } = await params;
  await findEditable(id, user.id);
  await prisma.workSession.delete({ where: { id } });
  return ok({ message: "Entry deleted" });
});
