import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./db";
import { HttpError } from "./http";
import { MAX_SHIFT_HOURS } from "./policy";
import { istDateOf, minutesBetween } from "./time";
import { MAX_SESSION_HOURS, sessionTimes } from "./work-sessions";

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time");

export const descriptionField = z
  .string()
  .trim()
  .min(1, "Describe the work")
  .max(300, "Description is limited to 300 characters");

export const sessionFields = { start: clock, end: clock, description: descriptionField };

/** Forms work in whole minutes. Keep a timer's exact seconds when its minute was not changed. */
function keepSeconds(entered: string, stored?: Date): Date {
  return stored && stored.toISOString().slice(0, 16) === entered.slice(0, 16) ? stored : new Date(entered);
}

export const sessionSelect = { id: true, date: true, startAt: true, endAt: true, description: true } as const;

/** Validates a session and makes sure the same time is not counted twice. */
export async function checkedTimes(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    date: string;
    start: string;
    end: string;
    /** The entry being edited. */
    existing?: { id: string; startAt: Date; endAt: Date };
  }
) {
  const { userId, date, start, end, existing } = input;
  const times = sessionTimes(date, start, end);
  const startAt = keepSeconds(times.startAt, existing?.startAt);
  const endAt = keepSeconds(times.endAt, existing?.endAt);

  if (minutesBetween(startAt, endAt) > MAX_SESSION_HOURS * 60) {
    throw new HttpError(400, `One entry can cover at most ${MAX_SESSION_HOURS} hours. Check the start and end times.`);
  }
  if (endAt > new Date()) throw new HttpError(400, "Add the hours after you have worked them");

  const other = await tx.workSession.findFirst({
    where: { userId, id: { not: existing?.id }, startAt: { lt: endAt }, endAt: { gt: startAt } },
  });
  if (other) throw new HttpError(409, "This overlaps with extra hours you have already added");

  const timer = await tx.workTimer.findFirst({ where: { userId, startedAt: { lt: endAt } } });
  if (timer) throw new HttpError(409, "Your timer is already running for this time. Stop it first.");

  const shift = await tx.attendance.findFirst({
    where: {
      userId,
      checkIn: { lt: endAt },
      OR: [
        { checkOut: { gt: startAt } },
        // Still clocked in. A check-out forgotten long ago must not block new entries.
        { checkOut: null, checkIn: { gt: new Date(startAt.getTime() - MAX_SHIFT_HOURS * 3_600_000) } },
      ],
    },
  });
  if (shift) throw new HttpError(409, "You were already checked in during this time");
  return { startAt, endAt };
}

export type StopResult =
  | { outcome: "saved"; session: { id: string; date: string; startAt: Date; endAt: Date; description: string } }
  /** Under a minute: nothing worth recording. */
  | { outcome: "too_short" }
  /** Probably forgotten, so the hours are not credited; the employee enters the real ones. */
  | { outcome: "too_long"; startedAt: Date; description: string };

/** Ends a running timer exactly once and records what it measured. Null when none is running. */
export async function stopTimer(userId: string, now: Date): Promise<StopResult | null> {
  return prisma.$transaction(async (tx): Promise<StopResult | null> => {
    const timer = await tx.workTimer.findUnique({ where: { userId } });
    if (!timer) return null;
    const { count } = await tx.workTimer.deleteMany({ where: { id: timer.id } });
    if (count === 0) return null;

    const minutes = minutesBetween(timer.startedAt, now);
    if (minutes < 1) return { outcome: "too_short" };
    if (minutes > MAX_SESSION_HOURS * 60) {
      return { outcome: "too_long", startedAt: timer.startedAt, description: timer.description };
    }
    const session = await tx.workSession.create({
      data: {
        userId,
        date: istDateOf(timer.startedAt),
        startAt: timer.startedAt,
        endAt: now,
        description: timer.description,
      },
      select: sessionSelect,
    });
    return { outcome: "saved", session };
  });
}
