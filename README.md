# MediaShelf (Achriom-style)

A self-hosted library tracker for books, movies, albums, shows, anime, and manga.
Real accounts with password security, search-to-add against free metadata
APIs, per-item detail pages, collections, and a statistics dashboard — all
in a dark, cover-art-forward UI. No AI features yet — built so a librarian
chat layer can be dropped on top without restructuring anything.

## Stack

- **Next.js 14** (App Router, TypeScript)
- **NextAuth** (credentials provider, JWT sessions, bcrypt password hashing)
- **Prisma** ORM + **PostgreSQL**
- **Tailwind CSS** — dark/light design system, `lucide-react` icons
- **Recharts** — statistics page charts
- External metadata: **Open Library** (books), **TMDB** (movies, shows,
  and anime — anime is tracked as a TV show, see below),
  **MusicBrainz** + Cover Art Archive (albums), **AniList** (manga, plus
  secondary enrichment for anime)

## Getting started

```bash
npm install
docker compose up -d          # local Postgres + self-hosted SMTP relay (mailserver)
cp .env.example .env
# edit .env:
#  - NEXTAUTH_SECRET: openssl rand -base64 32
#  - ENCRYPTION_KEY: openssl rand -base64 32
#  - BLIND_INDEX_KEY: openssl rand -base64 32
#  - TMDB_API_KEY: optional but needed for movie/show search (see below)
#  - SMTP_*: defaults work as-is against the docker-compose mailserver
#    (see "Email" below for what it takes to actually reach Gmail)
npm run db:push
npm run db:seed               # optional — logs in as you@example.com / password123
npm run dev
```

Visit `http://localhost:3000` — you'll land on `/login`.

### Getting a TMDB API key (for movie/show search)

Books, albums, and manga search work with no key. Movies, shows, and anime need TMDB:
1. Create an account at https://www.themoviedb.org
2. Settings → API → request a key ("Developer", any use case)
3. Copy the **API Key (v3 auth)** into `TMDB_API_KEY` in `.env`

Without it, movie/show/anime search returns nothing — use the "Enter manually" tab instead.

## Personal data encryption

Email, display name, and item notes are encrypted at rest with
AES-256-GCM (`src/lib/crypto.ts`) — a database dump alone doesn't reveal
them. Email uses a separate deterministic HMAC ("blind index") so login
can look a user up without decrypting the whole table, and without
storing the email in a directly reversible form as the lookup key itself.

**Honest scope of what this protects against:** a leak of the database
alone (a stolen backup, a misconfigured read replica, an overly-permissive
DB credential). It does **not** protect against someone who compromises
the running application server itself — the encryption key lives in that
server's environment, so a full app-server compromise can decrypt data
the same way the app does. That's an inherent limit of any server-side
encryption-at-rest scheme, not a gap specific to this implementation;
protecting against a full app compromise would need client-side/per-user
keys, which is a materially different (and more complex) architecture.

Passwords are **not** encrypted — they're bcrypt-*hashed*, which is
one-way. That's intentionally stronger than encryption for passwords
specifically, since even the app itself can never recover the original.

**If you lose `ENCRYPTION_KEY`, encrypted data is permanently
unrecoverable** — there's no backdoor. Store it somewhere durable (a
password manager, a secrets vault), not just in a local `.env` file.

## Email

