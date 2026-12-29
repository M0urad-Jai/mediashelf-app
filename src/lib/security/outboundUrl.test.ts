import test from "node:test";
import assert from "node:assert/strict";
import { validatePublicHttpUrl } from "./outboundUrl.ts";

test("outbound URL validation rejects loopback and local hostnames", async () => {
  await assert.rejects(() => validatePublicHttpUrl("http://127.0.0.1:3000/admin"));
  await assert.rejects(() => validatePublicHttpUrl("http://10.0.0.8/internal"));
  await assert.rejects(() => validatePublicHttpUrl("http://169.254.169.254/latest/meta-data/"));
  await assert.rejects(() => validatePublicHttpUrl("http://[fc00::1]/"));
  await assert.rejects(() => validatePublicHttpUrl("http://[::1]/"));
  await assert.rejects(() => validatePublicHttpUrl("http://localhost/"));
  await assert.rejects(() => validatePublicHttpUrl("http://service.local/"));
});

test("outbound URL validation rejects unsafe schemes and embedded credentials", async () => {
  await assert.rejects(() => validatePublicHttpUrl("file:///etc/passwd"));
  await assert.rejects(() => validatePublicHttpUrl("https://user:pass@example.com/"));
});

import { hasApiScope, requiredApiScope } from "../apiScopes.ts";

test("API scopes distinguish read and write operations", () => {
  assert.equal(requiredApiScope("GET"), "read");
  assert.equal(requiredApiScope("DELETE"), "write");
  assert.equal(hasApiScope(["read"], "read"), true);
  assert.equal(hasApiScope(["read"], "write"), false);
  assert.equal(hasApiScope(["write"], "read"), false);
  assert.equal(hasApiScope(["*"], "write"), true);
});

import { mergeEpisodeProgress } from "../episodeProgress.ts";

test("bulk episode progress retains every episode in a batch", () => {
  const merged = mergeEpisodeProgress({}, [
    { seasonNumber: 1, episodeNumber: 1 },
    { seasonNumber: 1, episodeNumber: 2 },
    { seasonNumber: 1, episodeNumber: 3 },
  ]);
  assert.deepEqual(merged.progress, { "1": [1, 2, 3] });
  assert.equal(merged.changed, true);
  assert.equal(mergeEpisodeProgress(merged.progress, [{ seasonNumber: 1, episodeNumber: 2 }]).changed, false);
});
