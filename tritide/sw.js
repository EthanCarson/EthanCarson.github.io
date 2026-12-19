/* ============================================================
   Tri-Tide · sw.js
   © 2026 Ethan Carson · Free to use, open source (MIT License).
   Vibe-coded with AI: written with an AI assistant, may contain bugs.
   ============================================================ */
/* Service worker: offline app shell + notification clicks. */
const CACHE = "tritide-v2";
const SHELL = ["./", "index.html", "style.css", "config.js", "i18n.js", "app.js", "brand/logo.svg", "manifest.webmanifest",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "fonts/nasin-nanpa.woff2",
  "fonts/source-sans-3-latin.woff2", "fonts/source-sans-3-latin-ext.woff2"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates land), cache as fallback (so it works offline).
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("index.html")))
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if ("focus" in c) return c.focus();
    return self.clients.openWindow("./");
  }));
});
