export type ExternalResult = {
  externalSource: "OPEN_LIBRARY" | "TMDB" | "MUSICBRAINZ" | "ANILIST" | "RAWG";
  externalId: string;
  title: string;
  creator: string | null;
  year: number | null;
  genre: string | null;
  coverUrl: string | null;
  overview: string | null;
  externalUrl: string | null;
};
