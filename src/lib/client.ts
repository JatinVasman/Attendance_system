/** Browser-side API access. Every request in the UI goes through here. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string
  ) {
    super(message);
  }
}

interface Options {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

/** Full page load, so nothing from one account's session survives into the next. */
export function hardNavigate(path: string) {
  window.location.assign(new URL(path, window.location.origin));
}

export async function api<T>(url: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      signal,
      ...(body === undefined
        ? {}
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "You appear to be offline. Check your connection and try again.");
  }

  const json = await res.json().catch(() => null);
  if (res.ok && json?.success) return json.data as T;

  if (res.status === 401 && !url.startsWith("/api/auth/login")) {
    hardNavigate(window.location.pathname.startsWith("/admin") ? "/admin/login" : "/login");
  }
  throw new ApiError(res.status, json?.error ?? "Something went wrong. Please try again.", json?.code);
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

/** Build a URL, leaving out empty parameters. */
export function withQuery(path: string, params: Record<string, string | number | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}
