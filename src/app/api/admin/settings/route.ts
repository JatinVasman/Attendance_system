import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAllSettings, setSetting } from "@/lib/settings";
import { apiSuccess, apiError, apiUnauthorized } from "@/lib/response";
import { z } from "zod";

const settingsSchema = z.object({
  officeName: z.string().min(1).max(100).optional(),
  officeStartTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  officeEndTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  weeklyOffDays: z.string().optional(),
  lateArrivalThreshold: z.string().optional(),
  remarkDeadlineHour: z.string().optional(),
  attendanceCorrectionEnabled: z.string().optional(),
});

export async function GET() {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }
  void session;

  const settings = await getAllSettings();
  return apiSuccess({ settings });
}

export async function PATCH(req: NextRequest) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }
  void session;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request");
  }

  const result = settingsSchema.safeParse(body);
  if (!result.success) return apiError(result.error.issues[0]?.message || "Validation failed");

  for (const [key, value] of Object.entries(result.data)) {
    if (value !== undefined) await setSetting(key, value);
  }

  const settings = await getAllSettings();
  return apiSuccess({ settings });
}
