/* Gym Planner service worker — offline shell + local scheduled notifications */

const CACHE = "gym-planner-v2";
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
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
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

function clearTimers() {
  for (const id of scheduledTimers.values()) clearTimeout(id);
  scheduledTimers.clear();
}

function scheduleAt(id, whenMs, title, body) {
  const delay = whenMs - Date.now();
  if (delay <= 0 || delay > 7 * 24 * 60 * 60 * 1000) return;
  const t = setTimeout(async () => {
    if (self.registration.showNotification) {
      await self.registration.showNotification(title, {
        body,
        tag: id,
        data: { url: "/" },
      });
    }
  }, delay);
  scheduledTimers.set(id, t);
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "SCHEDULE_LOCAL" && Array.isArray(data.sessions)) {
    clearTimers();
    const travel = data.travel_minutes ?? 20;
    for (const s of data.sessions) {
      const start = new Date(s.scheduled_at).getTime();
      scheduleAt(`gym30-${s.id}`, start - 30 * 60 * 1000, "Gym in 30 minutes", "Start getting ready.");
      scheduleAt(
        `leave-${s.id}`,
        start - travel * 60 * 1000,
        "Time to leave",
        `Head out now (${travel} min travel).`,
      );
    }
  }
  if (data.type === "SYNC_REMINDERS") {
    // no-op — client re-sends SCHEDULE_LOCAL
  }
});

self.addEventListener("push", (event) => {
  let payload = { title: "Gym Planner", body: "", url: "/" };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data?.text() ?? "";
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      data: { url: payload.url ?? "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? "/";
  event.waitUntil(self.clients.openWindow(url));
});