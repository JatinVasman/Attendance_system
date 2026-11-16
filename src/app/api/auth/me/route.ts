import { getSession, getAdminSession } from "@/lib/auth";
import { apiSuccess, apiUnauthorized } from "@/lib/response";
import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const forAdmin = searchParams.get("role") === "ADMIN";

  const session = forAdmin
    ? await getAdminSession()
    : ((await getAdminSession()) || (await getSession()));

  if (!session) return apiUnauthorized();

  return apiSuccess({
    user: {
      id: session.user.id,
      employeeCode: session.user.employeeCode,
      name: session.user.name,
      role: session.user.role,
      mustChangePassword: session.user.mustChangePassword,
      isActive: session.user.isActive,
    },
  });
}
