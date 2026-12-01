import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { HttpError } from "./http";

/**
 * Each portal has its own cookie, so an admin and an employee can be signed in side by side
 * in one browser without either session leaking into the other portal.
 */
export type Portal = "employee" | "admin";
export const COOKIE_NAMES: Record<Portal, string> = {
  employee: "session_token",
  admin: "admin_session_token",
};
const PORTAL_ROLE: Record<Portal, string> = { employee: "EMPLOYEE", admin: "ADMIN" };
const SESSION_DAYS = 7;

export const portalForRole = (role: string): Portal => (role === "ADMIN" ? "admin" : "employee");

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function startSession(user: { id: string; role: string }) {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_DAYS * 86_400_000);

  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
  await prisma.session.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt } });

  (await cookies()).set(COOKIE_NAMES[portalForRole(user.role)], token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
}

export async function endSession(portal: Portal) {
  const store = await cookies();
  const token = store.get(COOKIE_NAMES[portal])?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(COOKIE_NAMES[portal]);
}

/** The signed-in session for a portal, or null. Never falls back to the other portal's cookie. */
export async function getSession(portal: Portal) {
  const token = (await cookies()).get(COOKIE_NAMES[portal])?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  if (!session.user.isActive || session.user.role !== PORTAL_ROLE[portal]) return null;
  return session;
}

interface RequireOptions {
  /** Only the profile and change-password endpoints should set this. */
  allowTemporaryPassword?: boolean;
}

async function requirePortal(portal: Portal, options: RequireOptions) {
  const session = await getSession(portal);
  if (!session) throw new HttpError(401, "Please sign in to continue");
  if (session.user.mustChangePassword && !options.allowTemporaryPassword) {
    throw new HttpError(403, "Change your temporary password to continue", "PASSWORD_CHANGE_REQUIRED");
  }
  return session;
}

export const requireEmployee = (options: RequireOptions = {}) => requirePortal("employee", options);
export const requireAdmin = (options: RequireOptions = {}) => requirePortal("admin", options);

export function publicUser(user: {
  id: string;
  employeeCode: string;
  name: string;
  role: string;
  mustChangePassword: boolean;
}) {
  const { id, employeeCode, name, role, mustChangePassword } = user;
  return { id, employeeCode, name, role, mustChangePassword };
}
export type PublicUser = ReturnType<typeof publicUser>;
