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
  },
};

export default nextConfig;
