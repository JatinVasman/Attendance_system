import { cookies } from "next/headers";
import { prisma } from "./db";
import { createId } from "@paralleldrive/cuid2";
import crypto from "crypto";

export const SESSION_COOKIE_NAME = "session_token";
export const ADMIN_COOKIE_NAME = "admin_session_token";
export const SESSION_DURATION_DAYS = 7;

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string) {
  const token = createId() + createId();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: { userId, tokenHash, expiresAt },
  });

  return { token, expiresAt };
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value || cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;

  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  if (!session.user.isActive) return null;

  return session;
}

export async function getAdminSession() {
  const cookieStore = await cookies();
  // 1. Check ADMIN_COOKIE_NAME first
  const adminToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (adminToken) {
    const adminHash = hashToken(adminToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash: adminHash },
      include: { user: true },
    });
    if (session && session.expiresAt >= new Date() && session.user.role === "ADMIN" && session.user.isActive) {
      return session;
    }
  }

  // 2. Fall back to standard SESSION_COOKIE_NAME if it belongs to an ADMIN
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const tokenHash = hashToken(token);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (session && session.expiresAt >= new Date() && session.user.role === "ADMIN" && session.user.isActive) {
      return session;
    }
  }

  return null;
}

export async function requireAuth() {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session || session.user.role !== "ADMIN" || !session.user.isActive) {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export async function deleteSession(token: string) {
  const tokenHash = hashToken(token);
  await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
}
