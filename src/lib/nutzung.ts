import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { holeZugang, zugang } from "@/drive/anmeldung";
import { hatMaus, liesAnzeige } from "@/lib/anzeige";
import type { Art, Ereignis, Geraet, Tag, Tagesprotokoll, Vorschlag } from "@/model/nutzung";
import { version } from "../../package.json";

/**
 * Schreibt mit, wie die App benutzt wird: nur im eigenen Stammbaum, mit sichtbarem Hinweis, bis man ihn wegtippt, und
 * abschaltbar. Liegt zuerst im Browser und geht dann über functions/api/nutzung in den Speicher des Briefkastens.
 */
const ADRESSE = "/api/nutzung";
const EINSTELLUNG = "nutzung";
const TAGE = "nutzung-tage";
const POST = "nutzung-vorschlaege";
/** Wie der Verwalter die Stammbäume nennt. Bleibt auf seinem Gerät. */
const NAMEN = "nutzung-namen";
/** Mehr braucht auch ein langer Tag nicht; schützt den Speicher des Browsers. */
const HOECHSTENS = 4000;
/** Größere Sendungen lässt der Browser beim Schließen des Fensters nicht mehr zu. */
const BEIM_SCHLIESSEN = 60_000;
const SENDEPAUSE = 60_000;

export interface Einstellung {
  an: boolean;
  /** Hinweis gelesen. */
  gesehen?: true;
  /** Zufällige Kennung des Geräts, damit sich seine Tage zusammen zeigen und löschen lassen. */
  geraet: string;
  /** Nach dem Ausschalten: bei Cloudflare noch zu löschen. */
  loeschen?: true;
}

const zuhoerer = new Set<() => void>();
const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};

function lies<T>(schluessel: string, sonst: T): T {
  try {
    return (JSON.parse(localStorage.getItem(schluessel) ?? "null") as T | null) ?? sonst;
  } catch {
    return sonst;
  }
}
function schreibe(schluessel: string, wert: unknown) {
  try {
    localStorage.setItem(schluessel, JSON.stringify(wert));
  } catch {
    // Ist der Speicher voll, fehlt eben ein Stück im Protokoll. Der Stammbaum geht vor.
  }
}

const alsKennung = (sechzehn: Uint8Array) => btoa(String.fromCharCode(...sechzehn)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const neueKennung = () => alsKennung(crypto.getRandomValues(new Uint8Array(16)));

/**
 * Auf jedem Gerät dieselbe, ohne sie irgendwo abzulegen: Prüfsumme der zufälligen Kennung, die Google der Datei gibt.
 * Zurückrechnen lässt sie sich nicht.
 */
export async function stammbaumkennung(dateiId: string): Promise<string> {
  const summe = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`stammbaum nutzung ${dateiId}`));
  return alsKennung(new Uint8Array(summe).slice(0, 16));
}

const roh = () => localStorage.getItem(EINSTELLUNG);
export const liesEinstellung = () => lies<Einstellung | undefined>(EINSTELLUNG, undefined);
/** Fehlt, solange noch nie ein eigener Stammbaum mit Google Drive offen war. */
export function useEinstellung(): Einstellung | undefined {
  // Der Text ist zwischen zwei Änderungen derselbe, ein frisch gelesenes Objekt nicht.
  return useSyncExternalStore(beobachte, roh) ? liesEinstellung() : undefined;
}

function setze(neu: Einstellung) {
  schreibe(EINSTELLUNG, neu);
  zuhoerer.forEach((ruf) => ruf());
}

/** Schaltet ein oder aus. Aus heißt: Auch das schon Aufgezeichnete wird gelöscht, hier und bei Cloudflare. */
export function stelleEin(an: boolean) {
  const bisher = liesEinstellung();
  setze({ an, gesehen: true, geraet: bisher?.geraet ?? neueKennung(), ...((!an || bisher?.loeschen) && { loeschen: true }) });
  if (!an) localStorage.removeItem(TAGE);
  void sende();
}

export function verstanden() {
  const bisher = liesEinstellung();
  if (bisher) setze({ ...bisher, gesehen: true });
}

/** Beim Entfernen des Stammbaums von diesem Gerät. */
export function vergissNutzung() {
  for (const schluessel of [EINSTELLUNG, TAGE, POST, NAMEN]) localStorage.removeItem(schluessel);
}

let laeuft = false;
/** Nur im eigenen, geöffneten Stammbaum; nie für Gäste, im Beispiel oder bei geteilten Stammbäumen. */
export function schalteMitschrift(an: boolean) {
  laeuft = an;
  if (an && !liesEinstellung()) setze({ an: true, geraet: neueKennung() });
  ordneEin();
}

/** Schlüssel ist „Datum/Stammbaum“ oder nur das Datum, solange der Stammbaum noch nicht feststeht. */
type Tage = Record<string, { offen: boolean; ereignisse: Ereignis[] }>;
const heute = () => new Date().toLocaleDateString("sv-SE");