Registration sends a verification link (`src/lib/emailVerification.ts`),
and a warning banner shows app-wide until it's clicked — see Settings and
the top of any page while signed in with an unverified address. Mail goes
out through the `mailserver` service in `docker-compose.yml` (a
[boky/postfix](https://github.com/bokysan/docker-postfix) container) via
`nodemailer` (`src/lib/mailer.ts`), not a third-party provider like
SendGrid or Mailgun.

- **Token**: a random 32-byte value; only its SHA-256 hash is stored
  (`EmailVerificationToken` in the schema), expires after 24 hours, and
  is single-use — the same handling as a password-reset link.
- **Resend**: rate-limited to one email per minute per user
  (`src/app/api/auth/resend-verification`).
- **Enforcement**: a persistent banner, not a hard block — unverified
  users can still use the app. Flipping that to an actual block (e.g.
  gating write routes behind `session.user.emailVerified`) is a small
  change in `requireUser.ts` if you want it stricter.

**Getting mail to actually land in a Gmail inbox** — worth being honest
about: `docker compose up -d` gives you a real Postfix relay that will
*attempt* delivery, but reliably landing in someone's Gmail inbox needs
things a bare container can't provide on its own:
- A domain with correct **SPF** and **DKIM** DNS records for whatever's
  in `MAIL_FROM`
- Working **reverse DNS (PTR)** for the sending IP
- Not sending from an IP with no mail-sending history/reputation
- Most home/dev networks and many cloud hosts **block outbound port 25**
  entirely

For local development this mostly doesn't matter — you can read the
link straight out of the container logs (`docker compose logs -f
mailserver`) or point `SMTP_HOST`/`SMTP_PORT` at any SMTP debugging tool
you prefer. For real delivery, set `SMTP_RELAYHOST` (+
`SMTP_RELAYHOST_USERNAME`/`PASSWORD` in `.env`) to route outbound mail
through an SMTP relay you already have credentials for and a domain with
SPF/DKIM set up — this keeps the app's own code and its "self-hosted, not
a third-party service" mail server unchanged; only the container's
outbound hop changes.

## Account

The profile avatar (top right, and bottom of the sidebar) opens a small
menu with Profile / Settings / Sign out. Profile data (display name,
avatar) has a single source of truth — `UserProfileProvider`
(`src/components/UserProfileProvider.tsx`) — that the header menu, the
`/profile` page, and Settings → Profile all read from and write through,
so a change made in one shows up everywhere else immediately, no page
reload needed. Settings → Account includes full account deletion
(password-confirmed, cascades to every item/collection/note you own, no
recovery window) — standard for a consumer product handling personal
data.

## What's in the app

- **Auth & security**: `/login`, `/register` (redirect to the app if
  you're already signed in), password change with session invalidation
  across devices, optional TOTP two-factor authentication, and email
  verification (`/settings` → Security / Account).
- **Dashboard** (`/`): greeting, per-type counts, "Continue" section for
  in-progress items, recent activity feed.
- **Library** (`/library`, `/library/[type]`): grid/list toggle, filter by
  status, search, sort. Add dialog searches external metadata sources live
  and lets you review/edit fields before saving (or enter manually).
- **Item detail** (`/library/[type]/[id]`): cover, synopsis, inline
  status/rating/progress editing, tabs for Overview / Notes / History /
  Metadata, and a "Find it" button that links to where you'd actually
  watch/read/listen (or the source page, if it came from search).
- **Global search** (`/search`): searches your existing library and all
  five external sources at once, grouped by type.
- **Collections** (`/collections`): custom named lists you add existing
  library items to.
- **Statistics** (`/statistics`): items by type/status, ratings
  distribution, top genres, completions by year, via Recharts.
- **Profile** (`/profile`) and **Settings** (`/settings`: General /
  Appearance / Notifications / Account / Security).
- **Appearance**: dark (default) / light toggle, persisted in
  `localStorage`.

## How it's organized

```
prisma/schema.prisma            User, MediaItem, Collection, CollectionItem
src/lib/crypto.ts               AES-256-GCM field encryption + blind index
src/lib/serialize.ts            Decrypts personal fields before API responses
src/lib/auth-options.ts         NextAuth config (credentials + JWT + TOTP + resend cooldown)
src/lib/auth.ts                 getCurrentUserId() — reads the session
src/lib/requireUser.ts          401 helper used by every API route
src/lib/totp.ts                 TOTP + backup code generation/verification
src/lib/mailer.ts                nodemailer transport → the mailserver container
src/lib/emailVerification.ts    Verification token issue/consume/resend
src/middleware.ts               Redirects: signed-out → /login (protected
                                 pages), signed-in → / (/login, /register)
src/components/UserProfileProvider.tsx  Single source of truth for profile data
src/lib/providers/              One file per metadata source (search + getRichDetails) + a dispatcher
src/lib/findLinks.ts            Builds the "Find it" button target per item
src/app/api/items/[id]/rich-details/route.ts  Fetches/caches full provider metadata (see "Item detail page")
src/components/detail/          One *Sections.tsx per provider + shared.tsx primitives + PosterPickerModal.tsx
src/app/api/items/find-or-create/route.ts  GET = lookup only; POST = quick-add (post-confirmation), always high-res
src/components/detail/RelatedAddDialog.tsx  "Add this to your library?" confirmation before any related-title add
src/components/ProfileMenu.tsx  Avatar dropdown: Profile / Settings / Sign out
src/app/api/items/              CRUD for media items (notes encrypted)
src/app/api/collections/        CRUD for collections + add/remove items
src/app/api/search/external/    Metadata search used by the add-item dialog
src/app/api/stats/              Dashboard + statistics aggregates
src/app/api/profile/            Display name get/update (encrypted)
src/app/api/account/            Account deletion
src/app/api/register, /api/account/password   Auth + password change
src/components/                 Sidebar, Header, ItemCard, AddItemModal, etc.
```

## Item detail page

A hero-style layout: a blurred backdrop band (the title's own backdrop/
banner art, or its cover art blurred as an ambient fallback when the
provider doesn't have one) sits behind the top of the page and fades into
the normal background, behind two columns:

1. **Left rail** — your own tracking data: cover, Watch/Read/Listen
   Status, Rating, Queue priority, Notes, rewatch log, Refresh/Delete.
   Unaffected by anything on the right; this is what you'd have even for
   a manually-entered item with no external source. Hovering the cover
   reveals a **Change** button when the provider has more than one poster
   on file (TMDB's poster set, or an Open Library edition with different
   cover art) — opens a picker grid; picking one saves immediately with a
   brief crossfade.
2. **Right column** — as much as the source API exposes, reorganized
   around a few fixed ideas:
   - **One unified info panel**, not a dozen small sections — status,
     runtime, budget/revenue, certification, language, country, watch
     providers, and companies/networks/studios/labels (as logos where the
     provider has them, plain text otherwise) all live in a single card.
   - **Anything that can have many entries scrolls horizontally**
     instead of stacking the page tall — cast, crew, characters, staff,
     companies, networks, backdrops, posters, trailers, collections,
     recommendations, and similar titles are all horizontal strips, not
     grids or vertical lists.
   - **Recommendations and similar titles are clickable, but never add
     silently.** Clicking one checks whether it's already in your library
     (`GET /api/items/find-or-create`) — if so, it just opens it. If not,
     a confirmation dialog asks "Would you like to add this title to your
     library?" before anything is created; only on **Add** does it quick-
     add the title (fetching full details for a high-res cover — see
     below — same as any other add path) and navigate to its new page.
     **Cancel** does nothing. Nothing is ever added without that explicit
     confirmation.

   What's actually shown still depends on the source:
   - **TMDB** (movies, shows, and anime): tagline, full overview, genres,
     the info panel, director/writer/producer + full cast, collection,
     season-by-season episode lists (episodes fetched lazily per
     season), trailers, backdrop/poster galleries, keywords,
     recommendations, similar titles, external links (IMDb, Wikidata,
     homepage, socials). Anime is fetched from TMDB's TV endpoint and
     rendered with the exact same `TmdbSections`/`SeasonRow` components
     as any other show — same season/episode hierarchy, same per-episode
     and per-season watch toggles, same automatic Planned → Watching →
     Watched status logic. On top of that, anime gets one extra "Anime
     Details" section (format, source material, studios, AniList's own
     airing status, tags) filled in from a secondary AniList lookup —
     see "Anime metadata" below.
   - **AniList** (manga; and any anime item added before this became
     TMDB-primary): synopsis, studios, full staff, characters with voice
     actors, relations (sequels/prequels/adaptations, clickable),
     recommendations (clickable), rankings, tags, streaming episode
     links, trailer, external links.
   - **Open Library** (books): description, authors (with bios), the info
     panel, subjects (plus people/places/time-period subject indexes),
     and a horizontal strip of every edition Open Library has on file
     (ISBNs, publishers, page counts, formats).
   - **MusicBrainz** (albums): the info panel (artist, labels, rating,
     etc.), genres/tags, full tracklist with durations, other releases/
     pressings, external links.

   Manually-entered items, or ones from a source without a rich-details
   integration, just show the stored overview — same as before.

   **Anime metadata — TMDB primary, AniList secondary:** anime search,
   add, seasons/episodes, images, and watch tracking all go through TMDB
   exactly like a TV show (`src/lib/providers/tmdb.ts`'s `searchAnime` is
   just its `tv` search). Separately, `getAnimeSupplement()` in
   `src/lib/providers/anilist.ts` does a best-effort title lookup against
   AniList to pull the handful of fields TMDB doesn't have — studios,
   tags, source material, format, and AniList's own airing status — and
   that supplement is merged onto the cached TMDB payload as
   `animeSupplement`. This lookup never blocks the add or the page: if
   AniList is down or has no match, the anime item still gets full
   TMDB-sourced seasons/episodes/tracking, just without that one extra
   section. Anime items added before this change (with
   `externalSource: "ANILIST"`) are left as they were and keep rendering
   through `AniListSections` — nothing is migrated automatically.

**How it's fetched**: each provider (`src/lib/providers/*.ts`) has a
`getRichDetails()` that pulls everything in as close to one request as
that API allows — TMDB's `append_to_response` bundles ~8 endpoints into
one call; AniList's GraphQL asks for everything in a single query; Open
Library and MusicBrainz genuinely need a few sequential requests since
their data is split across separate work/author/edition or
release-group/release/artist endpoints. The result is cached on the item
(`MediaItem.richMetadata`, a `Json` column) for a week
(`RICH_METADATA_TTL_MS` in `src/app/api/items/[id]/rich-details/route.ts`)
so the detail page doesn't hit the source API on every view — "Refresh"
forces an immediate re-fetch. Rendering is split one component per
provider (`src/components/detail/*Sections.tsx`) reading from a handful
of shared, provider-agnostic primitives (`shared.tsx`: the unified
`InfoPanel`, horizontal `PersonRow`/`PosterRow`/`LogoRow`/`TrailerRow`,
fact grids, pill rows) — adding a new provider means writing one new
`getRichDetails()` + one new `*Sections.tsx`, not touching the others.

Runtime and the full genre list on the *narrow* stored fields (search
only returns one genre) are still fetched once at add-time, same as
before — that's separate from the rich-details fetch above, which only
happens once the item exists and its detail page is opened.

### Episode & season tracking

TMDB shows **and anime** get real hierarchical tracking — each season
lists its episodes (fetched lazily per season), with a checkbox per
episode and a season-level toggle that fills or clears the whole season
in one click (shown as a filled/empty/half-filled circle so partial
progress is visible without expanding). An "Overall — X/Y episodes
watched" line with a progress bar sits above the season list. The last
episode of the last season is marked **Final** so you know when you've
reached the end of the series.

Anime items still on the legacy AniList path (added before anime moved
to TMDB) get the same tracking, just flat rather than hierarchical —
AniList doesn't model "seasons" of its own, so it's a single numbered
grid of episode toggles plus a "mark all watched" button, using the same
underlying storage as shows just under one implicit season. That grid
also marks the final episode once AniList reports the series as
finished.

Everything's stored in `MediaItem.episodeProgress` (`{ "1": [1,2,3], "2":
[1] }` — season number to watched-episode-numbers), and kept in sync with
the existing generic `progress`/`totalUnits` fields so the dashboard's
"Continue" progress bar and anywhere else that shows simple X/Y progress
doesn't need its own special case for shows/anime. This logic keys off
`externalSource` (`"TMDB"`), not media type, which is exactly why anime
picked up the full hierarchical tracking for free once it started
resolving through TMDB.

### High-resolution assets

Adding a title via a recommendation/similar/relation click never reuses
the small thumbnail those cards display (TMDB's w185, AniList's
"medium" tier) — `/api/items/find-or-create`'s POST handler always
fetches the title's full rich details first and takes the poster from
there, at the same resolution search-added items get (TMDB w780,
AniList's `extraLarge`). It also caches that rich-details response onto
the new item immediately, so its detail page — backdrop included — is
ready without a separate first-load fetch. `src/lib/upgradeCoverUrl.ts`'s
TMDB case matches any size tier in the URL (not just the one search
results happen to come in at), so this holds regardless of which size a
given provider response used.

## Collapsible sidebar

Toggle at the bottom of the sidebar, state persisted in `localStorage`.
Collapsed, it's icon-only; hovering an icon shows its label in a tooltip.

## Adding a new media type

1. Add the value to `MediaType` in `prisma/schema.prisma`, run `npm run db:push`.
2. Add an entry to `MEDIA_CONFIG` in `src/lib/mediaConfig.ts`.
3. Add a provider in `src/lib/providers/` and wire it into
   `src/lib/providers/index.ts`.

## Notes on scope and what's intentionally left simple

- **Games aren't a tracked media type.** The underlying schema covers
  books, movies, albums, shows, anime, and manga — adding more types is
  the one-file-plus-a-provider change described above, it just wasn't
  done automatically since it means picking a real metadata source.
- **History tab** shows stored timestamps (added/started/finished/updated),
  not a full change-by-change audit log. A proper history would need an
  `ItemEvent` table logging every status/rating change — a reasonable
  future addition, not implemented here.
- **Notifications** is a visual placeholder — there's no notification
  system (no scheduled jobs, no release-tracking) behind it yet.
- **"Remember me"** on login is currently cosmetic — NextAuth's JWT
  session lifetime is fixed in `auth-options.ts` rather than varied per
  login. Real support would mean issuing a shorter- or longer-lived token
  based on that checkbox.
- **TMDB search results don't include director/creator credits** — that's
  a separate `/credits` call per title, so those fields come back empty
  and are yours to fill in on the review step or item page.
- **No official public JustWatch API for direct lookups** — the "Find it"
  fallback link (for manually-added items, or media types without a
  watch-providers integration) goes to a JustWatch search rather than a
  direct title page. Movies/shows added via TMDB search get real
  provider data instead, as described above.
- **Watch-provider region is hardcoded to "US"** (`src/lib/providers/tmdb.ts`)
  — TMDB's watch/providers data is region-specific, and there's no user
  setting yet to change it. Making it configurable is a small addition
  (read from a user preference instead of a fixed default).
- This UI was built from a written design spec, not a verified visual
  reference of Achriom itself — treat it as "in that direction," not a
  pixel-for-pixel match.

## Planned Features

- [x] Manga support
- [ ] Podcast tracking
- [ ] User-specific settings
- [ ] Additional themes
- [ ] Per-user API keys
- [x] UI changes:
      - [x] fix it when clicking on items in "Recommended" or "Similar titles" when in Anime it add the item to shows 
      - [x] when it is set to watched the fav and star rating appears 
      - [x] add fav list per user 
      - [x] add icon to the ItemCard that indicate the item type next to the name , the icon is the same sa what is used in the side bar
      - [x] in the ItemCard remove the time and add the Studios before the year 
      - [x] remove Anime Details card not the Details card 
- [ ] server side caching 