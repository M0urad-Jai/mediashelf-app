import { getRedis } from "@/lib/cache";

type LimitResult = { allowed: boolean; remaining: number; resetAt: number };
const localWindows = new Map<string, { count: number; resetAt: number }>();

/** Fixed-window limiter. Uses Redis when available and a bounded process-local fallback otherwise. */
export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<LimitResult> {
  const now = Date.now();
  const resetAt = Math.ceil(now / 1000 / windowSeconds) * windowSeconds;
  const windowKey = `ratelimit:${key}:${resetAt}`;
  const redis = getRedis();
  if (redis) {
    try {
      const count = await redis.incr(windowKey);
      if (count === 1) await redis.expire(windowKey, windowSeconds + 1);
      return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
    } catch (err) {
      console.error(`[rateLimit] Redis unavailable; using local fallback: ${(err as Error).message}`);
    }
  }
  // Prevent unbounded memory growth in long-lived server processes.
  if (localWindows.size > 10_000) {
    for (const [k, v] of localWindows) if (v.resetAt <= now) localWindows.delete(k);
    if (localWindows.size > 10_000) localWindows.clear();
  }
  const current = localWindows.get(windowKey);
  const count = current && current.resetAt > now ? current.count + 1 : 1;
  localWindows.set(windowKey, { count, resetAt: resetAt * 1000 });
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}

export function requestIp(req: Request): string {
  if (process.env.TRUST_PROXY_HEADERS !== "true") return "untrusted-proxy";
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "unknown";
}

export const RATE_LIMITS = {
  perUser: { limit: 1000, windowSeconds: 300 },
  perIp: { limit: 200, windowSeconds: 60 },
  login: { limit: 10, windowSeconds: 300 },
  registration: { limit: 5, windowSeconds: 3600 },
};
