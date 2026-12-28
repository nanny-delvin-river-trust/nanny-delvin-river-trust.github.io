const CACHE_NAME = "ndrt-site-v22-board-web-7511";
const BASE = self.registration.scope;

const CORE_PATHS = [
  "",
  "index.html",
  "citizen-science.html",
  "privacy.html",
  "accessibility.html",
  "news/",
  "news/julianstown/",
  "news/how-it-works/",
  "news/data/community-watch.json",
  "news/js/issue-watch.js",
  "assets/css/ndrt-radars.css",
  "manifest.webmanifest",
  "assets/css/ndrt.css",
  "assets/css/site-tools.css",
  "assets/js/site-tools.js",
  "news/css/news.css",
  "news/js/news.js",
  "assets/icons/favicon-32.png",
  "assets/icons/apple-touch-icon.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/maskable-512.png"
];

const CORE_URLS = CORE_PATHS.map((path) => new URL(path, BASE).href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_URLS.filter(url=>!["localhost","127.0.0.1","[::1]"].includes(new URL(BASE).hostname)||!/\/$|\.html$/.test(new URL(url).pathname)).map((url) =>
          cache.add(new Request(url, { cache: "reload" }))
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  const scopeUrl = new URL(BASE);

  if (requestUrl.origin !== scopeUrl.origin) return;

  // Board audience pages and funding assets are network-only.
  const relativePath = requestUrl.pathname.slice(scopeUrl.pathname.length);
  if (/^(board|funding)(?:\/|$)/.test(relativePath)) return;

  // Private localhost preview assets must never enter service-worker storage.
  if (requestUrl.pathname.startsWith("/__ndrt_private__/")) return;
  // Preview-only HTML includes local board controls; do not cache it.
  if (["localhost", "127.0.0.1", "[::1]"].includes(scopeUrl.hostname) && request.mode === "navigate") return;

  const isCodeAsset =
    request.destination === "style" ||
    request.destination === "script" ||
    requestUrl.pathname.endsWith(".css") ||
    requestUrl.pathname.endsWith(".js");

  if (request.mode === "navigate" || isCodeAsset || requestUrl.pathname.endsWith(".json")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(request)) ||
            (request.mode === "navigate"
              ? await caches.match(new URL("index.html", BASE).href)
              : Response.error())
          );
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;

      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
