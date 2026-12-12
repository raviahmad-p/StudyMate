const SHELL_CACHE = "studymate-app-shell-v2";
const APP_SHELL = [
  "./dashboard.html",
  "./materi.html",
  "./jadwal.html",
  "./kuis.html",
  "./progres.html",
  "./offline.html",
  "./materi-offline.html",
  "./detail-materi.html",
  "./manifest.webmanifest",
  "./assets/css/workspace.css",
  "./assets/js/config.js",
  "./assets/js/common.js",
  "./assets/js/material-downloads.js",
  "./assets/js/detail-materi.js",
  "./assets/js/materi.js",
  "./assets/js/schedules.js",
  "./assets/js/quizzes.js",
  "./assets/js/progress.js",
  "./assets/js/dashboard.js",
  "./assets/js/offline.js",
  "./assets/js/offline-viewer.js",
  "./assets/img/logo.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("studymate-app-shell-") && key !== SHELL_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith("/download-material.php")) {
    event.respondWith(
      caches.open("studymate-material-pdfs-v1")
        .then((cache) => cache.match(request))
        .then((cached) => cached || fetch(request))
    );
    return;
  }

  if (url.pathname.includes("/backend/")) return;

  if (request.mode === "navigate" && url.href.startsWith(self.registration.scope)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          if (cachedPage) return cachedPage;
          return caches.match(new URL("./materi.html", self.registration.scope).href);
        })
    );
    return;
  }

  if (url.href.startsWith(self.registration.scope)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});