let datei: string | undefined;
let stammbaum: string | undefined;
/** Der geöffnete Stammbaum, sobald er in Google Drive liegt. */
export const dieserStammbaum = () => stammbaum;

let steht: Promise<void> = Promise.resolve();
export const waehleStammbaum = (dateiId: string | undefined) => (steht = stelleFest(dateiId));

async function stelleFest(dateiId: string | undefined) {
  datei = dateiId;
  stammbaum = undefined;
  if (!dateiId) return;
  const kennung = await stammbaumkennung(dateiId);
  // Inzwischen kann schon ein anderer offen sein.
  if (datei !== dateiId) return;
  stammbaum = kennung;
  ordneEin();
}

/** Was vor dem Anlegen des Stammbaums oder von einer älteren Fassung der App aufgezeichnet wurde, gehört zu ihm. */
function ordneEin() {
  if (!laeuft || !stammbaum) return;
  const tage = lies<Tage>(TAGE, {});
  for (const [schluessel, tag] of Object.entries(tage)) {
    if (schluessel.includes("/")) continue;
    delete tage[schluessel];
    // Frühere Tage, die schon angekommen sind, nicht noch einmal schicken: Damit begänne ihre Frist von vorn.
    if (!tag.offen && schluessel < heute()) continue;
    const ziel = `${schluessel}/${stammbaum}`;
    const ereignisse = [...tag.ereignisse, ...(tage[ziel]?.ereignisse ?? [])].sort((a, b) => a.z - b.z).slice(0, HOECHSTENS);
    tage[ziel] = { offen: true, ereignisse };
  }
  schreibe(TAGE, tage);
}

export function merke(a: Art, w: string, zurueck?: boolean) {
  if (!laeuft || !liesEinstellung()?.an) return;
  const tage = lies<Tage>(TAGE, {});
  const tag = (tage[stammbaum ? `${heute()}/${stammbaum}` : heute()] ??= { offen: true, ereignisse: [] });
  if (tag.ereignisse.length >= HOECHSTENS) return;
  tag.ereignisse.push({ z: Date.now(), a, w, ...(zurueck && { r: 1 as const }) });
  tag.offen = true;
  schreibe(TAGE, tage);
}

/** Etwas, das man beginnt und zu Ende bringt. Wird die Ansicht ohne `fertig` verlassen, gilt es als abgebrochen. */
export function useAblauf(name: string, an = true): () => void {
  const offen = useRef(false);
  useEffect(() => {
    if (!an) return;
    merke("anfang", name);
    offen.current = true;
    return () => {
      if (offen.current) merke("abbruch", name);
      offen.current = false;
    };
  }, [name, an]);
  return useCallback(() => {
    if (offen.current) merke("fertig", name);
    offen.current = false;
  }, [name]);
}

export function diesesGeraet(): Geraet {
  const { groesse, farben } = liesAnzeige();
  const [breite, hoehe] = [window.innerWidth, window.innerHeight];
  return {
    art: hatMaus() || !window.matchMedia("(pointer: coarse)").matches ? "Computer" : Math.min(breite, hoehe) < 600 ? "Handy" : "Tablet",
    breite,
    hoehe,
    groesse,
    farben,
    app: window.matchMedia("(display-mode: standalone)").matches,
    version,
  };
}

async function rufe(weg: string, init: RequestInit): Promise<Response> {
  const antwort = await fetch(`${ADRESSE}${weg}`, init);
  if (antwort.headers.get("X-Nutzung") !== "1") throw new Error("Hier gibt es kein Protokoll");
  return antwort;
}

let sendet = false;
let zuletzt = 0;

