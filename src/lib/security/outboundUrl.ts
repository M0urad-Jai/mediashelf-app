import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import * as http from "node:http";
import * as https from "node:https";

type ResolvedTarget = { url: URL; address: string; family: 4 | 6 };

function ipv4Private(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) || (a === 100 && b >= 64 && b <= 127) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) || (a === 203 && b === 0 && p[2] === 113);
}

function ipv6Private(ip: string): boolean {
  const value = ip.toLowerCase().split("%")[0];
  if (value === "::" || value === "::1" || value.startsWith("fc") || value.startsWith("fd") ||
      /^fe[89ab]/.test(value) || value.startsWith("ff") || value.startsWith("2001:db8:")) return true;
  const mapped = value.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? ipv4Private(mapped[1]) : false;
}

function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !ipv4Private(address);
  if (version === 6) return !ipv6Private(address);
  return false;
}

async function resolveTarget(raw: string): Promise<ResolvedTarget> {
  const url = new URL(raw);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Only credential-free HTTP(S) URLs are allowed.");
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const allowlist = (process.env.OUTBOUND_HOST_ALLOWLIST || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const explicitlyTrusted = allowlist.includes(hostname);
  if (!explicitlyTrusted && (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local"))) {
    throw new Error("Local destinations are not allowed.");
  }
  const literalFamily = isIP(hostname);
  const addresses = literalFamily
    ? [{ address: hostname, family: literalFamily }]
    : await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length) throw new Error("Destination hostname did not resolve.");
  if (!explicitlyTrusted && addresses.some((entry) => !isPublicAddress(entry.address))) {
    throw new Error("Private or reserved destination addresses are not allowed.");
  }
  const chosen = addresses[0];
  return { url, address: chosen.address, family: chosen.family as 4 | 6 };
}

/** Validate a destination before saving it. */
export async function validatePublicHttpUrl(raw: string): Promise<URL> {
  return (await resolveTarget(raw)).url;
}

/**
 * Outbound HTTP pinned to the address resolved during validation. This closes
 * the DNS-rebinding gap between checking a hostname and making the request.
 * Redirects are intentionally not followed; each new destination needs its
 * own validation decision.
 */
export async function safeOutboundFetch(raw: string, init: RequestInit = {}): Promise<Response> {
  const target = await resolveTarget(raw);
  const headers = new Headers(init.headers);
  const requestHeaders: Record<string, string> = {};
  headers.forEach((value, key) => { requestHeaders[key] = value; });
  const body = init.body;
  if (body !== null && body !== undefined && typeof body !== "string" && !(body instanceof Uint8Array)) {
    throw new Error("Unsupported outbound request body type.");
  }

  return new Promise<Response>((resolve, reject) => {
    const lookupPinned = ((_hostname: string, _options: unknown, callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void) => {
      callback(null, target.address, target.family);
    }) as http.RequestOptions["lookup"];
    const options: http.RequestOptions = {
      method: init.method || "GET",
      headers: requestHeaders,
      signal: init.signal ?? undefined,
      lookup: lookupPinned,
    };
    const onResponse = (response: http.IncomingMessage) => {
      const chunks: Buffer[] = [];
      let received = 0;
      response.on("data", (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        // Upstream response bodies are not needed by webhook/ntfy callers;
        // cap buffering to prevent a hostile endpoint exhausting app memory.
        if (received < 64 * 1024) {
          const remaining = 64 * 1024 - received;
          chunks.push(buffer.subarray(0, remaining));
        }
        received += buffer.length;
      });
      response.on("end", () => {
        const responseHeaders = new Headers();
        for (const [key, value] of Object.entries(response.headers)) {
          if (value !== undefined) responseHeaders.set(key, Array.isArray(value) ? value.join(", ") : String(value));
        }
        const status = response.statusCode || 502;
        resolve(new Response([204, 205, 304].includes(status) ? null : Buffer.concat(chunks), {
          status,
          statusText: response.statusMessage,
          headers: responseHeaders,
        }));
      });
      response.on("error", reject);
    };
    const request = target.url.protocol === "https:"
      ? https.request(target.url, {
          ...options,
          ...(!isIP(target.url.hostname.replace(/^\[|\]$/g, "")) ? { servername: target.url.hostname } : {}),
        }, onResponse)
      : http.request(target.url, options, onResponse);
    request.on("error", reject);
    if (body !== null && body !== undefined) request.write(body);
    request.end();
  });
}
