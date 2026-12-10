"use client";

import { getPublicEnv } from "@/lib/env.public";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    return await navigator.serviceWorker.register("/sw.js");
  } catch {
    return null;
  }
}

export type WebPushSubscribeResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Create (or refresh) a Web Push subscription for the signed-in user and
 * save it server-side. Local-only reminders still work without this.
 */
export async function subscribeWebPush(): Promise<WebPushSubscribeResult> {
  const vapid = getPublicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapid) {
    return { ok: false, error: "Push isn’t configured on this build." };
  }
  if (!("Notification" in window)) {
    return { ok: false, error: "Notifications aren’t supported in this browser." };
  }
  if (Notification.permission === "denied") {
    return {
      ok: false,
      error: "Notifications are blocked. Allow them in browser settings.",
    };
  }
  if (Notification.permission !== "granted") {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, error: "Notification permission wasn’t granted." };
    }
  }

  const reg = await ensureServiceWorker();
  if (!reg) {
    return {
      ok: false,
      error:
        "Couldn’t register the service worker. On iPhone, install Gym Planner to the Home Screen first.",
    };
  }

  await navigator.serviceWorker.ready;

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    try {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapid) as BufferSource,
      });
    } catch {
      return {
        ok: false,
        error:
          "Couldn’t create a push subscription. Check that you’re on HTTPS (or localhost) and that VAPID keys match.",
      };
    }
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { ok: false, error: "Push subscription was incomplete." };
  }

  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    }),
  });

  if (res.status === 401) {
    return { ok: false, error: "Sign in to save push notifications to your account." };
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    return {
      ok: false,
      error: data?.error || "Couldn’t save the push subscription.",
    };
  }

  return { ok: true };
}
