/* SAHI DAAM service worker — offline app shell only; NEVER caches API or auth responses. */
const CACHE = "sahi-daam-v2";
const SHELL_ASSETS = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

function shouldBypass(url) {
  const path = url.pathname;
  if (url.origin !== self.location.origin) return true;
  if (
    path.startsWith("/api/") ||
    path.startsWith("/_serverFn") ||
    path.startsWith("/auth") ||
    path.includes("supabase") ||
    path.includes("rest/v1") ||
    path.includes("functions/v1")
  ) {
    return true;
  }
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (shouldBypass(url)) return;

  // Never cache responses that carry Authorization or Set-Cookie semantics.
  if (req.headers.has("authorization")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === "basic") {
          const cacheControl = res.headers.get("cache-control") || "";
          if (!cacheControl.includes("no-store") && !cacheControl.includes("private")) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
        }
        return res;
      })
      .catch(() =>
        caches
          .match(req)
          .then((hit) => hit || (req.mode === "navigate" ? caches.match("/") : undefined)),
      ),
  );
});
