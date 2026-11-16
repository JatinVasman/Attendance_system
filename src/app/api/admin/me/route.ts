import { requireAdmin } from "@/lib/auth";
import { apiSuccess, apiUnauthorized } from "@/lib/response";

export async function GET() {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return apiUnauthorized();
  }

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
