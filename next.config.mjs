/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
    // Covers/posters from AniList/TMDB/etc. essentially never change once
    // set — cache the optimized copy for a week instead of the 60s
    // default, so repeat visits (and other users) hit Next's own cache
    // instead of re-requesting the source CDN.
    minimumCacheTTL: 604800,
    // Skip Next's server-side image proxy/resize step. These covers are
    // already reasonably sized on their source CDN, and proxying them
    // means a slow/unreachable source host (Open Library, TMDB,
    // MusicBrainz, AniList) times out the dev server request instead of
    // just showing a slightly-larger image. The browser loads them
    // directly instead.
    unoptimized: true,
  },
};

export default nextConfig;
