import { z } from "zod";
import { publicUser, startSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handler, HttpError, ok, parseBody } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";
import { clearRateLimit, hitRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  employeeCode: z.string().trim().min(1, "Enter your ID").max(50).toUpperCase(),
  password: z.string().min(1, "Enter your password").max(200),
  portal: z.enum(["employee", "admin"]).optional(),
});

// Compared against when the account does not exist, so response time reveals nothing.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("no-such-account"));

const WINDOW_MS = 15 * 60_000;

export const POST = handler(async (req) => {
  const { employeeCode, password, portal } = await parseBody(req, schema);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

  const accountKey = `login:${ip}:${employeeCode}`;
  const limited = [
    hitRateLimit(accountKey, 8, WINDOW_MS),
    hitRateLimit(`login-ip:${ip}`, 60, WINDOW_MS),
    hitRateLimit(`login-account:${employeeCode}`, 40, WINDOW_MS),
  ].some(Boolean);
  if (limited) throw new HttpError(429, "Too many sign-in attempts. Please wait a few minutes and try again.");

  const user = await prisma.user.findUnique({ where: { employeeCode } });
  const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid || !user.isActive) throw new HttpError(401, "Incorrect ID or password");
  if (portal === "admin" && user.role !== "ADMIN") {
    throw new HttpError(403, "This portal is for administrators only");
  }

  clearRateLimit(accountKey);
  clearRateLimit(`login-account:${employeeCode}`);
  await startSession(user);
  return ok({ user: publicUser(user) });
});
