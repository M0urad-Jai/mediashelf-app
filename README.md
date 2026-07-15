# MediaShelf

A self-hosted library tracker for books, movies, albums, shows, and anime —
one shelf, five drawers. Real accounts, real password security, and
search-to-add against free metadata APIs so you're not typing everything by
hand. No AI features yet — built so a librarian-chat layer can be dropped on
top without restructuring anything.

## Stack

- **Next.js 14** (App Router, TypeScript)
- **NextAuth** (credentials provider, JWT sessions, bcrypt password hashing)
- **Prisma** ORM + **PostgreSQL**
- **Tailwind CSS** — dark, cover-art-forward design system
- External metadata: **Open Library** (books), **TMDB** (movies/shows),
  **MusicBrainz** + Cover Art Archive (albums), **AniList** (anime)

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Start Postgres locally (or point DATABASE_URL at your own instance)
docker compose up -d

# 3. Configure environment
cp .env.example .env
# then edit .env:
#  - generate NEXTAUTH_SECRET:  openssl rand -base64 32
#  - optionally add TMDB_API_KEY (free, see below) for movie/show search

# 4. Create the schema
npm run db:push

# 5. (Optional) seed a demo account + sample items
npm run db:seed
# logs in as you@example.com / password123

# 6. Run it
npm run dev
```

Visit `http://localhost:3000` — you'll land on `/login`. Register a new
account or use the seeded demo credentials above.

### Getting a TMDB API key (for movie/show search)

Books, albums, and anime search work out of the box with no key. Movies and
shows use TMDB, which requires a free key:

1. Create an account at https://www.themoviedb.org
2. Go to Settings → API → request a key (choose "Developer", any use case)
3. Copy the **API Key (v3 auth)** value into `TMDB_API_KEY` in `.env`

Without it, movie/show search returns no results — you can still add items
manually (there's a tab for that in the add dialog).

## How it's organized

```
prisma/schema.prisma            User (auth) + MediaItem (discriminated by `type`)
src/lib/auth-options.ts         NextAuth config (credentials + JWT)
src/lib/auth.ts                 getCurrentUserId() — reads the session
src/lib/requireUser.ts          401 helper used by every API route
src/middleware.ts               Protects all pages except /login, /register
src/lib/providers/              One file per metadata source + a dispatcher
src/lib/findLinks.ts            Builds the "Find it" button target per item
src/app/api/items/              CRUD (list+filter+search, create, update, delete)
src/app/api/search/external/    Metadata search used by the add-item dialog
src/app/api/register/           Account creation
src/app/api/account/password/   Password change (rotates a security stamp,
                                 invalidating sessions on every other device)
src/app/login, /register        Auth pages
src/app/account/                Change password, session security info
src/app/page.tsx                Dashboard
src/app/library/[type]/         Poster grid, filter/sort/search, add dialog
src/app/library/[type]/[id]/    Item detail page — the "click through" view
```

## Adding a new media type

1. Add the value to the `MediaType` enum in `prisma/schema.prisma`, run
   `npm run db:push`.
2. Add one entry to `MEDIA_CONFIG` in `src/lib/mediaConfig.ts`.
3. Add a provider in `src/lib/providers/` and wire it into
   `src/lib/providers/index.ts`'s `searchExternal()` switch.

Nothing else needs to change — the list page, cards, detail page, and add
dialog all read from that config and the shared `ExternalResult` shape.

## Notes on the metadata providers

- **Open Library**: no key, no rate-limit headaches for personal use.
- **TMDB**: needs `TMDB_API_KEY`. Search results don't include
  director/creator credits (that's a separate `/credits` call per title) —
  those fields come back empty and are yours to fill in on the item page.
- **MusicBrainz**: no key, but sends a descriptive `User-Agent` as their
  etiquette guidelines ask — edit the contact string in
  `src/lib/providers/musicbrainz.ts` if you deploy this for real use.
  Cover art comes from the Cover Art Archive and isn't guaranteed to exist
  for every release — missing covers just render as a blank cover slot.
- **AniList**: no key, GraphQL API.

There's no official public JustWatch API, so the "Find it" button for
manually-added movies/shows links to a JustWatch search instead of a direct
title page — same idea for the other media types' fallback links.

## Extension points left on purpose

- **AI layer**: `src/app/api/stats/route.ts` is a separate aggregate
  endpoint from `/api/items` on purpose — a future chat endpoint can reuse
  both directly for grounding answers in the user's actual library.
- **Imports (Goodreads/Letterboxd/Trakt/etc.)**: each is a parser that maps
  an export format onto `MediaItem` fields and POSTs to `/api/items` — the
  shared shape across media types is designed to make that mapping simple.
- **Multi-device session revocation**: currently all-or-nothing via the
  password-change security stamp. A `Session` table + database sessions
  strategy would allow revoking individual devices if that's ever needed.
