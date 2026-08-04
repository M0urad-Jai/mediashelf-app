import { getRedis } from "@/lib/cache";

/**
 * Fixed-window rate limit, keyed by an arbitrary identifier (user id, API
 * token id, or IP). Fails open — if Redis is unavailable, requests are
 * allowed through rather than blocking the API.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const redis = getRedis();
  const resetAt = Math.ceil(Date.now() / 1000 / windowSeconds) * windowSeconds;

  if (!redis) return { allowed: true, remaining: limit, resetAt };

  try {
    const windowKey = `ratelimit:${key}:${resetAt}`;
    const count = await redis.incr(windowKey);
    if (count === 1) await redis.expire(windowKey, windowSeconds);
    return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
  } catch (err) {
    console.error(`[rateLimit] failed for ${key}:`, (err as Error).message);
    return { allowed: true, remaining: limit, resetAt };
  }
}

export const RATE_LIMITS = {
  perUser: { limit: 1000, windowSeconds: 300 }, // 1000 req / 5 min
  perIp: { limit: 200, windowSeconds: 60 }, // 200 req / min
};
