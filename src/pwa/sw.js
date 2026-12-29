// Service worker minimo: rende l'app utilizzabile offline una volta installata.
const CACHE = "dimmidove-v76";
const FILES = ["./", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).pathname === "/conteggi") return;
  // pagina e file dell'app sempre freschi dal sito (salta la cache HTTP)
  const same = new URL(e.request.url).origin === self.location.origin;
  const req = same ? new Request(e.request.url, { cache: "no-cache" }) : e.request;
  e.respondWith(fetch(req).then((r) => { if (r.redirected && e.request.mode === "navigate") return Response.redirect(r.url); const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((r) => r || (e.request.mode === "navigate" ? caches.match("./") : Response.error()))));
});
