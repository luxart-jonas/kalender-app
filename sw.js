// Service Worker nur für den Web-Share-Target-Empfang der vorlagen.json aus
// der Filen-App heraus (Android: Teilen → Kalender). Macht sonst nichts,
// cacht keine Seiten, greift nie in normale Navigation ein.
const CACHE_NAME = "kalender-share-v1";
const GETEILTE_DATEI_SCHLUESSEL = "geteilte-vorlagen-datei";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const istShareTarget = event.request.method === "POST" && url.pathname.endsWith("/share-target.html");
  if (!istShareTarget) return; // alles andere ganz normal durch das Netz

  event.respondWith((async () => {
    try {
      const formData = await event.request.formData();
      const datei = formData.get("datei");
      const text = datei ? await datei.text() : "";
      const cache = await caches.open(CACHE_NAME);
      await cache.put(
        GETEILTE_DATEI_SCHLUESSEL,
        new Response(text, { headers: { "Content-Type": "application/json" } })
      );
    } catch (e) {
      // Fehler wird beim Lesen auf der Seite sichtbar (kein Inhalt im Cache)
    }
    return Response.redirect("./index.html?geteilt=1", 303);
  })());
});
