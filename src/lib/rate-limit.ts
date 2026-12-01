/**
 * Fixed-window limiter held in memory, so counts are per server instance. On serverless
 * hosting it slows attackers down rather than enforcing a global limit.
 */
const windows = new Map<string, { count: number; resetsAt: number }>();
const MAX_KEYS = 10_000;

export function hitRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (windows.size > MAX_KEYS) {
    for (const [k, w] of windows) if (w.resetsAt <= now) windows.delete(k);
  }

  const current = windows.get(key);
  if (!current || current.resetsAt <= now) {
    windows.set(key, { count: 1, resetsAt: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > max;
}

export function clearRateLimit(key: string) {
  windows.delete(key);
}
