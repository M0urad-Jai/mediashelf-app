# MediaShelf — File Map

A per-file log of what each part of the codebase does, generated after the
anime→TMDB migration (anime is now tracked as a TV show, with AniList kept
as a secondary enrichment source — see `README.md` for the full writeup).

---

## Root / config

| File | Functionality |
|---|---|
| `package.json` / `package-lock.json` | Next.js 14 app dependencies + npm scripts (`dev`, `build`, `db:push`, `db:seed`, etc.). |
| `next.config.mjs` | Next.js config — allows images from any HTTPS host (provider covers/posters), disables Next's image proxy/resize (`unoptimized: true`) so a slow provider CDN can't stall the dev server, and caches optimized images for a week. |
| `tailwind.config.ts` | Tailwind design tokens (dark-mode-first "Achriom-style" palette, fonts, radii) shared by every component's `className`s. |
| `postcss.config.mjs` | PostCSS pipeline (Tailwind + autoprefixer) for `globals.css`. |
| `tsconfig.json` | TypeScript compiler options + the `@/*` path alias used throughout `src/`. |
| `next-env.d.ts` | Auto-generated Next.js/TypeScript ambient types — not hand-edited. |
| `docker-compose.yml` | Local Postgres + a self-hosted Postfix SMTP relay (`mailserver`) used for the email-verification flow instead of a third-party provider. |
| `.env.example` | Template for required/optional environment variables (DB url, auth/encryption secrets, `TMDB_API_KEY`, SMTP settings, etc.). |
| `.gitignore` | Standard ignores — `node_modules/`, `.next/`, `.env`, logs. |
| `README.md` | Project overview: stack, setup steps, encryption model, rich-details architecture, episode/season tracking, high-res asset handling. |
| `FILE_MAP.md` | This file. |

## `prisma/`

| File | Functionality |
|---|---|
| `schema.prisma` | Data model: `User`, `MediaItem` (the single generic model for all 7 media types via a `type` discriminator), `Collection`/`CollectionItem`, `CalendarEvent`, `EmailVerificationToken`, plus the `MediaType`/`ItemStatus`/`QueuePriority`/`CalendarEventType` enums. `MediaItem.episodeProgress` is the shared season→watched-episodes JSON map used by both shows and anime. `MediaItem.isFavorite` is the per-user favorite flag (implicitly user-scoped since every row already belongs to one user), meant to only be `true` while status is `COMPLETED`. |
| `seed.ts` | Seeds one demo user (`you@example.com` / `password123`) and a handful of sample library items (one per media type) for local dev. |

---

## `src/app/` — pages (App Router)

