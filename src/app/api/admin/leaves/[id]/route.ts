import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { handler, ok, parseBody } from "@/lib/http";
import { reviewLeave, revokeLeave } from "@/lib/leaves";
import { getPolicy } from "@/lib/settings";

const schema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "CANCELLED"]),
  adminComment: z.string().trim().max(500).optional(),
});

/** Approve or reject a pending request, or cancel (revoke) an approved one. */
export const PATCH = handler<RouteContext<"/api/admin/leaves/[id]">>(async (req, { params }) => {
  const { user: admin } = await requireAdmin();
  const { id } = await params;
  const { status, adminComment } = await parseBody(req, schema);
  const policy = await getPolicy();
  const decision = { leaveId: id, adminId: admin.id, comment: adminComment || undefined };

  const leave =
    status === "CANCELLED" ? await revokeLeave(decision, policy) : await reviewLeave(decision, status, policy);
  return ok({ leave });
});
