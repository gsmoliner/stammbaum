/**
 * Hält die App auf diesem Gerät bereit, damit sie ohne Internet aufgeht. Nur die Dateien der App: Familiendaten liegen
 * nie hier, sondern im Speicher des Browsers (src/speicher/browser.ts). Eingerichtet wird das nur auf Wunsch
 * (src/lib/offline.ts). Dateiliste und Fassung setzt vite.config.ts beim Bauen ein.
 */
const DATEIEN = __DATEIEN__;
/** Erst aufs Gerät, wenn jemand sie braucht (Gesichtssuche). */
const SPAETER = __SPAETER__;
const VORSILBE = "stammbaum-app-";
const LAGER = VORSILBE + __FASSUNG__;
/** So lange auf das Netz warten; bei sehr schlechtem Empfang lieber gleich die Fassung vom Gerät. */
const GEDULD = 4000;

const basis = new URL("./", self.location.href).href;
const eigene = new Set(DATEIEN.map((d) => new URL(d, basis).href));
const spaeter = new Set(SPAETER.map((d) => new URL(d, basis).href));

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      // Vor dem Öffnen des neuen Lagers: Was schon da ist und noch gilt, zieht um, sonst fehlte es nach der übernächsten Fassung.
      const schonDa = await Promise.all([...spaeter].map(async (d) => [d, await caches.match(d)]));
      const lager = await caches.open(LAGER);
      await lager.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" })));
      await Promise.all(schonDa.map(([d, antwort]) => antwort && lager.put(d, antwort)));
      await self.skipWaiting();
    })(),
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
  } else if (spaeter.has(url.href)) {
    e.respondWith(beiGebrauch(url.href));
  } else if (eigene.has(url.href) || url.href.startsWith(`${basis}assets/`)) {
    e.respondWith(caches.match(url.href).then((da) => da ?? fetch(request)));
  }
});

/** Einmal geholt, bleibt es für das nächste Mal ohne Internet da. */
async function beiGebrauch(adresse) {
  const da = await caches.match(adresse);
  if (da) return da;
  const antwort = await fetch(adresse);
  // Für Dateien, die es nicht mehr gibt, schickt Cloudflare die Startseite statt eines Fehlers.
  if (antwort.ok && !antwort.headers.get("Content-Type")?.includes("text/html")) {
    const kopie = antwort.clone();
    // Kein Platz mehr auf dem Gerät: Dann eben jedes Mal aus dem Netz.
    await caches.open(LAGER).then((lager) => lager.put(adresse, kopie)).catch(() => {});
  }
  return antwort;
}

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
