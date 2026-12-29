import Redis from "ioredis";

// Reusable caching layer shared by every external metadata provider
// (TMDB, AniList, Open Library, MusicBrainz, RAWG). Falls back to calling
// the wrapped function directly whenever Redis is unavailable, so a
// down/misconfigured cache never breaks the app.

const DEFAULT_TTL_SECONDS = 60 * 60 * 24; // 24h

let client: Redis | null | undefined; // undefined = not yet created, null = disabled

export function getRedis(): Redis | null {
  return getClient();
}

function getClient(): Redis | null {
  if (client !== undefined) return client;

  const url = process.env.REDIS_URL || "redis://localhost:6379";

  client = new Redis(url, {
    maxRetriesPerRequest: 1,
    // Keep retrying with capped backoff; a transient outage must not permanently
    // disable the shared Redis client until the process restarts.
    retryStrategy: (times) => Math.min(times * 500, 10_000),
  });
  client.on("error", (err) => {
    console.error("[cache] Redis error:", err.message);
  });

  return client;
}

/** Deterministic cache key from ordered parts, e.g. cacheKey("tmdb", "rich", "movie", 550, "US"). */
export function cacheKey(...parts: (string | number)[]): string {
  return parts.map(String).join(":");
}

/**
 * Returns the cached value for `key` if present; otherwise calls `fetch`,
 * caches the result (unless it's null/undefined) for `ttlSeconds`, and
 * returns it. Any Redis failure is logged and swallowed — `fetch` is
 * always used as the source of truth when the cache can't be reached.
 */
export async function withCache<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): Promise<T> {
  const redis = getClient();

  if (redis) {
    try {
      const hit = await redis.get(key);
      if (hit !== null) return JSON.parse(hit) as T;
    } catch (err) {
      console.error(`[cache] get(${key}) failed:`, (err as Error).message);
    }
  }

  const value = await fetchFn();

  if (redis && value !== null && value !== undefined) {
    redis.set(key, JSON.stringify(value), "EX", ttlSeconds).catch((err) => {
      console.error(`[cache] set(${key}) failed:`, err.message);
    });
  }

  return value;
}
