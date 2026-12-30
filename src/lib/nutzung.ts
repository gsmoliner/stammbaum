import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { holeZugang, zugang } from "@/drive/anmeldung";
import { hatMaus, liesAnzeige } from "@/lib/anzeige";
import { FEIN, type Angaben, type Art, type Ereignis, type Geraet, type Tag, type Tagesprotokoll, type Vorschlag } from "@/model/nutzung";
import { version } from "../../package.json";

/**
 * Schreibt mit, wie die App benutzt wird: nur im eigenen Stammbaum, mit sichtbarem Hinweis, bis man ihn wegtippt, und
 * abschaltbar. Liegt zuerst im Browser und geht dann über functions/api/nutzung in den Speicher des Briefkastens.
 */
const ADRESSE = "/api/nutzung";
const EINSTELLUNG = "nutzung";
const TAGE = "nutzung-tage";
/** Das Neueste, das noch nicht bei den Tagen steht: Sonst würde bei jedem Klick der ganze Tag neu geschrieben. */
const NEUES = "nutzung-neu";
const POST = "nutzung-vorschlaege";
/** Wie der Verwalter die Stammbäume nennt. Bleibt auf seinem Gerät. */
const NAMEN = "nutzung-namen";
/** Mehr braucht auch ein langer Tag nicht; schützt den Speicher des Browsers. Zuerst fallen Mausbewegungen und Ähnliches weg. */
const HOECHSTENS = 16_000;
const HOECHSTENS_FEIN = 12_000;
/** Zeichen für alle Tage zusammen, wenn lange nichts abgeschickt werden konnte. Der Browser gibt etwa fünf Millionen für die ganze App. */
const PLATZ = 2_000_000;
const BUENDEL = 100;
/** Größere Sendungen lässt der Browser beim Schließen des Fensters nicht mehr zu. */
const BEIM_SCHLIESSEN = 60_000;
const SENDEPAUSE = 2 * 60_000;

export interface Einstellung {
  an: boolean;
  /** Hinweis gelesen. `true` war die erste Fassung, die noch nichts von Mausbewegungen sagte. */
  gesehen?: true | 2;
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
  setze({ an, gesehen: 2, geraet: bisher?.geraet ?? neueKennung(), ...((!an || bisher?.loeschen) && { loeschen: true }) });
  if (!an) vergissTage();
  void sende();
}

export function verstanden() {
  const bisher = liesEinstellung();
  if (bisher) setze({ ...bisher, gesehen: 2 });
}

function vergissTage() {
  for (const schluessel of [TAGE, NEUES]) localStorage.removeItem(schluessel);
}

/** Beim Entfernen des Stammbaums von diesem Gerät. */
export function vergissNutzung() {
  for (const schluessel of [EINSTELLUNG, TAGE, NEUES, POST, NAMEN]) localStorage.removeItem(schluessel);
}

let laeuft = false;
/** Nur im eigenen, geöffneten Stammbaum; nie für Gäste, im Beispiel oder bei geteilten Stammbäumen. */
export function schalteMitschrift(an: boolean) {
  laeuft = an;
  if (an && !liesEinstellung()) setze({ an: true, geraet: neueKennung() });
  ordneEin();
}

/** Schlüssel ist „Datum/Stammbaum“ oder nur das Datum, solange der Stammbaum noch nicht feststeht. */
export type Tage = Record<string, { offen: boolean; ereignisse: Ereignis[] }>;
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
  sammle();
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

interface Neues {
  schluessel: string;
  ereignisse: Ereignis[];
}

export function merke(a: Art, w: string, angaben?: Angaben) {
  if (!laeuft || !liesEinstellung()?.an) return;
  const schluessel = stammbaum ? `${heute()}/${stammbaum}` : heute();
  let neues = lies<Neues | undefined>(NEUES, undefined);
  if (neues && (neues.schluessel !== schluessel || neues.ereignisse.length >= BUENDEL)) {
    sammle();
    neues = undefined;
  }
  schreibe(NEUES, { schluessel, ereignisse: [...(neues?.ereignisse ?? []), { z: Date.now(), a, w, ...angaben }] } satisfies Neues);
}

