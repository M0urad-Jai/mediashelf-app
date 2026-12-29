import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { safeOutboundFetch } from "@/lib/security/outboundUrl";

/** Best-effort delivery — failures are logged, never thrown, so callers can fire-and-forget. */
export async function fireWebhook(userId: string, event: string, payload: unknown): Promise<void> {
  const hooks = await prisma.webhook.findMany({ where: { userId, active: true } });
  const body = JSON.stringify({ event, payload, sentAt: new Date().toISOString() });

  await Promise.all(
    hooks
      .filter((h) => h.events.split(",").map((s) => s.trim()).includes(event))
      .map(async (h) => {
        const signature = crypto.createHmac("sha256", h.secret).update(body).digest("hex");
        try {
          // 5s timeout: a single hung webhook must not stall the calling route
          // (history POST, etc.) — it's called from inside a Promise.all of
          // per-item webhook dispatches.
          await safeOutboundFetch(h.url, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Webhook-Signature": signature },
            body,
            signal: AbortSignal.timeout(5000),
          });
        } catch (err) {
          console.error(`[webhooks] delivery for hook ${h.id} failed:`, (err as Error).message);
        }
      })
  );
}
