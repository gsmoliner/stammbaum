import { GOOGLE } from "@/config";
import { erlaubeVerlassen } from "@/lib/verlassen";
import { Abgemeldet } from "@/speicher/ablage";

/** Google Identity Services, nur die hier benutzten Teile. */
interface Antwort {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
}
interface GoogleKonto {
  initTokenClient(einstellungen: {
    client_id: string;
    scope: string;
    login_hint?: string;
    callback: (antwort: Antwort) => void;
    error_callback: (fehler: { type: string }) => void;
  }): { requestAccessToken(): void };
}
declare global {
  interface Window {
    google?: { accounts: { oauth2: GoogleKonto } };
  }
}

const BEREICH = "https://www.googleapis.com/auth/drive.file";
const MERKER = "google-zugang";
const OHNE_DRIVE = "Ohne den Zugriff auf Google Drive kann die App nicht speichern. Bitte setze das Häkchen dafür.";

/** Die Anmeldung kam nicht zustande; `message` ist für den Nutzer bestimmt. */
export class AnmeldungFehlt extends Error {
  override name = "AnmeldungFehlt";
  constructor(
    message: string,
    /** Nur eine Rückmeldung auf den Klick, es gibt nichts zu tun. */
    readonly fluechtig = false,
  ) {
    super(message);
  }
}

let bibliothek: Promise<GoogleKonto> | undefined;

/**
 * Lädt die Anmeldung von Google. Vorab aufrufen: Beginnt das Laden erst beim Klick, halten manche Browser das
 * Anmeldefenster für unerwünschte Werbung.
 */
export function ladeGoogle(): Promise<GoogleKonto> {
  void dauerhaftMoeglich();
  bibliothek ??= new Promise<GoogleKonto>((ja, nein) => {
    const skript = document.createElement("script");
    skript.src = "https://accounts.google.com/gsi/client";
    skript.async = true;
    skript.onload = () => (window.google ? ja(window.google.accounts.oauth2) : nein(new Error("Google fehlt")));
    skript.onerror = () => {
      skript.remove();
      nein(new Error("Google nicht erreichbar"));
    };
    document.head.append(skript);
  });
  bibliothek.catch(() => (bibliothek = undefined));
  return bibliothek;
}

function lies(speicher: Storage): string | undefined {
  try {
    const { token, bis } = JSON.parse(speicher.getItem(MERKER) ?? "{}") as { token?: string; bis?: number };
    return bis && bis > Date.now() ? token : undefined;
  } catch {
    return undefined;
  }
}

/** Gültiger Zugang dieses Fensters. */
export const zugang = () => lies(sessionStorage);

/**
 * Beim Öffnen den Zugang vom Gerät holen, solange er noch gilt: Sonst wäre nach jedem Schließen der App neu
 * anzumelden. Nur beim Öffnen, denn dann prüft der Abgleich das Konto; mittendrin könnte ein anderes Fenster ein
 * anderes Konto unterschieben.
 */
function uebernimmZugang() {
  try {
    if (!zugang() && lies(localStorage)) sessionStorage.setItem(MERKER, localStorage.getItem(MERKER)!);
    // Abgelaufenes nicht liegen lassen.
    else if (!lies(localStorage)) localStorage.removeItem(MERKER);
  } catch {
    // Dann eben neu anmelden.
  }
}

function merkeToken(token: string, sekunden: unknown) {
  // Eine Minute Reserve, damit kein Speichern an der Grenze scheitert.
  const merker = JSON.stringify({ token, bis: Date.now() + (Number(sekunden ?? 0) - 60) * 1000 });
  sessionStorage.setItem(MERKER, merker);
  try {
    localStorage.setItem(MERKER, merker);
  } catch {
    // Ist der Speicher voll, gilt sie nur in diesem Fenster.
  }
}

/** Der Zugang gilt bei Google nicht mehr; ein Dauerzugang kann ihn noch erneuern. */
function verwirfToken() {
  sessionStorage.removeItem(MERKER);
  localStorage.removeItem(MERKER);
}

/*
 * Dauerhafte Anmeldung über functions/api/anmeldung. Es gibt sie nur an der Adresse bei Cloudflare und nur, wenn sie
 * dort eingerichtet ist; sonst bleibt es beim Anmeldefenster und einer Stunde.
 */
