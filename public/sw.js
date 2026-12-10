/* Gym Planner service worker — offline shell + local scheduled notifications */

const CACHE = "gym-planner-v7";
const SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
      ),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/") || Response.error()),
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request)),
  );
});

const scheduledTimers = new Map();

function clearTimersByPrefix(prefix) {
  for (const [id, timer] of scheduledTimers.entries()) {
    if (String(id).startsWith(prefix)) {
      clearTimeout(timer);
      scheduledTimers.delete(id);
    }
  }
}

/** Coach reminders can arrive by push and on-device timer with the same tag. */
async function alreadyShown(tag) {
  if (!String(tag).startsWith("coach-")) return false;
  try {
    const list = await self.registration.getNotifications({ tag });
    return list.length > 0;
  } catch {
    return false;
  }
}

function scheduleAt(id, whenMs, title, body, url) {
  const delay = whenMs - Date.now();
  if (delay <= 0 || delay > 7 * 24 * 60 * 60 * 1000) return;
  if (scheduledTimers.has(id)) {
    clearTimeout(scheduledTimers.get(id));
    scheduledTimers.delete(id);
  }
  const t = setTimeout(async () => {
    scheduledTimers.delete(id);
    if (await alreadyShown(id)) return;
    if (self.registration.showNotification) {
      await self.registration.showNotification(title, {
        body,
        tag: id,
        renotify: true,
        data: { url: url || "/" },
      });
    }
  }, delay);
  scheduledTimers.set(id, t);
}

function scheduleList(items, idPrefix) {
  if (!Array.isArray(items)) return;
  for (const n of items) {
    if (!n || !n.fireAt) continue;
    const id = n.id || `${idPrefix}-${n.fireAt}`;
    scheduleAt(
      id,
      new Date(n.fireAt).getTime(),
      n.title || "Gym Planner",
      n.body || "",
      n.url || "/",
    );
  }
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "SCHEDULE_LOCAL" && Array.isArray(data.sessions)) {
    clearTimersByPrefix("gym30-");
    clearTimersByPrefix("leave-");
    clearTimersByPrefix("missed-");
    const travel = data.travel_minutes ?? 20;
    const coach = (data.trainer_name || "Buddy").trim() || "Buddy";
    for (const s of data.sessions) {
      if (!s || !s.id || !s.scheduled_at) continue;
      const start = new Date(s.scheduled_at).getTime();
      scheduleAt(
        `gym30-${s.id}`,
        start - 30 * 60 * 1000,
        `${coach}: gym in 30`,
        "Start getting ready — your workout is coming up.",
        "/?tab=schedule",
      );
      scheduleAt(
        `leave-${s.id}`,
        start - travel * 60 * 1000,
        `${coach}: time to leave`,
        `Head out now to arrive on time (${travel} min travel).`,
        "/?tab=schedule",
      );
      scheduleAt(
        `missed-${s.id}`,
        start + 90 * 60 * 1000,
        `${coach}: missed session?`,
        "No worries — open Log for a short backup, or reschedule.",
        "/?tab=log",
      );
    }
  }

  if (data.type === "SCHEDULE_COACH") {
    // Personal coach reminders (workout focus, missed, rest-day, nutrition,
    // hydration, weekly review). Ids match server push tags → no duplicates.
    clearTimersByPrefix("coach-");
    scheduleList(data.slots, "coach");
  }

  if (data.type === "SCHEDULE_MEALS") {
    clearTimersByPrefix("meal-");
    scheduleList(data.meals, "meal");
  }

  if (data.type === "SCHEDULE_GROWTH") {
    clearTimersByPrefix("growth-");
    scheduleList(data.nudges, "growth");
  }

  if (data.type === "SCHEDULE_BUDDY_NUDGES" && Array.isArray(data.nudges)) {
    clearTimersByPrefix("buddy-");
    clearTimersByPrefix("buddy");
    scheduleList(data.nudges, "buddy");
  }

  if (data.type === "SYNC_REMINDERS") {
    // no-op — client re-sends schedule payloads
  }
});

self.addEventListener("push", (event) => {
  let payload = { title: "Gym Planner", body: "", url: "/" };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data?.text() ?? "";
  }
  const tag = payload.tag || "gym-push";
  event.waitUntil(
    (async () => {
      if (await alreadyShown(tag)) return;
      if (String(tag).startsWith("coach-")) {
        // The device timer already covered (or will cover) this one.
        if (scheduledTimers.has(tag)) {
          clearTimeout(scheduledTimers.get(tag));
          scheduledTimers.delete(tag);
        }
      }
      await self.registration.showNotification(payload.title, {
        body: payload.body,
        tag,
        renotify: true,
        data: { url: payload.url ?? "/" },
      });
    })(),
  );
});

function safeNotificationUrl(raw) {
  const fallback = "/";
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("://") || trimmed.includes("\\")) return fallback;
  return trimmed;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = safeNotificationUrl(event.notification.data?.url);
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ("focus" in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        return self.clients.openWindow(url);
      }),
  );
});