| File | Functionality |
|---|---|
| `layout.tsx` | Root HTML layout — fonts (Inter, IBM Plex Mono), global CSS, wraps everything in `Providers` + `AppShell`. |
| `page.tsx` | Dashboard/home page — "Continue" progress cards, recently updated items, per-type icons/verbs (watching/reading/listening/playing). |
| `globals.css` | Global styles: CSS custom properties for the dark/light design system, base element resets, a few shared utility classes (`.surface-card`, `.skeleton`, `.progress-fill`, etc.). |
| `icon.svg` | App favicon. |
| `not-found.tsx` | Custom 404 page. |
| `middleware.ts` *(src root, not app/)* | Redirects unauthenticated visitors away from protected **page** routes (API routes handle their own 401s separately via `requireUserId`). |
| `login/page.tsx` | Sign-in form (NextAuth credentials provider). |
| `register/page.tsx` | Account creation form. |
| `verify-email/page.tsx` | Landing page for the emailed verification link; consumes the token and updates session state. |
| `onboarding/page.tsx` | First-run wizard — favorite media types, default status, calendar/notification opt-ins; writes `User.onboardingPreferences`. |
| `account/page.tsx` | Change-password form (separate from the broader Settings page). |
| `profile/page.tsx` | Public-ish profile view — avatar, display name, per-type counts. |
| `settings/page.tsx` | Tabbed settings shell wiring together the `components/settings/*Tab.tsx` panels. |
| `library/page.tsx` | "All items" library view across every media type, with grid/list toggle and status filter. |
| `favorites/page.tsx` | Dedicated Favorites view — same filter/search/sort/grid-list UI as `library/page.tsx`, scoped to the current user's own favorited items via `GET /api/items?favorite=1`. |
| `library/[type]/page.tsx` | Single-media-type library view (e.g. `/library/anime`), same grid/list + status filtering, scoped to one `MediaType`. |
| `library/[type]/[id]/page.tsx` | **The item detail page.** Status/rating/queue/notes controls, rewatch logging, calendar-tracking toggle, poster picker, prev/next sibling nav, and delegates the provider-specific content to `RichSections` (which picks `TmdbSections`/`AniListSections`/etc. based on `externalSource`). Also owns `buildFullyWatchedEpisodeProgress` (what "mark everything watched" means for a show/anime) and `updateEpisodeProgress` (keeps `progress`/`totalUnits`/`status` in sync with per-episode toggles). |
| `search/page.tsx` | Cross-library search page (title/creator/genre) — separate from the *external* provider search used when adding a new item. |
| `collections/page.tsx` | List of the user's collections (custom groupings of library items). |
| `collections/[id]/page.tsx` | One collection's contents — add/remove items, rename, delete. |
| `collection/[id]/page.tsx` | **Singular** — a *TMDB* collection (e.g. a film franchise) surfaced from a movie's detail page, read-only browsing of its member titles. |
| `person/[id]/page.tsx` | A TMDB person's bio + combined credit list, linked from cast/crew rows on movie/show/anime detail pages. |
| `calendar/page.tsx` | Month-view calendar of upcoming releases/episodes/rewatches, backed by `CalendarEvent`. |
| `statistics/page.tsx` | Dashboard charts (Recharts) — items by type/status, ratings distribution, etc. |

## `src/app/api/` — route handlers