/** Schickt alles Offene. Ohne Anmeldung oder Internet bleibt es liegen und geht beim nächsten Mal mit. */
export async function sende(schliesst = false): Promise<void> {
  const einstellung = liesEinstellung();
  if (sendet || !(einstellung?.loeschen || Object.values(lies<Tage>(TAGE, {})).some((t) => t.offen) || lies<unknown[]>(POST, []).length)) return;
  if (schliesst && Date.now() - zuletzt < SENDEPAUSE) return;
  sendet = true;
  zuletzt = Date.now();
  try {
    // Gleich nach dem Öffnen ginge sonst etwas ohne Stammbaum hinaus.
    await steht;
    // Beim Schließen bleibt keine Zeit, den Zugang zu erneuern.
    const token = schliesst ? zugang() : await holeZugang();
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    if (einstellung?.loeschen && (await rufe(`/geraet/${einstellung.geraet}`, { method: "DELETE", headers })).ok) {
      const jetzt = liesEinstellung();
      if (jetzt) setze({ ...jetzt, loeschen: undefined });
    }
    for (const post of lies<Post[]>(POST, [])) await schickeVorschlag(post, headers);
    if (!liesEinstellung()?.an || !einstellung) return;
    const geraet = diesesGeraet();
    // Der Schlüssel ist zugleich der Weg beim Dienst. Er nennt den Stammbaum, zu dem der Tag gehört, auch wenn gerade ein anderer offen ist.
    for (const [schluessel, tag] of Object.entries(lies<Tage>(TAGE, {}))) {
      if (!tag.offen) continue;
      const body = JSON.stringify({ v: 1, geraet, ereignisse: tag.ereignisse } satisfies Tagesprotokoll);
      if (!(await rufe(`/tag/${einstellung.geraet}/${schluessel}`, { method: "PUT", headers, body, keepalive: schliesst && body.length < BEIM_SCHLIESSEN })).ok) continue;
      // Inzwischen kann etwas dazugekommen oder alles gelöscht worden sein.
      const tage = lies<Tage>(TAGE, {});
      const jetzt = tage[schluessel];
      if (!jetzt) continue;
      if (schluessel.slice(0, 10) < heute()) delete tage[schluessel];
      else jetzt.offen = jetzt.ereignisse.length > tag.ereignisse.length;
      schreibe(TAGE, tage);
    }
  } catch {
    // Beim nächsten Mal wieder.
  } finally {
    sendet = false;
  }
}

interface Post {
  id: string;
  stammbaum?: string;
  inhalt: Vorschlag;
}
const wegZu = ({ id, stammbaum: baum }: Omit<Post, "inhalt">) => `/vorschlag/${id}${baum ? `/${baum}` : ""}`;

async function schickeVorschlag(post: Post, headers: Record<string, string>): Promise<boolean> {
  const { ok } = await rufe(wegZu(post), { method: "PUT", headers, body: JSON.stringify(post.inhalt) });
  if (ok) schreibe(POST, lies<{ id: string }[]>(POST, []).filter((p) => p.id !== post.id));
  return ok;
}

/** `true`, wenn er angekommen ist; sonst liegt er auf dem Gerät bereit und geht später von selbst mit. */
export async function schlageVor(text: string, seite: string): Promise<boolean> {
  const post: Post = { id: neueKennung(), ...(stammbaum && { stammbaum }), inhalt: { v: 1, text, seite, zeit: new Date().toISOString(), geraet: diesesGeraet() } };
  schreibe(POST, [...lies<unknown[]>(POST, []), post]);
  try {
    const token = await holeZugang();
    return !!token && (await schickeVorschlag(post, { Authorization: `Bearer ${token}` }));
  } catch {
    return false;
  }
}

export interface Protokolle {
  tage: Tag[];
  vorschlaege: Post[];
}

export class NutzungFehler extends Error {
  constructor(readonly status: number) {
    super(`Nutzung: ${status}`);
  }
}

/** Für den Verwalter: alles, was da ist, neueste Tage zuerst. */
export async function hole(code: string): Promise<Protokolle> {
  const antwort = await rufe("", { headers: { "X-Code": code }, cache: "no-store" });
  if (!antwort.ok) throw new NutzungFehler(antwort.status);
  const { tage, vorschlaege } = (await antwort.json()) as Protokolle;
  return {
    tage: tage.filter((t) => t.inhalt.v === 1 && Array.isArray(t.inhalt.ereignisse)).sort((a, b) => b.datum.localeCompare(a.datum)),
    vorschlaege: vorschlaege.filter((v) => v.inhalt.v === 1).sort((a, b) => b.inhalt.zeit.localeCompare(a.inhalt.zeit)),
  };
}

export async function erledigeVorschlag(vorschlag: Post, code: string) {
  const antwort = await rufe(wegZu(vorschlag), { method: "DELETE", headers: { "X-Code": code } });
  if (!antwort.ok) throw new NutzungFehler(antwort.status);
}

/** Löscht Protokoll und Vorschläge aller Geräte endgültig. Aufgezeichnet wird danach weiter. */
export async function loescheAlles(code: string) {
  const antwort = await rufe("", { method: "DELETE", headers: { "X-Code": code } });
  if (!antwort.ok) throw new NutzungFehler(antwort.status);
  localStorage.removeItem(TAGE);
}

/** Dasselbe nur für einen Stammbaum. */
export async function loescheStammbaum(kennung: string, code: string) {
  const antwort = await rufe(`/stammbaum/${kennung}`, { method: "DELETE", headers: { "X-Code": code } });
  if (!antwort.ok) throw new NutzungFehler(antwort.status);
  schreibe(TAGE, Object.fromEntries(Object.entries(lies<Tage>(TAGE, {})).filter(([schluessel]) => !schluessel.endsWith(`/${kennung}`))));
}

export const liesNamen = () => lies<Record<string, string>>(NAMEN, {});
export const speichereNamen = (namen: Record<string, string>) => schreibe(NAMEN, namen);
