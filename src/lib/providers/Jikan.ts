import { ExternalResult } from "./types";

type JikanAnime = {
  mal_id: number;
  title: string;
  title_english: string | null;
  title_japanese: string | null;
  synopsis: string | null;
  genres: { name: string }[];
  studios: { name: string }[];
  year: number | null;
  images: {
    jpg: {
      image_url: string;
      small_image_url: string;
      medium_image_url: string;
      large_image_url: string;
    };
    webp?: {
      image_url: string;
      small_image_url: string;
      medium_image_url: string;
      large_image_url: string;
    };
  };
  url: string;
  score: number | null;
  episodes: number | null;
  status: string;
};

type JikanResponse = {
  data: JikanAnime[];
  pagination: {
    last_visible_page: number;
    has_next_page: boolean;
    current_page: number;
    items: {
      count: number;
      total: number;
      per_page: number;
    };
  };
};

export async function searchAnime(query: string): Promise<ExternalResult[]> {
  try {
    const res = await fetch(
      `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=12&sfw=true`,
      {
        next: { revalidate: 3600 },
      }
    );
    
    if (!res.ok) return [];
    
    const data: JikanResponse = await res.json();
    const animeList = data.data ?? [];

    return animeList.map((anime) => {
      // Get the highest quality image available
      let coverUrl = anime.images?.jpg?.large_image_url || 
                     anime.images?.jpg?.medium_image_url || 
                     anime.images?.jpg?.image_url || 
                     null;
      
      // If webp is available and supported, use it (better quality)
      if (anime.images?.webp?.large_image_url) {
        coverUrl = anime.images.webp.large_image_url;
      } else if (anime.images?.webp?.medium_image_url) {
        coverUrl = anime.images.webp.medium_image_url;
      }

      return {
        externalSource: "JIKAN" as const,
        externalId: String(anime.mal_id),
        title: anime.title_english || anime.title,
        creator: anime.studios?.[0]?.name ?? null,
        year: anime.year ?? null,
        genre: anime.genres?.[0]?.name ?? null,
        coverUrl: coverUrl,
        overview: anime.synopsis ? anime.synopsis.slice(0, 600) : null,
        externalUrl: anime.url,
      };
    });
  } catch (error) {
    console.error("Error searching anime with Jikan API:", error);
    return [];
  }
}

// Alternative: Get even higher quality images by using MyAnimeList's CDN directly
export function getHighQualityImage(malId: number): string {
  // MyAnimeList's CDN hosts high-quality images
  // Example: https://cdn.myanimelist.net/images/anime/1234/123456l.jpg
  return `https://cdn.myanimelist.net/images/anime/${Math.floor(malId / 1000)}/${malId}l.jpg`;
}

// Function to get anime by ID with high-quality images
export async function getAnimeById(id: number) {
  try {
    const res = await fetch(`https://api.jikan.moe/v4/anime/${id}/full`, {
      next: { revalidate: 3600 },
    });
    
    if (!res.ok) return null;
    
    const data = await res.json();
    const anime = data.data;
    
    // Enhance with high-quality image URL
    if (anime) {
      anime.highQualityImage = getHighQualityImage(anime.mal_id);
    }
    
    return anime;
  } catch (error) {
    console.error("Error fetching anime details:", error);
    return null;
  }
}

// Alternative: Get images from different sizes
export function getAnimeImages(malId: number) {
  const baseId = Math.floor(malId / 1000);
  return {
    // Jikan API images (medium quality)
    jikan: {
      small: `https://cdn.myanimelist.net/images/anime/${baseId}/${malId}s.jpg`,
      medium: `https://cdn.myanimelist.net/images/anime/${baseId}/${malId}m.jpg`,
      large: `https://cdn.myanimelist.net/images/anime/${baseId}/${malId}l.jpg`,
    },
    // High quality (recommended for display)
    high: `https://cdn.myanimelist.net/images/anime/${baseId}/${malId}l.jpg`,
    // Original/Full quality
    original: `https://cdn.myanimelist.net/images/anime/${baseId}/${malId}.jpg`,
  };
}