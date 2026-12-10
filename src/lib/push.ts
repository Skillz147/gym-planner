import * as webpush from "web-push";
import { getServerEnv } from "@/lib/env.server";

/** web-push requires mailto: or https: — accept bare emails from env. */
export function normalizeVapidSubject(subject: string): string {
  const trimmed = subject.trim();
  if (/^mailto:/i.test(trimmed) || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.includes("@")) return `mailto:${trimmed}`;
  return trimmed;
}

export function configureWebPush() {
  const env = getServerEnv();
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    throw new Error("VAPID keys not configured");
  }
  webpush.setVapidDetails(
    normalizeVapidSubject(env.VAPID_SUBJECT),
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

export async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
) {
  configureWebPush();
  const body = JSON.stringify(payload);
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    },
    body,
  );
}