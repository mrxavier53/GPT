const CACHE = "color-clash-v8";
const CACHE_PREFIX = "color-clash-";
const FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/css/style.css",
  "./assets/js/main.js",
  "./assets/js/pigment.js",
  "./assets/js/shaders.js",
  "./assets/js/renderer.js",
  "./assets/js/effects.js",
  "/assets/images/branding/lxt-studios-192.png",
  "./favicon.ico",
  "./assets/icons/favicon.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/audio/start.mp3",
  "./assets/audio/correct.mp3",
  "./assets/audio/wrong.mp3",
  "./assets/audio/tick.mp3",
  "./assets/audio/timeout.mp3",
  "./assets/audio/record.mp3",
];
FILES.push("/assets/css/game-ui.css", "/assets/js/performance.js", "/assets/js/game-ui.js");
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) =>
  event.respondWith(
    caches.open(CACHE).then(cache => cache.match(event.request))
      .then((hit) => hit || fetch(event.request)),
  ),
);
