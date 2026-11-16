import { getSession } from "@/lib/auth";
import { apiSuccess, apiUnauthorized } from "@/lib/response";

export async function GET() {
  const session = await getSession();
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
