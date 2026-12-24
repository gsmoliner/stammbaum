import { GOOGLE } from "../../../src/config";

/**
 * Hält Nutzer bei Google angemeldet, läuft bei Cloudflare Pages unter /api/anmeldung. Der Dauerzugang (Refresh Token)
 * liegt verschlüsselt als Cookie im Browser des Nutzers. Hier wird nichts gespeichert und nichts mitgeschrieben; der
 * Schlüssel dafür leitet sich vom Geheimnis ab, das nur Cloudflare kennt. Ohne Geheimnis meldet sich die App wie
 * bisher im Browser an (src/drive/anmeldung.ts).
 */
export interface Umgebung {
  GOOGLE_GEHEIMNIS?: string;
}

const BEREICH = "https://www.googleapis.com/auth/drive.file";
const FRAGE = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
/** „__Host-“ bindet die Cookies an genau diese Adresse. */
const DAUER = "__Host-dauer";
const VERSUCH = "__Host-versuch";
/** Länger lassen Browser kein Cookie zu; jede Erneuerung setzt die Frist neu. */
const FRIST = 400 * 24 * 60 * 60;
const VERSUCH_FRIST = 10 * 60;

const cookie = (name: string, wert: string, frist: number, art: "Strict" | "Lax") =>
  `${name}=${wert}; Path=/; Max-Age=${frist}; Secure; HttpOnly; SameSite=${art}`;

function antworte(status: number, inhalt?: unknown, cookies: string[] = []): Response {
  const antwort = new Response(inhalt === undefined ? null : JSON.stringify(inhalt), {
    status,
    // Am ersten Kopf erkennt die App, dass es die dauerhafte Anmeldung an dieser Adresse gibt.
    headers: { "X-Anmeldung": "1", "Cache-Control": "no-store", "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" },
  });
  for (const c of cookies) antwort.headers.append("Set-Cookie", c);
  return antwort;
}

