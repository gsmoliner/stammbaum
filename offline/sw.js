/**
 * Hält die App auf diesem Gerät bereit, damit sie ohne Internet aufgeht. Nur die Dateien der App: Familiendaten liegen
 * nie hier, sondern im Speicher des Browsers (src/speicher/browser.ts). Eingerichtet wird das nur auf Wunsch
 * (src/lib/offline.ts). Dateiliste und Fassung setzt vite.config.ts beim Bauen ein.
 */
const DATEIEN = __DATEIEN__;
const VORSILBE = "stammbaum-app-";
const LAGER = VORSILBE + __FASSUNG__;
/** So lange auf das Netz warten; bei sehr schlechtem Empfang lieber gleich die Fassung vom Gerät. */
const GEDULD = 4000;

const basis = new URL("./", self.location.href).href;
const eigene = new Set(DATEIEN.map((d) => new URL(d, basis).href));

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(LAGER)
      .then((lager) => lager.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      const lager = (await caches.keys()).filter((k) => k.startsWith(VORSILBE) && k !== LAGER);
      // Die vorige Fassung bleibt: Ein noch offenes Fenster lädt seine Ansichten daraus nach.
      await Promise.all(lager.slice(0, -1).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate") {
    if (url.origin + url.pathname === basis) e.respondWith(seite(request));
  } else if (eigene.has(url.href) || url.href.startsWith(`${basis}assets/`)) {
    e.respondWith(caches.match(url.href).then((da) => da ?? fetch(request)));
  }
});

/** Zuerst aus dem Netz, damit eine neue Fassung sofort ankommt. */
async function seite(request) {
  const vomGeraet = async () => (await caches.open(LAGER)).match("./");
  try {
    const antwort = await Promise.race([fetch(request), new Promise((_, nein) => setTimeout(() => nein(new Error("zu langsam")), GEDULD))]);
    if (antwort.ok) return antwort;
    return (await vomGeraet()) ?? antwort;
  } catch {
    return (await vomGeraet()) ?? Response.error();
  }
}