const DAUERHAFT = "/api/anmeldung";
/** Kennung der letzten dauerhaften Anmeldung an diesem Gerät. Den Dauerzugang selbst sieht die App nie. */
const DAUERMERKER = "google-dauerhaft";
const RUECKWEG = "nach-anmeldung";
/** Ab so wenig Rest wird im Hintergrund erneuert. */
const VORLAUF = 5 * 60_000;
const AUSGAENGE: Record<string, AnmeldungFehlt> = {
  abgebrochen: new AnmeldungFehlt("Die Anmeldung wurde abgebrochen.", true),
  "ohne-drive": new AnmeldungFehlt(OHNE_DRIVE),
  fehler: new AnmeldungFehlt("Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal."),
};

/** Diese Anmeldung gilt für dieses Fenster. Meldet sich ein anderes mit einem anderen Konto an, passt sie nicht mehr. */
let meine: string | undefined;
let zurueck: { fehler?: AnmeldungFehlt } | undefined;

/** Gerade von der Anmeldeseite zurückgekommen: Was der Nutzer begonnen hat, soll ohne weiteren Klick weitergehen. */
export const kommtVonAnmeldung = () => !!zurueck;
/** Wie `kommtVonAnmeldung`, aber nur bei Erfolg und nur einmal. */
export function geradeAngemeldet(): boolean {
  if (!zurueck || zurueck.fehler) return false;
  zurueck = undefined;
  return true;
}
export const kannErneuern = () => !!meine && localStorage.getItem(DAUERMERKER) === meine;

/** Vor dem ersten Zeichnen rufen: übernimmt, was von einer Anmeldung auf diesem Gerät noch gilt. */
export function uebernimmAnmeldung() {
  const { pathname, search, hash } = window.location;
  const angaben = new URLSearchParams(search);
  const ausgang = angaben.get("anmeldung");
  if (ausgang) {
    angaben.delete("anmeldung");
    const rest = angaben.toString();
    window.history.replaceState(null, "", `${pathname}${rest && `?${rest}`}${sessionStorage.getItem(RUECKWEG) ?? hash}`);
    sessionStorage.removeItem(RUECKWEG);
    if (ausgang === "ok") {
      verwirfToken();
      localStorage.setItem(DAUERMERKER, crypto.randomUUID());
    }
    zurueck = ausgang === "ok" ? {} : { fehler: AUSGAENGE[ausgang] ?? AUSGAENGE.fehler! };
  }
  uebernimmZugang();
  meine = localStorage.getItem(DAUERMERKER) ?? undefined;
}

let laufend: Promise<boolean> | undefined;

/** Holt ohne Zutun des Nutzers einen frischen Zugang. `false`, wenn das nicht geht oder gerade nicht klappt. */
export function erneuere(): Promise<boolean> {
  if (!kannErneuern()) return Promise.resolve(false);
  laufend ??= (async () => {
    try {
      const antwort = await fetch(`${DAUERHAFT}/zugang`, { method: "POST", signal: AbortSignal.timeout(12_000) });
      if (antwort.status === 401) localStorage.removeItem(DAUERMERKER);
      if (!antwort.ok || !kannErneuern()) return false;
      const { access_token, expires_in } = (await antwort.json()) as Antwort;
      if (!access_token) return false;
      merkeToken(access_token, expires_in);
      return true;
    } catch {
      return false;
    } finally {
      laufend = undefined;
    }
  })();
  return laufend;
}

/** Gültiger Zugang, wenn nötig frisch geholt. */
export const holeZugang = async () => zugang() ?? ((await erneuere()) ? zugang() : undefined);

/** Auch während des Erneuerns: Sonst würde die Ampel nach jedem Aufwachen des Geräts kurz gelb. */
export const angemeldet = () => !!zugang() || !!laufend;

const rest = () => (JSON.parse(sessionStorage.getItem(MERKER) ?? "{}") as { bis?: number }).bis ?? 0;

/** Meldet, wann sich nachzusehen lohnt, ob der Zugang noch gilt. Google sagt nicht Bescheid, wenn er abläuft. */
export function beobachteZugang(melde: () => void): () => void {
  const sieh = () => {
    if (kannErneuern() && rest() - Date.now() < VORLAUF) void erneuere().then(melde);
    melde();
  };
  const takt = setInterval(sieh, 30_000);
  // Im Hintergrund stellt der Browser die Uhr langsam.
  window.addEventListener("focus", sieh);
  return () => {
    clearInterval(takt);
    window.removeEventListener("focus", sieh);
  };
}

let abmeldung: Promise<unknown> = Promise.resolve();

