# MediaShelf

A self-hosted library tracker for books, movies, albums, shows, anime, and manga.
Per-user accounts, search-to-add against free metadata APIs, item detail pages,
collections, statistics, calendar of upcoming releases, and a Trakt-shaped
public REST API for external integrations.

A companion Jellyfin plugin lives in a separate repository
([M0urad-Jai/jellyfin-plugin-mediashelf](https://github.com/M0urad-Jai/jellyfin-plugin-mediashelf))
and pushes watch activity into your MediaShelf instance.

## Quick start (production / self-hosting)

MediaShelf runs as a single Next.js process against Postgres and (optionally)
Redis, with an SMTP relay for transactional mail. The simplest path is Docker
Compose for the data services and `npm start` for the app, or you can run
everything in containers.

### 1. Get the code

```bash
git clone https://github.com/M0urad-Jai/mediashelf-app.git
cd mediashelf
cp .env.example .env
```

### 2. Generate the secrets that must be backed up

Three values in `.env` are the only thing standing between an attacker with a
database dump and your data. **Back them up. Loss is permanent — there is no
recovery path.**

```bash
echo "NEXTAUTH_SECRET=$(openssl rand -base64 32)" >> .env
echo "ENCRYPTION_KEY=$(openssl rand -base64 32)" >> .env
echo "BLIND_INDEX_KEY=$(openssl rand -base64 32)" >> .env
```

The three serve different purposes — see the table in `.env.example` for
details. The other settings (`DATABASE_URL`, `SMTP_*`, `NEXTAUTH_URL`,
`TMDB_API_KEY`) can be filled in alongside them.

### 3. Start the data services

```bash
docker compose up -d
```

This starts Postgres, Redis, and a self-hosted SMTP relay on
`localhost:2525`. The app degrades gracefully if Redis is unreachable
(drops caching and uses a process-local rate-limit fallback), so Redis is
optional for a personal deployment.

### 4. Apply the schema and start the app

```bash
npm install
npx prisma generate
npx prisma db push
npm run build
npm start
```

Visit `http://localhost:3000` (or whatever `NEXTAUTH_URL` is set to) and
create the first account. The first registered user is just a normal user;
there is no admin role in v0.0.1.

### 5. (Optional) Get a TMDB API key

Books, albums, and manga search work with no key. Movies, shows, and anime
need TMDB:

1. Create an account at https://www.themoviedb.org
2. Settings → API → request a key ("Developer", any use case)
3. Copy the **API Key (v3 auth)** into `TMDB_API_KEY` in `.env`

Without it, movie/show/anime search returns nothing — use the "Enter
manually" tab in the add-item modal instead.

### 6. (Optional) Email that actually reaches users

The default `SMTP_*` values point at the bundled mailserver
(`localhost:2525`, no auth) so registration confirmation emails go through
during local development. Password-reset email workflows are not implemented
in this release; do not rely on this SMTP configuration for account recovery. To actually deliver
mail to Gmail / Outlook / etc., point `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, and `SMTP_PASS` at a real relay (Mailgun, SES, your own
Postfix, etc.) and set `NEXTAUTH_URL` to the URL the browser uses.

## Security notes for self-hosting

- Set a unique, strong `POSTGRES_PASSWORD` in `.env`; the example value is a placeholder.
- PostgreSQL and Redis ports are bound to `127.0.0.1` by the Compose file. Do not expose them publicly.
- Set `TRUST_PROXY_HEADERS=true` only when a trusted reverse proxy overwrites `X-Forwarded-For` and `X-Real-IP`.
- User-configured webhook and ntfy URLs are restricted to public HTTP(S) destinations. For a private self-hosted ntfy endpoint, add its exact hostname to `OUTBOUND_HOST_ALLOWLIST` and understand that this grants that host access to outbound requests.
- Run `npx prisma db push` after upgrading the schema.

## Quick start (development)

```bash
npm install
cp .env.example .env
# replace the placeholder secrets before starting services
docker compose up -d
# fill in the three secrets (see above) + optionally TMDB_API_KEY
npm run db:push
npm run db:seed    # optional — creates you@example.com / password123
npm run dev
```

`npm run dev` runs Next.js on `:3000` with hot reload. Other scripts:

- `npm run build` — `prisma generate && next build` (prisma client must be
  generated before each build; the script chains this for you).
- `npm run lint` — `next lint` (Next's defaults; no custom ESLint config).
- `npm run db:studio` — Prisma Studio.
- `npm run db:migrate` — `prisma migrate dev` (use once you have
  migrations; `db:push` is fine for solo development).

There is no test suite. The repo has no `tests/`, no `__tests__/`, no
Vitest or Jest config.

## Public API

A Trakt-shaped REST API lives at `/api/v1/`. OAuth client-credentials flow,
personal access tokens, and the usual sync endpoints (`/sync/collection`,
`/sync/history`, `/sync/ratings`, `/sync/playback`, `/sync/favorites`,
`/sync/watchlist`) are all there, plus webhooks signed with HMAC-SHA256
for outbound event delivery. See
[`src/app/api/v1/`](https://github.com/M0urad-Jai/mediashelf-app/tree/main/src/app/api/v1)
for the route definitions; an OpenAPI document is served at
`/api/v1/openapi.json`.

The companion Jellyfin plugin uses `collection`, `history`, `ratings`, and
`playback`. Per-episode playback percent is intentionally **not** synced —
only the "episode watched" event.

## What's in v0.0.1

- Seven media types: books, movies, albums, shows, anime, manga, games.
- Per-user accounts with NextAuth (JWT sessions, bcrypt password hashing,
  optional TOTP-based 2FA).
- Encryption at rest for email, display name, and item notes
  (AES-256-GCM, key in `ENCRYPTION_KEY`).
- Trakt-shaped public REST API with OAuth + personal access tokens.
- Webhooks (HMAC-SHA256 signed).
- Calendar of upcoming releases / episode air dates.
- Collections (curated lists).
- Statistics dashboard.
- ntfy-based push notifications for due calendar events (configurable
  ntfy server, default `https://ntfy.sh`).

## Honest scope — what v0.0.1 doesn't do

These are intentional gaps in this release, not oversights:

- **Notifications tab is a placeholder.** The bell icon in the header opens
  an empty panel; the only notifications actually wired up are the
  server-side ntfy push for due calendar events.
- **History tab shows stored timestamps**, not a change-by-change audit
  log. A proper history would need a new `ItemEvent` table.
- **TMDB watch-provider region is hardcoded to "US"** in
  `src/lib/providers/tmdb.ts`. Making it user-configurable is a small
  change.
- **"Remember me" on login is cosmetic** — NextAuth's JWT session
  lifetime is fixed in `auth-options.ts` rather than varied per login.
- **No fuzzy matching on the Jellyfin-plugin sync fallback** — title+year
  lookups in `src/lib/sync.ts` do straight `findFirst` queries. If you
  need fuzzy matching for the plugin's fallback path, that's a future
  change.
- **`isFavorite` is server-enforced to be true only while status is
  `COMPLETED`** and auto-clears if status moves away. The UI doesn't
  enforce this; the server is the source of truth.

## License

MIT — see [`LICENSE`](./LICENSE) for the full text.
