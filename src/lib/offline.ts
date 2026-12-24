/** App ohne Internet, je Gerät einschaltbar. Was dafür auf dem Gerät liegt, steht in offline/sw.js. */
const VORSILBE = "stammbaum-app-";

export const offlineMoeglich = () => import.meta.env.PROD && "serviceWorker" in navigator;

export async function istOffline(): Promise<boolean> {
  return !!(await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL))?.active;
}

/** Fertig, sobald alle Dateien auf dem Gerät sind. */
export async function schalteOfflineEin(): Promise<void> {
  const anmeldung = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  const neu = anmeldung.installing ?? anmeldung.waiting;
  if (neu && !anmeldung.active) {
    await new Promise<void>((ja, nein) => {
      const pruefe = () => {
        if (neu.state === "activated") ja();
        if (neu.state === "redundant") nein(new Error("Nicht alle Dateien angekommen"));
      };
      neu.addEventListener("statechange", pruefe);
      pruefe();
    });
  }
  // Bitte an den Browser, die Daten bei Platzmangel nicht von selbst zu löschen.
  await navigator.storage?.persist?.().catch(() => false);
}

export async function schalteOfflineAus(): Promise<void> {
  await (await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL))?.unregister();
  const lager = await caches.keys();
  await Promise.all(lager.filter((k) => k.startsWith(VORSILBE)).map((k) => caches.delete(k)));
}

/** Angebot des Browsers, die App zu installieren. Es kommt früh und nur einmal, daher gleich beim Laden merken. */
interface Angebot extends Event {
  prompt(): Promise<{ outcome: string }>;
}
let angebot: Angebot | undefined;
const zuhoerer = new Set<() => void>();
const setze = (neu: Angebot | undefined) => {
  angebot = neu;
  zuhoerer.forEach((ruf) => ruf());
};
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    setze(e as Angebot);
  });
  window.addEventListener("appinstalled", () => setze(undefined));
}

export const installation = {
  beobachte: (ruf: () => void) => {
    zuhoerer.add(ruf);
    return () => void zuhoerer.delete(ruf);
  },
  moeglich: () => !!angebot,
  frage: async () => {
    await angebot?.prompt();
    // Der Browser nimmt jedes Angebot nur einmal an.
    setze(undefined);
  },
};

export const istInstalliert = () => window.matchMedia("(display-mode: standalone)").matches;
/** iPhone und iPad bieten die Installation nicht an, sie geht nur von Hand. iPads geben sich als Mac aus. */
export const istApple = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