function leiteWeiter(ziel: string, cookies: string[]): Response {
  const antwort = new Response(null, { status: 302, headers: { Location: ziel, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  for (const c of cookies) antwort.headers.append("Set-Cookie", c);
  return antwort;
}

interface Aufruf {
  request: Request;
  env: Umgebung;
}

export async function onRequest({ request, env }: Aufruf): Promise<Response> {
  const geheimnis = env.GOOGLE_GEHEIMNIS?.trim();
  if (!geheimnis) return antworte(503);
  const url = new URL(request.url);
  const weg = url.pathname.replace(/^\/api\/anmeldung\/?/, "");
  switch (`${request.method} ${weg}`) {
    case "GET ":
      return antworte(204);
    case "GET start":
      return beginne(url);
    case "GET zurueck":
      return kehreZurueck(request, url, geheimnis);
    case "POST zugang":
    case "POST ende":
      // Nur die eigene Seite; eine fremde könnte die Antwort zwar nicht lesen, aber abmelden.
      if (request.headers.get("Origin") !== url.origin) return antworte(403);
      return weg === "ende" ? antworte(204, undefined, [cookie(DAUER, "", 0, "Strict")]) : erneuere(request, geheimnis);
    default:
      return antworte(404);
  }
}

const rueckAdresse = (url: URL) => `${url.origin}/api/anmeldung/zurueck`;

/** Schickt zur Anmeldeseite von Google. */
function beginne(url: URL): Response {
  const kennung = zuText(crypto.getRandomValues(new Uint8Array(24)));
  const konto = url.searchParams.get("konto");
  const ziel = new URL(FRAGE);
  ziel.search = new URLSearchParams({
    client_id: GOOGLE.clientId,
    redirect_uri: rueckAdresse(url),
    response_type: "code",
    scope: BEREICH,
    access_type: "offline",
    // Einen Dauerzugang gibt Google nur mit ausdrücklicher Zustimmung heraus.
    prompt: konto ? "consent" : "select_account consent",
    state: kennung,
    ...(konto && { login_hint: konto }),
  }).toString();
  return leiteWeiter(ziel.href, [cookie(VERSUCH, kennung, VERSUCH_FRIST, "Lax")]);
}

/** Google schickt hierher zurück. Der Ausgang steht für die App in der Adresse, Vertrauliches nie. */
async function kehreZurueck(request: Request, url: URL, geheimnis: string): Promise<Response> {
  const fertig = (ausgang: string, ...cookies: string[]) => leiteWeiter(`/?anmeldung=${ausgang}`, [cookie(VERSUCH, "", 0, "Lax"), ...cookies]);
  const kennung = liesCookie(request, VERSUCH);
  // Sonst könnte ein fremder Link jemanden unbemerkt mit einem anderen Konto anmelden.
  if (!kennung || url.searchParams.get("state") !== kennung) return fertig("fehler");
  const code = url.searchParams.get("code");
  if (!code) return fertig(url.searchParams.get("error") === "access_denied" ? "abgebrochen" : "fehler");
  try {
    const { ok, inhalt } = await frageGoogle({ grant_type: "authorization_code", code, redirect_uri: rueckAdresse(url) }, geheimnis);
    // Google lässt den Nutzer einzelne Berechtigungen abwählen.
    if (ok && !String(inhalt.scope ?? "").split(" ").includes(BEREICH)) return fertig("ohne-drive");
    if (!ok || typeof inhalt.refresh_token !== "string") return fertig("fehler");
    return fertig("ok", cookie(DAUER, await verschluessle(inhalt.refresh_token, geheimnis), FRIST, "Strict"));
  } catch {
    return fertig("fehler");
  }
}

/** Gibt der App einen frischen Zugang für rund eine Stunde. 401 heißt: neu anmelden; 502: später noch einmal. */
async function erneuere(request: Request, geheimnis: string): Promise<Response> {
  const abgelaufen = () => antworte(401, undefined, [cookie(DAUER, "", 0, "Strict")]);
  const alt = liesCookie(request, DAUER);
  const dauer = alt && (await entschluessle(alt, geheimnis).catch(() => undefined));
  if (!dauer) return abgelaufen();
  try {
    const { ok, inhalt } = await frageGoogle({ grant_type: "refresh_token", refresh_token: dauer }, geheimnis);
    if (inhalt.error === "invalid_grant") return abgelaufen();
    if (!ok || typeof inhalt.access_token !== "string") return antworte(502);
    const neu = typeof inhalt.refresh_token === "string" ? inhalt.refresh_token : dauer;
    return antworte(200, { access_token: inhalt.access_token, expires_in: inhalt.expires_in }, [
      cookie(DAUER, await verschluessle(neu, geheimnis), FRIST, "Strict"),
    ]);
  } catch {
    return antworte(502);
  }
}

async function frageGoogle(angaben: Record<string, string>, geheimnis: string): Promise<{ ok: boolean; inhalt: Record<string, unknown> }> {
  const antwort = await fetch(TOKEN, {
    method: "POST",
    body: new URLSearchParams({ client_id: GOOGLE.clientId, client_secret: geheimnis, ...angaben }),
    signal: AbortSignal.timeout(10_000),
  });
  return { ok: antwort.ok, inhalt: (await antwort.json()) as Record<string, unknown> };
}

function liesCookie(request: Request, name: string): string | undefined {
  for (const teil of (request.headers.get("Cookie") ?? "").split(";")) {
    const [n, ...wert] = teil.trim().split("=");
    if (n === name) return wert.join("=") || undefined;
  }
  return undefined;
}

const NONCE = 12;

async function schluessel(geheimnis: string): Promise<CryptoKey> {
  // Das Geheimnis von Google ist lang und zufällig, eine einfache Ableitung genügt.
  const roh = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`dauerzugang:${geheimnis}`));
  return crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function verschluessle(text: string, geheimnis: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(NONCE));
  const geheim = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await schluessel(geheimnis), new TextEncoder().encode(text));
  return zuText(new Uint8Array([...iv, ...new Uint8Array(geheim)]));
}

async function entschluessle(text: string, geheimnis: string): Promise<string> {
  const alles = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (z) => z.charCodeAt(0));
  const klar = await crypto.subtle.decrypt({ name: "AES-GCM", iv: alles.slice(0, NONCE) }, await schluessel(geheimnis), alles.slice(NONCE));
  return new TextDecoder().decode(klar);
}

const zuText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
