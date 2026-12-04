const SHELL_CACHE = "app-shell-v2";
const ASSET_CACHE = "asset-cache-v2";

// Every app route is rendered by `src/pages/[...path].astro`, which produces the
// same HTML regardless of path, so a single cached copy serves all navigations.
const SHELL_KEY = "/";

// Routes that must always hit the network (auth flows, non-app pages, APIs).
const NETWORK_ONLY_PREFIXES = [
  "/api",
  "/_actions",
  "/graphql",
  "/ably-auth",
  "/login",
  "/logout",
  "/welcome",
];

// Navigating to any of these means the session is changing, so the cached
// shell (which embeds the current user) must not be reused.
const AUTH_PREFIXES = ["/login", "/logout", "/welcome"];

// --------------------
// INSTALL
// --------------------
self.addEventListener("install", () => {
  self.skipWaiting();
});

// --------------------
// ACTIVATE
// --------------------
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => ![SHELL_CACHE, ASSET_CACHE].includes(key))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

// --------------------
// FETCH
// --------------------
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (startsWithAny(url.pathname, NETWORK_ONLY_PREFIXES)) {
    if (req.mode === "navigate" && startsWithAny(url.pathname, AUTH_PREFIXES)) {
      event.waitUntil(caches.delete(SHELL_CACHE));
    }
    return;
  }

  // Hashed build output and static files: cache-first.
  if (
    req.destination === "script" ||
    req.destination === "style" ||
    req.destination === "image" ||
    req.destination === "font"
  ) {
    event.respondWith(cacheFirst(req));
    return;
  }

  // App navigations: serve the cached shell instantly, refresh it in the background.
  if (req.mode === "navigate") {
    event.respondWith(appShell(event));
    return;
  }
});

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;

  const res = await fetch(req);
  if (res.ok) {
    const cache = await caches.open(ASSET_CACHE);
    await cache.put(req, res.clone());
  }
  return res;
}

async function appShell(event) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(SHELL_KEY);

  const network = fetch(event.request).then(async (res) => {
    if (isCacheableShell(res)) {
      await cache.put(SHELL_KEY, res.clone());
    } else if (res.type === "opaqueredirect" || res.status === 401) {
      // Session is gone (middleware redirected to /welcome). Drop the shell so
      // the next load goes to the network, and tell open pages to reload.
      await cache.delete(SHELL_KEY);
      if (cached) await notifyClients({ type: "SESSION_EXPIRED" });
    }
    return res;
  });

  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }

  try {
    return await network;
  } catch {
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

function isCacheableShell(res) {
  return (
    res.ok &&
    res.type === "basic" &&
    !res.redirected &&
    (res.headers.get("content-type") || "").includes("text/html")
  );
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll({ type: "window" });
  for (const client of clients) client.postMessage(message);
}

function startsWithAny(pathname, prefixes) {
  return prefixes.some((prefix) => pathname.startsWith(prefix));
}