| File | Functionality |
|---|---|
| `auth/[...nextauth]/route.ts` | NextAuth's catch-all handler, wired to `authOptions`. |
| `auth/resend-verification/route.ts` | Re-sends the email-verification link (rate-limited). |
| `auth/verify-email/route.ts` | Consumes a verification token from the emailed link. |
| `register/route.ts` | Creates a new account (hashes password, encrypts PII, sends verification email). |
| `account/route.ts` | `DELETE` — permanently deletes the account and all owned data. |
| `account/password/route.ts` | Changes the account password (requires current password). |
| `account/export/route.ts` | Exports the user's library as JSON or CSV. |
| `account/notifications/route.ts` | Reads/updates ntfy push-notification settings (server URL, topic, auth token). |
| `account/notifications/test/route.ts` | Sends a one-off test ntfy notification. |
| `account/2fa/route.ts` | Current TOTP 2FA status for the settings page. |
| `account/2fa/setup/route.ts` | Begins 2FA setup — generates a TOTP secret + QR code. |
| `account/2fa/verify/route.ts` | Confirms a TOTP code to finish enabling 2FA, issues backup codes. |
| `account/2fa/disable/route.ts` | Turns 2FA off (requires current password). |
| `account/2fa/backup-codes/route.ts` | Regenerates one-time backup codes. |
| `profile/route.ts` | Reads/updates display name + avatar. |
| `onboarding/route.ts` | Saves the first-run wizard's choices, marks onboarding complete. |
| `meta/route.ts` | Public, unauthenticated — app version info for the Help & Support tab. |
| `items/route.ts` | `GET` — list/filter/sort the signed-in user's library items (`type`, `status`, `search`, `sort`, and `favorite=1` to scope to this user's own favorited items). `POST` — create a new item (manual entry or the base fields from a search result). |
| `items/find-or-create/route.ts` | `GET` — check whether an external id is already in the library (used by "related title" clicks). `POST` — quick-adds a related/recommended title, fetching full rich details first for a high-res cover. **Anime now resolves through TMDB here (with an AniList supplement merged in) instead of AniList directly.** |
| `items/[id]/route.ts` | `GET`/`PATCH`/`DELETE` for a single item — status, rating, notes, progress, episodeProgress, `isFavorite`, etc. `isFavorite` is enforced server-side to only ever be `true` while status is/becomes `COMPLETED` (auto-cleared if status moves away from it), on top of the UI hiding the favorite/rating controls until then. |
| `items/[id]/rich-details/route.ts` | Fetches (and caches on the item, with a 7-day TTL) the full provider payload for the detail page. **Anime fetches TMDB's `tv` rich details and merges in a best-effort AniList supplement (studios/tags/source/format/airing status); legacy `ANILIST`-sourced anime items still resolve through the AniList path.** |
| `items/[id]/season/[seasonNumber]/route.ts` | Full episode list for one season, fetched lazily when a season is expanded on the detail page. **Now serves both `SHOW` and `ANIME` items sourced from TMDB.** |
| `items/[id]/media-info/route.ts` | Cast + streaming-availability lookup (TMDB) for the detail page. |
| `items/[id]/calendar-sync/route.ts` | Enables/disables auto-synced calendar tracking for an item. |
| `search/external/route.ts` | `GET` — routes a search query to the right provider based on `MediaType` (`src/lib/providers/index.ts`). |
| `search/details/route.ts` | `GET` — one-off TMDB lookup for full genre list + runtime at add-time (search results only carry one genre, no runtime). **Now accepts `ANIME` in addition to `MOVIE`/`SHOW`, mapped to TMDB's `tv` endpoint.** |
| `collections/route.ts` | List/create collections. |
| `collections/[id]/route.ts` | Rename/delete a collection. |
| `collections/[id]/items/route.ts` | Add an item to a collection. |
| `collections/[id]/items/[itemId]/route.ts` | Remove an item from a collection. |
| `collection/[id]/route.ts` | A TMDB collection's full member list (for the "Part of a collection" link). |
| `person/[id]/route.ts` | A TMDB person's bio + credits, for cast/crew links. |
| `calendar/route.ts` | List/create calendar events. |
| `calendar/[id]/route.ts` | Update/delete a single calendar event. |
| `stats/route.ts` | Aggregated data backing the statistics page's charts. |
| `notifications/check-due/route.ts` | Sweeps calendar events whose date has arrived and pushes an ntfy notification for each. |

---

## `src/components/`

