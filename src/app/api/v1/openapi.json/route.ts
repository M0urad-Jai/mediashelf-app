import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "MediaShelf API",
    version: "1.0.0",
    description:
      "A Trakt-compatible REST API for MediaShelf. Endpoint naming, request/response shapes, pagination, and auth flows follow Trakt's public API where the underlying data model supports it. Media types beyond movies/shows (books, albums, games, manga) reuse the same envelope shape under their own resource names.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      SessionCookie: { type: "apiKey", in: "cookie", name: "next-auth.session-token" },
      BearerToken: { type: "http", scheme: "bearer", description: "Personal access token or OAuth2 access token" },
      OAuth2: {
        type: "oauth2",
        flows: {
          authorizationCode: {
            authorizationUrl: "/oauth/authorize",
            tokenUrl: "/api/v1/oauth/token",
            scopes: { read: "read library data", write: "modify library data" },
          },
          clientCredentials: { tokenUrl: "/api/v1/oauth/token", scopes: { read: "read owner account data" } },
        },
      },
    },
    schemas: {
      Ids: {
        type: "object",
        properties: { trakt: { type: "string" }, tmdb: { type: "string" }, imdb: { type: "string" }, anilist: { type: "string" } },
        additionalProperties: { type: "string" },
      },
      MediaEnvelope: {
        type: "object",
        description: 'One of "movie"/"show"/"book"/"album"/"game", keyed by media type',
        additionalProperties: { type: "object", properties: { title: { type: "string" }, year: { type: "integer" }, ids: { $ref: "#/components/schemas/Ids" } } },
      },
      SyncRequest: {
        type: "object",
        properties: {
          movies: { type: "array", items: { type: "object", properties: { ids: { $ref: "#/components/schemas/Ids" }, title: { type: "string" }, year: { type: "integer" }, rating: { type: "number" } } } },
          shows: { type: "array", items: { type: "object" } },
          books: { type: "array", items: { type: "object" } },
          albums: { type: "array", items: { type: "object" } },
          games: { type: "array", items: { type: "object" } },
        },
      },
      SyncResult: {
        type: "object",
        properties: { added: { type: "object", additionalProperties: { type: "integer" } }, not_found: { type: "object" } },
      },
      Error: { type: "object", properties: { error: { type: "string" } } },
    },
  },
  security: [{ SessionCookie: [] }, { BearerToken: [] }],
  paths: {
    "/tokens": {
      get: { summary: "List personal access tokens", security: [{ SessionCookie: [] }], responses: { "200": { description: "OK" } } },
      post: {
        summary: "Create a personal access token",
        security: [{ SessionCookie: [] }],
        requestBody: { content: { "application/json": { schema: { type: "object", properties: { name: { type: "string" }, scopes: { type: "array", items: { type: "string" } }, expiresInDays: { type: "integer" } } } } } },
        responses: { "201": { description: "Created — raw token returned once" } },
      },
    },
    "/tokens/{id}": {
      delete: { summary: "Revoke a personal access token", security: [{ SessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "204": { description: "Revoked" } } },
    },
    "/oauth/clients": {
      get: { summary: "List your OAuth2 applications", security: [{ SessionCookie: [] }], responses: { "200": { description: "OK" } } },
      post: { summary: "Register an OAuth2 application", security: [{ SessionCookie: [] }], responses: { "201": { description: "Created — client secret returned once" } } },
    },
    "/oauth/authorize": {
      get: { summary: "Get consent-screen info for a client", parameters: [{ name: "client_id", in: "query", required: true, schema: { type: "string" } }, { name: "redirect_uri", in: "query", required: true, schema: { type: "string" } }], responses: { "200": { description: "OK" } } },
      post: { summary: "Approve authorization, issue a code", security: [{ SessionCookie: [] }], responses: { "200": { description: "OK — { code, redirect_uri }" } } },
    },
    "/oauth/token": {
      post: {
        summary: "Exchange a code/refresh token for an access token",
        requestBody: { content: { "application/json": { schema: { type: "object", properties: { grant_type: { type: "string", enum: ["authorization_code", "refresh_token", "client_credentials"] }, client_id: { type: "string" }, client_secret: { type: "string" }, code: { type: "string" }, redirect_uri: { type: "string" }, refresh_token: { type: "string" } } } } } },
        responses: { "200": { description: "OK" }, "400": { description: "invalid_grant / invalid_client" } },
      },
    },
    "/oauth/revoke": { post: { summary: "Revoke a token", responses: { "200": { description: "OK" } } } },
    "/users/settings": { get: { summary: "Current user's profile", responses: { "200": { description: "OK" } } } },
    "/search": {
      get: {
        summary: "Search the library, or look up by external id",
        parameters: [
          { name: "query", in: "query", schema: { type: "string" } },
          { name: "type", in: "query", schema: { type: "string" }, description: "comma-separated resource names, e.g. movies,shows" },
          { name: "id_type", in: "query", schema: { type: "string" }, description: "e.g. tmdb, imdb, anilist" },
          { name: "id", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "OK" } },
      },
    },
    "/movies/{id}": { get: { summary: "Get a movie", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "id_type", in: "query", schema: { type: "string" } }], responses: { "200": { description: "OK" }, "404": { description: "Not found" } } } },
    "/shows/{id}": { get: { summary: "Get a show or anime", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "id_type", in: "query", schema: { type: "string" } }], responses: { "200": { description: "OK" }, "404": { description: "Not found" } } } },
    "/calendar/{start}/{days}": { get: { summary: "Upcoming releases/episodes/rewatches", parameters: [{ name: "start", in: "path", required: true, schema: { type: "string", format: "date" } }, { name: "days", in: "path", required: true, schema: { type: "integer" } }], responses: { "200": { description: "OK" } } } },
    "/sync/collection": {
      get: { summary: "Get the full library", responses: { "200": { description: "OK" } } },
      post: { summary: "Add/create items in the library", requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/SyncRequest" } } } }, responses: { "200": { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/SyncResult" } } } } } },
    },
    "/sync/collection/remove": { post: { summary: "Remove (delete) items", responses: { "200": { description: "OK" } } } },
    "/sync/watchlist": {
      get: { summary: "Get watchlist (status = PLANNED)", responses: { "200": { description: "OK" } } },
      post: { summary: "Add items to the watchlist", responses: { "200": { description: "OK" } } },
    },
    "/sync/watchlist/remove": { post: { summary: "Remove items from the watchlist", responses: { "200": { description: "OK" } } } },
    "/sync/favorites": {
      get: { summary: "Get favorites", responses: { "200": { description: "OK" } } },
      post: { summary: "Add favorites", responses: { "200": { description: "OK" } } },
    },
    "/sync/favorites/remove": { post: { summary: "Remove favorites", responses: { "200": { description: "OK" } } } },
    "/sync/ratings": {
      get: { summary: "Get rated items", responses: { "200": { description: "OK" } } },
      post: { summary: "Rate items (0-5, half-star steps)", responses: { "200": { description: "OK" } } },
    },
    "/sync/ratings/remove": { post: { summary: "Clear ratings", responses: { "200": { description: "OK" } } } },
    "/sync/history": {
      get: {
        summary: "Get watch history",
        parameters: [
          { name: "start_at", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "end_at", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "OK" } },
      },
      post: { summary: "Log a watch event", responses: { "200": { description: "OK" } } },
    },
    "/sync/history/remove": { post: { summary: "Remove history events", responses: { "200": { description: "OK" } } } },
    "/sync/playback": {
      get: { summary: "Get in-progress playback", responses: { "200": { description: "OK" } } },
      post: { summary: "Update playback progress", responses: { "200": { description: "OK" } } },
    },
    "/sync/playback/{id}": { delete: { summary: "Clear playback progress", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "204": { description: "Cleared" } } } },
    "/lists": {
      get: { summary: "Get your custom lists", responses: { "200": { description: "OK" } } },
      post: { summary: "Create a list", responses: { "201": { description: "Created" } } },
    },
    "/lists/{id}/items": {
      get: { summary: "Get items in a list", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "OK" } } },
      post: { summary: "Add items to a list", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "OK" } } },
    },
    "/webhooks": {
      get: { summary: "List webhook subscriptions", responses: { "200": { description: "OK" } } },
      post: { summary: "Create a webhook subscription", responses: { "201": { description: "Created — signing secret returned once" } } },
    },
    "/webhooks/{id}": { delete: { summary: "Delete a webhook", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "204": { description: "Deleted" } } } },
  },
};

export async function GET() {
  return NextResponse.json(spec);
}
