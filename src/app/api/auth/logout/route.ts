import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { deleteSession, SESSION_COOKIE_NAME, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { apiSuccess } from "@/lib/response";

export async function POST(_req: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const adminToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (token) {
    await deleteSession(token);
    cookieStore.delete(SESSION_COOKIE_NAME);
  }
  if (adminToken) {
    if (adminToken !== token) {
      await deleteSession(adminToken);
    }
    cookieStore.delete(ADMIN_COOKIE_NAME);
  }

  return apiSuccess({ message: "Logged out" });
}