| File | Functionality |
|---|---|
| `AppShell.tsx` | Top-level authenticated layout — sidebar + header + mobile nav, route-based visibility. |
| `Providers.tsx` | Wraps the app in `SessionProvider`, `ThemeProvider`, `ToastProvider`, `PreferencesProvider`, `UserProfileProvider`. |
| `Sidebar.tsx` | Collapsible desktop navigation (dashboard, library per type, calendar, statistics, collections, favorites) — per-type nav icons come from the shared `MEDIA_ICONS` in `mediaConfig.ts`. |
| `Header.tsx` | Top bar — search shortcut, quick-add button, notification bell. |
| `MobileNav.tsx` | Bottom tab bar for small screens. |
| `MobileFab.tsx` | Floating "add item" button on mobile, opens `AddItemModal`. |
| `AddItemModal.tsx` | The "Add to Library" modal — per-type external search (debounced), quick-add on click, "in library" badges, TMDB-key hint (now shown for movies/shows/**and anime**), manual-entry fallback. |
| `ItemCard.tsx` | Poster-forward library grid card — cover, title (with a small media-type icon from `MEDIA_ICONS`), status stamp, rating badge, studio/label/publisher + year line (via `getPrimaryStudio`), quick delete. |
| `RatingStars.tsx` | Reusable 0–5 half-star rating control (read-only or editable). |
| `StatusStamp.tsx` | Small colored pill for `ItemStatus` (Planned/Watching/Watched/DNF etc., worded per media type). |
| `EmptyState.tsx` | Generic "nothing here yet" placeholder with an optional add-button. |
| `AuthIllustration.tsx` | Purely decorative gradient/icon illustration on the login/register/verify pages. |
| `EmailVerificationBanner.tsx` | Persistent banner prompting an unverified user to check their email. |
| `NotificationPoller.tsx` | Client-side timer that calls `/api/notifications/check-due` every 10 minutes while the app is open. |
| `CalendarEventModal.tsx` | Create/edit a calendar event (release, episode, or rewatch), with an optional linked library item. |
| `ToastProvider.tsx` | App-wide toast notification context (`success`/`error`/`info`). |
| `ThemeProvider.tsx` | Dark/light theme context + toggle, persisted client-side. |
| `PreferencesProvider.tsx` | Font size, accent color, reduced motion, and high-contrast preference context. |
| `UserProfileProvider.tsx` | Fetches and caches the signed-in user's profile (name/avatar/email) for use across the app. |
| `ProfileMenu.tsx` | Header dropdown — profile/settings links, sign out. |
| `PosterPickerModal.tsx` *(in `detail/`)* | Lets the user pick an alternate poster from every candidate the current provider has on file. |
| `RelatedAddDialog.tsx` *(in `detail/`)* | Confirmation dialog shown before adding a clicked recommendation/similar/related title that isn't already in the library. |

### `src/components/detail/` — provider-specific rich-details rendering

| File | Functionality |
|---|---|
| `shared.tsx` | Provider-agnostic building blocks used by every `*Sections.tsx`: `Section`, `Prose`, `PillRow`, `FactGrid`, `PersonRow`, `PosterRow`, `ImageStrip`, `LogoRow`, `ExternalLinksRow`, `TrailerRow`, the unified `InfoPanel`, and formatting helpers (`formatMoney`, `formatRuntime`, `formatDuration`). |
| `TmdbSections.tsx` | Renders TMDB rich details for movies, shows, and anime: overview, genres, a single shared info panel (director/writer/producer + network/production-company logos, and — for anime — format/source/AniList airing status/studios folded in rather than a separate card), cast/crew, collection link, hierarchical season/episode tracking (`SeasonRow`, with per-episode and per-season watch toggles and a **"Final"** badge on the last episode of the last season), trailers, keywords, recommendations/similar, external links. Recommendations/similar titles preserve the *actual* media type of the item being viewed (via an `itemType` prop) instead of collapsing anime to a generic show. |
| `AniListSections.tsx` | Renders AniList rich details — used for **manga**, and for any **anime item added before the TMDB migration** (`externalSource: "ANILIST"`). Synopsis, studios, staff, characters + voice actors, relations, recommendations, rankings, tags, streaming episode links, trailer, external links, and a flat (non-hierarchical) episode-tracking grid with a **"Final"** episode indicator once AniList reports the series finished. Recommendation/relation clicks preserve their real AniList media type (anime vs. manga) instead of assuming anime. |
| `OpenLibrarySections.tsx` | Renders Open Library rich details for books — authors (with bios), info panel, subject index, and every edition on file. |
| `MusicBrainzSections.tsx` | Renders MusicBrainz rich details for albums — artist/label info panel, tracklist with durations, other releases/pressings, external links. |
| `GameSections.tsx` | Renders RAWG rich details for games — release info, screenshots, platforms, stores, trailers. |

### `src/components/settings/`

| File | Functionality |
|---|---|
| `shared.tsx` | Shared settings-page primitives: `SectionCard`, `Field`, `Toggle`. |
| `ProfileTab.tsx` | Edit display name + avatar (client-side resized before upload). |
| `SecurityTab.tsx` | Password change, 2FA setup/disable, backup codes, active-session sign-out. |
| `AppearanceTab.tsx` | Theme (dark/light) and accent-color pickers, font size. |
| `AccessibilityTab.tsx` | Reduced-motion and high-contrast toggles. |
| `NotificationsTab.tsx` | ntfy server/topic/auth-token configuration + "send test notification". |
| `DataPrivacyTab.tsx` | Export library data (JSON/CSV), link to account deletion. |
| `HelpTab.tsx` | Static help/support content — docs link, bug report, feature request. |

---

## `src/lib/`

| File | Functionality |
|---|---|
| `mediaConfig.ts` | `MEDIA_CONFIG` — the single source of truth for how each `MediaType` is labeled/slugged/unit-counted in the UI (adding a new media type is meant to only require one entry here + one Prisma enum value). Also exports `MEDIA_ICONS` — the one lucide-react icon per media type, shared by the sidebar, dashboard, and `ItemCard` so the icon is always visually consistent. |
| `calendarConfig.ts` | Same "one config object" pattern as `mediaConfig.ts`, but for `CalendarEventType` (label, color, icon per event kind). |
| `calendarSync.ts` | Computes future release/episode dates from a provider's rich-details payload and replaces the item's auto-generated `CalendarEvent`s with a fresh set (manually-scheduled rewatches are untouched). Already keys off `externalSource === "TMDB"`, so anime picked up automatic calendar sync for free once it started resolving through TMDB. |
| `findLinks.ts` | Builds the "View on…" / "Find where to watch/read/listen/play" link+label shown on the detail page. **Now bases the label on the item's actual `externalSource`** (not just its `MediaType`), so legacy AniList-sourced anime still says "View on AniList" while new TMDB-sourced anime says "View on TMDB". |
| `upgradeCoverUrl.ts` | Bumps a provider's cover-image URL from search-result thumbnail size up to a larger tier right before it's persisted as an item's permanent cover. |
| `primaryStudio.ts` | `getPrimaryStudio()` — pulls the "Studio Ghibli"-style credit shown on `ItemCard` (production company/network for movies/shows, main AniList studio for anime, label for albums, publisher for books, developer for games) out of the cached `richMetadata`, falling back to the plain `creator` field when there's nothing better. |
| `quickAdd.ts` | One-call "add this search result to the library" used by `AddItemModal` — does the one-off TMDB genre/runtime enrichment call for movies/shows/**anime**, then `POST /api/items`. |
| `serialize.ts` | Decrypts encrypted-at-rest fields (`notes`, user `email`/`name`) right before a `MediaItem`/`User`/`CalendarEvent` goes out over the API — the only place that ciphertext becomes plaintext. |
| `crypto.ts` | AES-256-GCM field-level encryption/decryption + the deterministic "blind index" HMAC used for email lookup without storing email in a directly reversible lookup key. |
| `auth.ts` | `getCurrentUserId()` — the one place session→user-id resolution happens, so every route just calls this instead of hardcoding a user. |
| `auth-options.ts` | NextAuth configuration — credentials provider, password/TOTP verification, JWT session shape. |
| `requireUser.ts` | `requireUserId()` — the standard "get the signed-in user id or return a 401" guard used at the top of every API route. |
| `totp.ts` | TOTP secret generation, `otpauth://` URI building, code verification, backup-code generation/hashing/consumption. |
| `emailVerification.ts` | Generates/consumes email-verification tokens (only a SHA-256 hash is stored) and sends the verification email. |
| `mailer.ts` | Thin nodemailer wrapper pointed at the docker-compose SMTP relay. |
| `ntfy.ts` | Minimal ntfy push-notification client — a plain HTTP POST, no SDK. |
| `notifications/checkDueEvents.ts` | Finds calendar events whose date has arrived and haven't notified yet, sends one ntfy push per event, and marks them notified. |
| `resizeImage.ts` | Client-side image resize to a small square JPEG data URL, used for avatar uploads. |
| `useEscapeKey.ts` | Shared "Escape closes this" hook used by every modal/dropdown. |
| `useScrollDirection.ts` | Tracks scroll direction (for hide-on-scroll header/nav behavior). |

### `src/lib/providers/` — external metadata integrations

| File | Functionality |
|---|---|
| `types.ts` | The shared `ExternalResult` shape every provider's search function returns. |
| `index.ts` | `searchExternal(type, query)` — routes a search request to the right provider based on `MediaType`. **`ANIME` now routes to TMDB's `searchAnime` instead of AniList's.** |
| `tmdb.ts` | TMDB integration — search (movies/shows, **and now anime via the same `tv` search**), one-off genre/runtime lookup, IMDb id lookup, full `getRichDetails()` (credits/videos/images/keywords/recommendations/similar/external ids/watch providers/certifications in one `append_to_response` call), per-season episode lists (`getSeasonDetails`), person bio+credits, and TMDB "collection" details. |
| `anilist.ts` | AniList GraphQL integration — manga search (primary) and anime search (kept for legacy/manga use), full `getRichDetails()` (studios, staff, characters+VAs, relations, recommendations, rankings, tags, streaming episodes, airing schedule). **New: `getAnimeSupplement(title, year)`** — a best-effort secondary lookup used only for TMDB-primary anime items, returning just the fields TMDB doesn't have (format, source material, studios, tags, AniList's own airing status). |
| `openLibrary.ts` | Open Library integration — book search + `getRichDetails()` (authors with bios, subjects, every edition on file). |
| `musicbrainz.ts` | MusicBrainz + Cover Art Archive integration — album search + `getRichDetails()` (artist, labels, tracklist, other releases). |
| `rawg.ts` | RAWG integration — game search + `getRichDetails()` (platforms, stores, screenshots, tagline). |
| `Jikan.ts` | A MyAnimeList/Jikan API type + helper — **currently unused/dead code** (not imported anywhere); AniList was chosen as the actual anime/manga provider instead (see the comment at the top of `anilist.ts` explaining why). Left in place but not wired up. |

---

## `src/types/`

| File | Functionality |
|---|---|
| `next-auth.d.ts` | Module augmentation adding `id` (and other custom fields) to NextAuth's `Session`/`JWT` types. |

## `src/instrumentation.ts`

Next.js instrumentation hook (`register()`), called once when the server process starts — kicks off best-effort background delivery of calendar notifications so pushes still go out even if no browser tab has the app open (the primary delivery path is the client-side `NotificationPoller`).

---

### Anime-migration touch points (quick index)

Files changed to make anime TMDB-primary with AniList as secondary enrichment:
`providers/tmdb.ts`, `providers/anilist.ts`, `providers/index.ts`,
`api/search/details/route.ts`, `api/items/find-or-create/route.ts`,
`api/items/[id]/rich-details/route.ts`, `api/items/[id]/season/[seasonNumber]/route.ts`,
`lib/quickAdd.ts`, `components/AddItemModal.tsx`, `components/detail/TmdbSections.tsx`,
`components/detail/AniListSections.tsx`, `lib/findLinks.ts`, `app/library/[type]/[id]/page.tsx`,
`README.md`.

### Fixes/UI-improvements touch points (quick index)

1. **Recommended/Similar navigation preserving anime's media type** —
   `components/detail/TmdbSections.tsx` (new `itemType` prop, `relatedRef`
   fix), `components/detail/AniListSections.tsx` (recommendations no
   longer hardcode `"ANIME"`), `providers/anilist.ts` (recommendation
   query/type now carries AniList's own media type),
   `app/library/[type]/[id]/page.tsx` (passes `itemType` through).
2. **Favorite/rating shown only once Completed** —
   `app/library/[type]/[id]/page.tsx`.
3. **User-specific favorites** — `prisma/schema.prisma`
   (`MediaItem.isFavorite`), `api/items/[id]/route.ts` (server-side
   enforcement), `api/items/route.ts` (`favorite=1` filter),
   `app/favorites/page.tsx` (new dedicated page),
   `components/Sidebar.tsx` (nav entry).
4. **Media-type icon on ItemCard** — `lib/mediaConfig.ts` (new shared
   `MEDIA_ICONS`, deduplicated out of `Sidebar.tsx`/`app/page.tsx`),
   `components/ItemCard.tsx`.
5. **ItemCard metadata line (studio • year, no runtime)** — new
   `lib/primaryStudio.ts`, `components/ItemCard.tsx`.
6. **Removed the separate "Anime Details" card** —
   `components/detail/TmdbSections.tsx` (facts/studios folded into the
   shared Details panel).
