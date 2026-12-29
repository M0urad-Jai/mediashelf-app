"use client";

import { useEffect, useState } from "react";

type ConsentInfo = { client: { name: string; clientId: string }; redirectUri: string; scopes: string[]; state: string };

export default function ConsentClient({ clientId, redirectUri, scope, state }: { clientId: string; redirectUri: string; scope: string; state: string }) {
  const [info, setInfo] = useState<ConsentInfo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, scope, state });
    fetch(`/api/v1/oauth/authorize?${query}`, { credentials: "same-origin" })
      .then(async (r) => { const data = await r.json(); if (!r.ok) throw new Error(data.error || "Unable to load authorization request."); setInfo(data); })
      .catch((e) => setError(e.message));
  }, [clientId, redirectUri, scope, state]);

  async function decide(approve: boolean) {
    if (!info) return;
    setBusy(true); setError("");
    if (!approve) {
      const denied = new URL(info.redirectUri);
      denied.searchParams.set("error", "access_denied");
      if (info.state) denied.searchParams.set("state", info.state);
      window.location.assign(denied.toString());
      return;
    }
    try {
      const response = await fetch("/api/v1/oauth/authorize", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: info.client.clientId, redirect_uri: info.redirectUri, scope: info.scopes.join(","), state: info.state }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Authorization failed.");
      const destination = new URL(data.redirect_uri);
      destination.searchParams.set("code", data.code);
      if (data.state) destination.searchParams.set("state", data.state);
      window.location.assign(destination.toString());
    } catch (e) { setError(e instanceof Error ? e.message : "Authorization failed."); setBusy(false); }
  }

  return <main className="mx-auto flex min-h-screen max-w-xl items-center px-6 py-12">
    <section className="w-full rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <p className="text-sm font-medium text-zinc-500">MediaShelf authorization</p>
      <h1 className="mt-2 text-2xl font-semibold">Allow an application to access your account?</h1>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {!info && !error && <p className="mt-5 text-sm text-zinc-500">Loading authorization request…</p>}
      {info && <>
        <p className="mt-5 text-zinc-700 dark:text-zinc-300"><strong>{info.client.name}</strong> is requesting access to your MediaShelf account.</p>
        <div className="mt-5 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
          <p className="text-sm font-medium">Permissions requested</p>
          <ul className="mt-2 list-inside list-disc text-sm text-zinc-600 dark:text-zinc-300">
            {info.scopes.map((s) => <li key={s}>{s === "read" ? "Read your library and history" : "Modify your library and synchronization data"}</li>)}
          </ul>
        </div>
        <p className="mt-4 break-all text-xs text-zinc-500">Redirect: {info.redirectUri}</p>
        <div className="mt-7 flex gap-3">
          <button disabled={busy} onClick={() => decide(false)} className="flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium disabled:opacity-50">Deny</button>
          <button disabled={busy} onClick={() => decide(true)} className="flex-1 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Working…" : "Allow access"}</button>
        </div>
      </>}
    </section>
  </main>;
}
