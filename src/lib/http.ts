import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { isValidDate, isValidMonth } from "./time";

/** Throw anywhere inside a route handler to produce a clean JSON error. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string
  ) {
    super(message);
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(
    { success: true, data },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

function fail(status: number, message: string, code?: string) {
  return NextResponse.json({ success: false, error: message, ...(code ? { code } : {}) }, { status });
}

export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, message } = error as { code?: string; message?: string };
  return code === "P2002" || /UNIQUE constraint failed/i.test(message ?? "");
}

/** Wraps a route handler so no failure ever reaches the client as an HTML 500. */
export function handler<C = unknown>(fn: (req: NextRequest, ctx: C) => Promise<Response>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (error) {
      unstable_rethrow(error);
      if (error instanceof HttpError) return fail(error.status, error.message, error.code);
      if (isUniqueViolation(error)) return fail(409, "That record already exists");
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}`, error);
      return fail(500, "Something went wrong on our side. Please try again.");
    }
  };
}

function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? "Invalid request");
  return result.data;
}

export async function parseBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
  return parse(schema, body);
}

/** Empty query parameters are treated as absent. */
export function parseQuery<S extends z.ZodType>(req: NextRequest, schema: S): z.output<S> {
  const entries = [...req.nextUrl.searchParams].filter(([, value]) => value !== "");
  return parse(schema, Object.fromEntries(entries));
}

// ---- Shared schemas -----------------------------------------------------

export const dateSchema = z.string().refine(isValidDate, "Enter a valid date (YYYY-MM-DD)");
export const monthSchema = z.string().refine(isValidMonth, "Enter a valid month (YYYY-MM)");
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters"); // bcrypt ignores anything longer

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(15),
});

export function pageArgs({ page, limit }: { page: number; limit: number }) {
  return { skip: (page - 1) * limit, take: limit };
}

export function pageMeta(total: number, { page, limit }: { page: number; limit: number }) {
  return { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
