import { z } from "zod";
import { endSession } from "@/lib/auth";
import { handler, ok, parseQuery } from "@/lib/http";

const schema = z.object({ portal: z.enum(["employee", "admin"]).default("employee") });

/** Signs out of one portal only; a session in the other portal is left alone. */
export const POST = handler(async (req) => {
  const { portal } = parseQuery(req, schema);
  await endSession(portal);
  return ok({ message: "Signed out" });
});
