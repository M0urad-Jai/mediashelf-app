export type EpisodeWatch = { seasonNumber?: number; episodeNumber?: number };

/** Merge all watched episodes into one progress map without mutating the stored JSON. */
export function mergeEpisodeProgress(
  existing: Record<string, number[]> | null | undefined,
  entries: EpisodeWatch[]
): { progress: Record<string, number[]>; changed: boolean } {
  const progress = { ...(existing ?? {}) };
  let changed = false;
  for (const entry of entries) {
    if (!Number.isInteger(entry.seasonNumber) || !Number.isInteger(entry.episodeNumber) ||
        entry.seasonNumber! < 0 || entry.episodeNumber! < 1) continue;
    const season = String(entry.seasonNumber);
    const episodes = new Set(progress[season] ?? []);
    const previousSize = episodes.size;
    episodes.add(entry.episodeNumber!);
    const next = [...episodes].sort((a, b) => a - b);
    if (episodes.size !== previousSize) changed = true;
    progress[season] = next;
  }
  return { progress, changed };
}
