/**
 * Minimal client for ntfy (https://ntfy.sh, or any self-hosted ntfy
 * instance) — a simple pub/sub push service. Publishing is just an HTTP
 * POST to `${serverUrl}/${topic}`; anything subscribed to that topic
 * (the ntfy phone/desktop app, a browser tab, etc.) gets the push.
 *
 * No SDK needed — it's a plain fetch. See https://docs.ntfy.sh/publish/.
 */

import { safeOutboundFetch } from "@/lib/security/outboundUrl";

export type NtfyConfig = {
  serverUrl: string | null;
  topic: string | null;
  authToken?: string | null;
};

export type NtfySendResult = { ok: boolean; error?: string };

function normalizeServerUrl(serverUrl: string | null | undefined): string {
  const url = (serverUrl || "https://ntfy.sh").trim().replace(/\/+$/, "");
  return url || "https://ntfy.sh";
}

// ntfy headers must be ASCII/Latin-1 — non-ASCII title/message text needs
// escaping or it'll throw when fetch tries to set the header. Simplest safe
// option: pass anything non-ASCII in the body instead of a header, and drop
// non-ASCII from the Title header specifically (ntfy also accepts a `X-Title`
// query-string-free alternative, but this keeps it to one code path).
function toAsciiHeaderValue(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[^\x20-\x7E]/g, "").trim() || "MediaShelf";
}

export async function sendNtfyNotification({
  config,
  title,
  message,
  clickUrl,
}: {
  config: NtfyConfig;
  title: string;
  message: string;
  clickUrl?: string;
}): Promise<NtfySendResult> {
  const topic = (config.topic || "").trim();
  if (!topic) return { ok: false, error: "No ntfy topic is set." };

  const base = normalizeServerUrl(config.serverUrl);
  const headers: Record<string, string> = {
    Title: toAsciiHeaderValue(title),
    Priority: "default",
    Tags: "calendar",
  };
  if (clickUrl) headers.Click = clickUrl;
  if (config.authToken) headers.Authorization = `Bearer ${config.authToken}`;

  try {
    const res = await safeOutboundFetch(`${base}/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers,
      body: message,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      // Do not reflect arbitrary upstream response bodies to the user.
      return { ok: false, error: `ntfy server responded with HTTP ${res.status}.` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Couldn't reach the ntfy server." };
  }
}
