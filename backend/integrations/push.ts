import webpush from "web-push";

/**
 * Web Push (VAPID). Keys come from env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto: or https:).
 * Generate once with `pnpm dlx web-push generate-vapid-keys`.
 * Result: "sent", "gone" (subscription expired: delete it) or "failed" (retry later is not attempted).
 */
export type PushResult = "sent" | "gone" | "failed";

let configured = false;

function configure() {
  if (configured) return true;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:support@nata3lm.com", pub, priv);
  configured = true;
  return true;
}

export async function sendPush(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: string,
): Promise<PushResult> {
  if (!configure()) return "failed";
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, {
      TTL: 24 * 60 * 60,
    });
    return "sent";
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return "gone";
    console.error("[push] delivery failed", status ?? error);
    return "failed";
  }
}
