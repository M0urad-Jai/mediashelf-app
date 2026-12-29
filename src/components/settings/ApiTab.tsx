"use client";

import { useEffect, useState } from "react";
import { Copy, Trash2, KeyRound } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { SectionCard, Field } from "./shared";

type ApiToken = {
  id: string;
  name: string;
  scopes: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

const EXPIRY_OPTIONS = [
  { label: "No expiration", days: undefined },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
  { label: "1 year", days: 365 },
];

export default function ApiTab() {
  const toast = useToast();
  const [tokens, setTokens] = useState<ApiToken[] | null>(null);
  const [name, setName] = useState("");
  const [expiryDays, setExpiryDays] = useState<number | undefined>(undefined);
  const [scope, setScope] = useState<"read" | "write" | "full">("read");
  const [creating, setCreating] = useState(false);
  const [freshToken, setFreshToken] = useState<string | null>(null);

  function load() {
    fetch("/api/v1/tokens")
      .then((r) => r.json())
      .then((d) => setTokens(d.tokens ?? []));
  }

  useEffect(load, []);

  async function createToken() {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/v1/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), expiresInDays: expiryDays, scopes: scope === "full" ? ["*"] : [scope] }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setFreshToken(data.token);
      setName("");
      load();
    } catch {
      toast.push("Couldn't create token", "error");
    } finally {
      setCreating(false);
    }
  }

  async function revoke(id: string) {
    if (!confirm("Revoke this token? Anything using it will stop working immediately.")) return;
    const res = await fetch(`/api/v1/tokens/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.push("Couldn't revoke token", "error");
      return;
    }
    toast.push("Token revoked");
    load();
  }

  function copy(token: string) {
    navigator.clipboard.writeText(token);
    toast.push("Copied to clipboard");
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        title="API access"
        description="Personal access tokens authenticate requests to the MediaShelf API as you. Send one as a Bearer token: Authorization: Bearer <token>. Full reference at /api-docs.html."
      >
        <div className="flex flex-col sm:flex-row gap-3 items-end mb-5">
          <Field label="Token name" hint={'e.g. "Jellyfin sync" or "My laptop script"'}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Token name"
              className="input"
              maxLength={80}
            />
          </Field>
          <Field label="Permissions">
            <select value={scope} onChange={(e) => setScope(e.target.value as "read" | "write" | "full")} className="input">
              <option value="read">Read only</option>
              <option value="write">Write only</option>
              <option value="full">Full access</option>
            </select>
          </Field>
          <Field label="Expires">
            <select
              value={expiryDays ?? ""}
              onChange={(e) => setExpiryDays(e.target.value ? Number(e.target.value) : undefined)}
              className="input"
            >
              {EXPIRY_OPTIONS.map((o) => (
                <option key={o.label} value={o.days ?? ""}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <button onClick={createToken} disabled={creating || !name.trim()} className="btn-primary flex items-center gap-2 shrink-0">
            <KeyRound size={15} />
            {creating ? "Creating…" : "Generate token"}
          </button>
        </div>

        {freshToken && (
          <div className="mb-5 p-3 rounded-lg border border-accent-dim bg-accent-soft/40 flex items-center gap-3">
            <code className="text-xs flex-1 break-all">{freshToken}</code>
            <button onClick={() => copy(freshToken)} className="btn-secondary shrink-0 flex items-center gap-1.5 text-xs px-2 py-1.5">
              <Copy size={13} />
              Copy
            </button>
          </div>
        )}
        {freshToken && (
          <p className="text-xs text-ink-faint mb-5 -mt-3">
            This is shown once — copy it now. You won&apos;t be able to see it again.
          </p>
        )}

        {tokens === null ? (
          <p className="text-sm text-ink-faint">Loading…</p>
        ) : tokens.length === 0 ? (
          <p className="text-sm text-ink-faint">No API tokens yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-base-border">
            {tokens.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{t.name}</div>
                  <div className="text-xs text-ink-faint">
                    {t.scopes === "*" ? "Full access" : `Scopes: ${t.scopes}`} · Created {new Date(t.createdAt).toLocaleDateString()}
                    {t.lastUsedAt && ` · Last used ${new Date(t.lastUsedAt).toLocaleDateString()}`}
                    {t.expiresAt && ` · Expires ${new Date(t.expiresAt).toLocaleDateString()}`}
                    {t.revokedAt && " · Revoked"}
                  </div>
                </div>
                {!t.revokedAt && (
                  <button onClick={() => revoke(t.id)} className="text-danger hover:text-danger/80 shrink-0 p-1.5" aria-label="Revoke token">
                    <Trash2 size={15} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
