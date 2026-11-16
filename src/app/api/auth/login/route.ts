import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSession, SESSION_COOKIE_NAME, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { apiSuccess, apiError } from "@/lib/response";
import { checkRateLimit } from "@/lib/rate-limit";
import { cookies } from "next/headers";

const loginSchema = z.object({
  employeeCode: z.string().min(1).max(50).toUpperCase(),
  password: z.string().min(1).max(200),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
  if (!checkRateLimit(`login:${ip}`, 10, 60000)) {
    return apiError("Too many login attempts. Please try again later.", 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid request body");
  }

  const result = loginSchema.safeParse(body);
  if (!result.success) {
    return apiError("Invalid credentials");
  }

  const { employeeCode, password } = result.data;

  const user = await prisma.user.findUnique({ where: { employeeCode } });
  if (!user || !user.isActive) {
    return apiError("Invalid credentials");
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return apiError("Invalid credentials");
  }

  const { token, expiresAt } = await createSession(user.id);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });

  if (user.role === "ADMIN") {
    cookieStore.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });
  }

  return apiSuccess({
    user: {
      id: user.id,
      employeeCode: user.employeeCode,
      name: user.name,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    },
  });
}