/** Meldet dieses Gerät ab, auch dauerhaft. */
export function vergissZugang() {
  verwirfToken();
  if (!localStorage.getItem(DAUERMERKER)) return;
  localStorage.removeItem(DAUERMERKER);
  abmeldung = fetch(`${DAUERHAFT}/ende`, { method: "POST", keepalive: true }).catch(() => {});
}

let moeglich: Promise<boolean> | undefined;

/** Ob diese Adresse die dauerhafte Anmeldung anbietet. */
function dauerhaftMoeglich(): Promise<boolean> {
  moeglich ??= fetch(DAUERHAFT, { signal: AbortSignal.timeout(5000) }).then((a) => a.status === 204 && a.headers.has("X-Anmeldung"));
  return moeglich.catch(() => {
    moeglich = undefined;
    return false;
  });
}

/** Führt zur Anmeldeseite von Google und kommt mit neu geladener App zurück. Erfüllt sich deshalb nie. */
function geheZurAnmeldung(email?: string): Promise<never> {
  sessionStorage.setItem(RUECKWEG, window.location.hash);
  erlaubeVerlassen();
  window.location.assign(`${DAUERHAFT}/start${email ? `?konto=${encodeURIComponent(email)}` : ""}`);
  return new Promise((_, nein) => {
    // „Zurück“ im Browser kann diese Seite unverändert wieder zeigen.
    window.addEventListener("pageshow", () => nein(AUSGAENGE.abgebrochen!), { once: true });
  });
}

/** Meldet bei Google an, dauerhaft oder über das Anmeldefenster. Muss aus einem Klick heraus gerufen werden. */
export async function meldeAn(email?: string): Promise<void> {
  const rueckkehr = zurueck;
  zurueck = undefined;
  if (rueckkehr?.fehler) throw rueckkehr.fehler;
  // Vielleicht hat sich inzwischen ein anderes Fenster angemeldet; das Konto prüft, wer hier ruft.
  meine = localStorage.getItem(DAUERMERKER) ?? undefined;
  if (await erneuere()) return;
  // Sonst ginge es ohne Klick gleich wieder zu Google, etwa wenn der Browser Cookies sperrt.
  if (rueckkehr) throw AUSGAENGE.fehler!;
  await abmeldung;
  if (await dauerhaftMoeglich()) return geheZurAnmeldung(email);

  let konto: GoogleKonto;
  try {
    konto = await ladeGoogle();
  } catch {
    throw new AnmeldungFehlt("Google ist gerade nicht erreichbar. Bitte prüfe die Internetverbindung.");
  }
  const antwort = await new Promise<Antwort>((ja, nein) => {
    konto
      .initTokenClient({
        client_id: GOOGLE.clientId,
        scope: BEREICH,
        ...(email && { login_hint: email }),
        callback: ja,
        error_callback: ({ type }) =>
          nein(
            new AnmeldungFehlt(
              type === "popup_failed_to_open"
                ? "Der Browser hat das Anmeldefenster blockiert. Bitte erlaube es für diese Seite."
                : "Die Anmeldung wurde abgebrochen.",
              type !== "popup_failed_to_open",
            ),
          ),
      })
      .requestAccessToken();
  });
  if (!antwort.access_token) throw new AnmeldungFehlt("Die Anmeldung wurde abgebrochen.", true);
  // Google lässt den Nutzer einzelne Berechtigungen abwählen.
  if (!antwort.scope?.split(" ").includes(BEREICH)) {
    throw new AnmeldungFehlt(OHNE_DRIVE);
  }
  merkeToken(antwort.access_token, antwort.expires_in);
}

/** Anfrage an Google mit der aktuellen Anmeldung. Wirft bei jeder Antwort außer 2xx. */
export async function rufe(adresse: string, init: RequestInit = {}, frist = 30_000): Promise<Response> {
  const frage = async () => {
    const token = await holeZugang();
    if (!token) throw new Abgemeldet("Nicht angemeldet");
    return fetch(adresse, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(frist),
    });
  };
  let antwort = await frage();
  if (antwort.status === 401 && kannErneuern()) {
    verwirfToken();
    antwort = await frage();
  }
  if (antwort.status === 401) {
    verwirfToken();
    throw new Abgemeldet("Anmeldung abgelaufen");
  }
  if (!antwort.ok) throw new DriveFehler(antwort.status);
  return antwort;
}

export class DriveFehler extends Error {
  constructor(readonly status: number) {
    super(`Google Drive antwortet mit ${status}`);
  }
}
