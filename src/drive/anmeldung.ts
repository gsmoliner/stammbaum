import { GOOGLE } from "@/config";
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

/** Die Anmeldung kam nicht zustande; `message` ist für den Nutzer bestimmt. */
export class AnmeldungFehlt extends Error {
  override name = "AnmeldungFehlt";
}

let bibliothek: Promise<GoogleKonto> | undefined;

/**
 * Lädt die Anmeldung von Google. Vorab aufrufen: Beginnt das Laden erst beim Klick, halten manche Browser das
 * Anmeldefenster für unerwünschte Werbung.
 */
export function ladeGoogle(): Promise<GoogleKonto> {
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

/** Gültiger Zugang dieses Fensters. Er übersteht das Neuladen, aber nicht das Schließen. */
export function zugang(): string | undefined {
  try {
    const { token, bis } = JSON.parse(sessionStorage.getItem(MERKER) ?? "{}") as { token?: string; bis?: number };
    return bis && bis > Date.now() ? token : undefined;
  } catch {
    return undefined;
  }
}

/** Meldet, wann sich nachzusehen lohnt, ob der Zugang noch gilt. Google sagt nicht Bescheid, wenn er abläuft. */
export function beobachteZugang(melde: () => void): () => void {
  const takt = setInterval(melde, 30_000);
  // Im Hintergrund stellt der Browser die Uhr langsam.
  window.addEventListener("focus", melde);
  return () => {
    clearInterval(takt);
    window.removeEventListener("focus", melde);
  };
}

export function vergissZugang() {
  sessionStorage.removeItem(MERKER);
}

/** Öffnet das Anmeldefenster von Google. Muss aus einem Klick heraus gerufen werden. */
export async function meldeAn(email?: string): Promise<void> {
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
            ),
          ),
      })
      .requestAccessToken();
  });
  if (!antwort.access_token) throw new AnmeldungFehlt("Die Anmeldung wurde abgebrochen.");
  // Google lässt den Nutzer einzelne Berechtigungen abwählen.
  if (!antwort.scope?.split(" ").includes(BEREICH)) {
    throw new AnmeldungFehlt("Ohne den Zugriff auf Google Drive kann die App nicht speichern. Bitte setze das Häkchen dafür.");
  }
  // Eine Minute Reserve, damit kein Speichern an der Grenze scheitert.
  const bis = Date.now() + (Number(antwort.expires_in ?? 0) - 60) * 1000;
  sessionStorage.setItem(MERKER, JSON.stringify({ token: antwort.access_token, bis }));
}

/** Anfrage an Google mit der aktuellen Anmeldung. Wirft bei jeder Antwort außer 2xx. */
export async function rufe(adresse: string, init: RequestInit = {}, frist = 30_000): Promise<Response> {
  const token = zugang();
  if (!token) throw new Abgemeldet("Nicht angemeldet");
  const antwort = await fetch(adresse, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(frist),
  });
  if (antwort.status === 401) {
    vergissZugang();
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
