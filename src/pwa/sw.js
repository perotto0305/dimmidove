// Service worker minimo: rende l'app utilizzabile offline una volta installata.
const CACHE = "dimmidove-v36";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./basemap.jpg", "./archivo.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  // pagina e file dell'app sempre freschi dal sito (salta la cache HTTP di 10 minuti di GitHub Pages)
  const same = new URL(e.request.url).origin === self.location.origin;
  const req = same ? new Request(e.request.url, { cache: "no-cache" }) : e.request;
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
