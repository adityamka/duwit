const version = "duwit-v3-3";
const files = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./model.js",
  "./views.js",
  "./account.js",
  "./connect.js",
  "./config.js",
  "./wallpaper.js",
  "./google.js",
  "./wallpapers/bukit.svg",
  "./wallpapers/senja.svg",
  "./wallpapers/malam.svg",
  "./excel.js",
  "./vendor/fflate.js",
  "./icons.js",
  "./ledger.js",
  "./art.svg",
  "./manifest.webmanifest",
  "./icon.png",
  "./icon.svg",
  "./icon512.png",
  "./ocr/tesseract.min.js",
  "./ocr/worker.min.js",
  "./ocr/tesseract-core-lstm.wasm.js",
  "./ocr/ind.traineddata.gz",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(files.map((path) => new Request(path, { cache: "reload" }))),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("duwit-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    e.request.url.startsWith(self.registration.scope)
  )
    e.respondWith(
      caches
        .open(version)
        .then(
          async (cache) =>
            (await cache.match(e.request, { ignoreSearch: true })) ||
            fetch(e.request),
        ),
    );
});
