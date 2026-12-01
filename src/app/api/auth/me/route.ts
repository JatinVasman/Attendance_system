import { z } from "zod";
import { publicUser, requireAdmin, requireEmployee } from "@/lib/auth";
import { handler, ok, parseQuery } from "@/lib/http";

const schema = z.object({ portal: z.enum(["employee", "admin"]).default("employee") });

export const GET = handler(async (req) => {
  const { portal } = parseQuery(req, schema);
  const require = portal === "admin" ? requireAdmin : requireEmployee;
  const session = await require({ allowTemporaryPassword: true });
  return ok({ user: publicUser(session.user) });
});
