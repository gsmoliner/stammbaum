import { GOOGLE } from "../../../src/config";
import { gleich, KUERZESTER_CODE, lies, type Speicher, type Umgebung } from "../briefkasten/[[weg]]";

/**
 * Nutzungsprotokoll und Verbesserungsvorschläge, läuft bei Cloudflare Pages unter /api/nutzung (docs/datenmodell.md).
 * Mitbenutzt werden Speicher und Code des Briefkastens. Schreiben darf nur, wer gerade mit dieser App bei Google
 * angemeldet ist; lesen und alles löschen nur, wer den Code hat. Abgelegt wird verschlüsselt, und nach 30 Tagen verfällt es von selbst.
 */

const FRIST = 30 * 24 * 60 * 60;
const GROESSTER_TAG = 400_000;
const GROESSTER_VORSCHLAG = 20_000;
const PRUEFUNG = "https://oauth2.googleapis.com/tokeninfo";
const NONCE = 12;
/** Wann zuletzt alles gelöscht wurde. Der Name liegt außerhalb von „nutzung:“, damit er nicht als Tag gilt. */
const GELEERT = "nutzung-geleert";

const antworte = (status: number, inhalt?: unknown) =>
  new Response(inhalt === undefined ? null : JSON.stringify(inhalt), {
    status,
    // Am ersten Kopf erkennt die App, dass es das Protokoll an dieser Adresse gibt.
    headers: { "X-Nutzung": "1", "Cache-Control": "no-store", "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" },
  });

interface Aufruf {
  request: Request;
  env: Umgebung;
}

export async function onRequest(aufruf: Aufruf): Promise<Response> {
  try {
    return await bearbeite(aufruf);
  } catch {
    // Zum Beispiel, wenn das Tageslimit des Speichers erreicht ist.
    return antworte(500);
  }
}

async function bearbeite({ request, env }: Aufruf): Promise<Response> {
  const { BRIEFKASTEN: kasten, BRIEFKASTEN_CODE: code } = env;
  if (typeof kasten?.list !== "function" || !code || code.length < KUERZESTER_CODE) return antworte(503);
  const weg = new URL(request.url).pathname.replace(/^\/api\/nutzung\/?/, "");
  const [, art, id, datum] = /^(tag|vorschlag|geraet)\/([\w-]{22})(?:\/(\d{4}-\d\d-\d\d))?$/.exec(weg) ?? [];
  const verwalter = () => gleich(request.headers.get("X-Code") ?? "", code);

  if (!weg && request.method === "GET") {
    return (await verwalter()) ? antworte(200, await alles(kasten, code)) : antworte(401);
  }
  if (!weg && request.method === "DELETE") {
    if (!(await verwalter())) return antworte(401);
    await leere(kasten, code);
    return antworte(204);
  }
  if (!id || (art === "tag") !== !!datum) return antworte(404);
  switch (`${request.method} ${art}`) {
    case "PUT tag":
    case "PUT vorschlag": {
      if (!(await angemeldet(request))) return antworte(401);
      const inhalt = await lies(request, art === "tag" ? GROESSTER_TAG : GROESSTER_VORSCHLAG);
      if (!inhalt) return antworte(413);
      const name = art === "tag" ? `nutzung:${id}:${datum}` : `vorschlag:${id}`;
      const bleibt = art === "tag" ? ohneGeloeschtes(inhalt, await geleertUm(kasten, code)) : inhalt;
      if (bleibt) await kasten.put(name, await verschluessle(bleibt, code, name), { expirationTtl: FRIST });
      return antworte(204);
    }
    case "DELETE geraet": {
      if (!(await angemeldet(request))) return antworte(401);
      await Promise.all((await namen(kasten, `nutzung:${id}:`)).map((name) => kasten.delete(name)));
      return antworte(204);
    }
    case "DELETE vorschlag":
      if (!(await verwalter())) return antworte(401);
      await kasten.delete(`vorschlag:${id}`);
      return antworte(204);
    default:
      return antworte(405);
  }
}

export async function namen(kasten: Speicher, prefix: string): Promise<string[]> {
  const gefunden: string[] = [];
  let cursor: string | undefined;
  do {
    const teil = await kasten.list({ prefix, ...(cursor && { cursor }) });
    gefunden.push(...teil.keys.map((k) => k.name));
    cursor = teil.list_complete ? undefined : teil.cursor;
  } while (cursor);
  return gefunden;
}