/** Legt das Neueste zu den Tagen. */
export function sammle() {
  const neues = lies<Neues | undefined>(NEUES, undefined);
  if (!neues) return;
  localStorage.removeItem(NEUES);
  const tage = lies<Tage>(TAGE, {});
  // Früheres, das schon angekommen ist, braucht hier keinen Platz mehr.
  for (const [schluessel, { offen }] of Object.entries(tage)) if (!offen && schluessel.slice(0, 10) < heute()) delete tage[schluessel];
  const tag = (tage[neues.schluessel] ??= { offen: true, ereignisse: [] });
  for (const e of neues.ereignisse) {
    if (tag.ereignisse.length >= (FEIN.has(e.a) ? HOECHSTENS_FEIN : HOECHSTENS)) continue;
    tag.ereignisse.push(e);
    tag.offen = true;
  }
  for (const [, aeltester] of Object.entries(tage).sort(([a], [b]) => a.localeCompare(b))) {
    if (JSON.stringify(tage).length <= PLATZ) break;
    aeltester.ereignisse = aeltester.ereignisse.filter((e) => !FEIN.has(e.a));
    aeltester.offen = true;
  }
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

/**
 * Wie `useAblauf`, aber erst ab der ersten Änderung: Nur Anschauen ist kein Abbruch, von Hand Zurückgenommenes auch nicht.
 * Als abgebrochen gilt, wer mit offenen Änderungen weggeht und sie verwirft.
 */
export function useAenderung(name: string, geaendert: boolean): (ausgang: "fertig" | "zaehltNicht") => void {
  const offen = useRef(false);
  useEffect(() => {
    if (geaendert && !offen.current) merke("anfang", name);
    offen.current = geaendert;
  }, [name, geaendert]);
  useEffect(() => () => {
    if (offen.current) merke("abbruch", name);
    offen.current = false;
  }, [name]);
  return useCallback((ausgang) => {
    if (offen.current && ausgang === "fertig") merke("fertig", name);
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

const bytes = (text: string) => new TextEncoder().encode(text);

/** Verkleinert auf etwa ein Zehntel. Ältere Browser schicken es, wie es ist. */
async function packe(text: string): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof CompressionStream === "undefined") return bytes(text);
  return new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
}

async function packeAus(daten: ArrayBuffer): Promise<string> {
  const [a, b] = new Uint8Array(daten);
  if (a !== 0x1f || b !== 0x8b) return new TextDecoder().decode(daten);
  return new Response(new Blob([daten]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

/** Der Verwalter hat inzwischen gelöscht: Das Ältere fällt auch hier weg, der Rest geht beim nächsten Mal mit. */
function entferneBis(schluessel: string, zeitpunkt: number) {
  const tage = lies<Tage>(TAGE, {});
  const tag = tage[schluessel];
  if (!tag || !zeitpunkt) return;
  tag.ereignisse = tag.ereignisse.filter((e) => e.z > zeitpunkt);
  if (!tag.ereignisse.length) delete tage[schluessel];
  schreibe(TAGE, tage);
}

let sendet = false;
let zuletzt = 0;

/** Schickt alles Offene. Ohne Anmeldung oder Internet bleibt es liegen und geht beim nächsten Mal mit. */
export async function sende(schliesst = false): Promise<void> {
  sammle();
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
      const text = JSON.stringify({ v: 1, geraet, ereignisse: tag.ereignisse } satisfies Tagesprotokoll);
      // Beim Schließen bleibt zum Packen vielleicht keine Zeit mehr; was klein genug ist, geht deshalb gleich hinaus.
      const body = schliesst && text.length < BEIM_SCHLIESSEN ? bytes(text) : await packe(text);
      const antwort = await rufe(`/tag/${einstellung.geraet}/${schluessel}`, {
        method: "PUT",
        headers: { ...headers, "X-Ab": String(Math.min(...tag.ereignisse.map((e) => e.z))) },
        body,
        keepalive: schliesst && body.length < BEIM_SCHLIESSEN,
      });
      if (antwort.status === 409) {
        entferneBis(schluessel, Number(antwort.headers.get("X-Geleert")));
        continue;
      }
      if (!antwort.ok) continue;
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
  const { tage, vorschlaege } = (await antwort.json()) as { tage: (Omit<Tag, "inhalt"> & { weg: string })[]; vorschlaege: Post[] };
  // Jeder Tag einzeln, sonst wäre es dem Dienst auf einmal zu viel.
  const geholt: Tag[] = [];
  const offen = [...tage];
  const holeNaechsten = async () => {
    for (let t = offen.shift(); t; t = offen.shift()) {
      const { weg, ...angaben } = t;
      const tag = await rufe(`/tag/${weg}`, { headers: { "X-Code": code }, cache: "no-store" });
      // Inzwischen verfallen oder mit einem früheren Code abgelegt.
      if (tag.status === 404) continue;
      if (!tag.ok) throw new NutzungFehler(tag.status);
      const inhalt = JSON.parse(await packeAus(await tag.arrayBuffer())) as Tagesprotokoll;
      if (inhalt.v === 1 && Array.isArray(inhalt.ereignisse)) geholt.push({ ...angaben, inhalt });
    }
  };
  await Promise.all(Array.from({ length: 6 }, holeNaechsten));
  return {
    tage: geholt.sort((a, b) => b.datum.localeCompare(a.datum) || a.geraet.localeCompare(b.geraet)),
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
  vergissTage();
}

/** Dasselbe nur für einen Stammbaum. */
export async function loescheStammbaum(kennung: string, code: string) {
  const antwort = await rufe(`/stammbaum/${kennung}`, { method: "DELETE", headers: { "X-Code": code } });
  if (!antwort.ok) throw new NutzungFehler(antwort.status);
  sammle();
  schreibe(TAGE, Object.fromEntries(Object.entries(lies<Tage>(TAGE, {})).filter(([schluessel]) => !schluessel.endsWith(`/${kennung}`))));
}

export const liesNamen = () => lies<Record<string, string>>(NAMEN, {});
export const speichereNamen = (namen: Record<string, string>) => schreibe(NAMEN, namen);