/** Löscht Protokoll und Vorschläge aller Geräte. Was sonst im Briefkasten liegt, hat andere Namen und bleibt. */
async function leere(kasten: Speicher, code: string) {
  // Zuerst der Zeitpunkt: Was ein Gerät währenddessen schickt, wird dann schon gekürzt.
  await kasten.put(GELEERT, await verschluessle(bytes(String(Date.now())).buffer as ArrayBuffer, code, GELEERT), { expirationTtl: FRIST });
  const liste = await Promise.all([namen(kasten, "nutzung:"), namen(kasten, "vorschlag:")]);
  await Promise.all(liste.flat().map((name) => kasten.delete(name)));
}

async function geleertUm(kasten: Speicher, code: string): Promise<number> {
  const geheim = await kasten.get(GELEERT, "arrayBuffer");
  if (!geheim) return 0;
  try {
    return Number(await entschluessle(geheim, code, GELEERT));
  } catch {
    // Mit einem früheren Code abgelegt.
    return 0;
  }
}

/** Geräte schicken immer den ganzen Tag; ohne das Kürzen käme Gelöschtes damit zurück. Nichts, wenn nichts übrig bleibt. */
function ohneGeloeschtes(inhalt: ArrayBuffer, geleert: number): ArrayBuffer | undefined {
  if (!geleert) return inhalt;
  const tag = JSON.parse(new TextDecoder().decode(inhalt)) as { ereignisse?: { z: number }[] };
  const ereignisse = tag.ereignisse?.filter((e) => e.z > geleert);
  return ereignisse?.length ? (bytes(JSON.stringify({ ...tag, ereignisse })).buffer as ArrayBuffer) : undefined;
}

async function alles(kasten: Speicher, code: string) {
  const oeffne = async (name: string): Promise<unknown> => {
    const geheim = await kasten.get(name, "arrayBuffer");
    if (!geheim) return undefined;
    try {
      return JSON.parse(await entschluessle(geheim, code, name));
    } catch {
      // Mit einem früheren Code abgelegt.
      return undefined;
    }
  };
  const [tage, vorschlaege] = await Promise.all([namen(kasten, "nutzung:"), namen(kasten, "vorschlag:")]);
  const mitInhalt = async <T>(liste: string[], angaben: (teile: string[]) => T) =>
    (await Promise.all(liste.map(async (name) => ({ ...angaben(name.split(":")), inhalt: await oeffne(name) })))).filter((e) => e.inhalt !== undefined);
  return {
    tage: await mitInhalt(tage, ([, geraet, datum]) => ({ geraet, datum })),
    vorschlaege: await mitInhalt(vorschlaege, ([, id]) => ({ id })),
  };
}

/** Fragt Google, ob der Zugang gilt und für diese App ausgestellt ist. Er wird weder gespeichert noch mitgeschrieben. */
async function angemeldet(request: Request): Promise<boolean> {
  const token = /^Bearer (.+)$/.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token) return false;
  const antwort = await fetch(PRUEFUNG, { method: "POST", body: new URLSearchParams({ access_token: token }), signal: AbortSignal.timeout(10_000) });
  return antwort.ok && ((await antwort.json()) as { aud?: string }).aud === GOOGLE.clientId;
}

const bytes = (text: string) => new TextEncoder().encode(text);

async function schluessel(code: string, zweck: string): Promise<CryptoKey> {
  const roh = await crypto.subtle.importKey("raw", bytes(code), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: bytes(zweck) },
    roh, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

const ZWECK = "stammbaum nutzung";

/** `zweck` trennt die Schlüssel der Dienste, die sich den Code teilen. */
export async function verschluessle(inhalt: ArrayBuffer, code: string, name: string, zweck = ZWECK): Promise<ArrayBuffer> {
  const iv = crypto.getRandomValues(new Uint8Array(NONCE));
  const geheim = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bytes(name) }, await schluessel(code, zweck), inhalt);
  const alles = new Uint8Array(NONCE + geheim.byteLength);
  alles.set(iv);
  alles.set(new Uint8Array(geheim), NONCE);
  return alles.buffer;
}

export async function oeffne(daten: ArrayBuffer, code: string, name: string, zweck = ZWECK): Promise<ArrayBuffer> {
  const angaben = { name: "AES-GCM", iv: daten.slice(0, NONCE), additionalData: bytes(name) };
  return crypto.subtle.decrypt(angaben, await schluessel(code, zweck), daten.slice(NONCE));
}

const entschluessle = async (daten: ArrayBuffer, code: string, name: string) => new TextDecoder().decode(await oeffne(daten, code, name));
