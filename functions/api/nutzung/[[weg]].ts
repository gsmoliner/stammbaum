import { GOOGLE } from "../../../src/config";
import { ordneZu } from "../../../src/model/aufzeichnung";
import { gleich, KUERZESTER_CODE, lies, type Speicher, type Umgebung } from "../briefkasten/[[weg]]";

/**
 * Nutzungsprotokoll und Verbesserungsvorschläge, läuft bei Cloudflare Pages unter /api/nutzung (docs/datenmodell.md).
 * Mitbenutzt werden Speicher und Code des Briefkastens. Schreiben darf nur, wer gerade mit dieser App bei Google
 * angemeldet ist; lesen und Aufzeichnungen löschen nur, wer den Code hat. Abgelegt wird verschlüsselt, und nach 30 Tagen verfällt es von selbst.
 */

const FRIST = 30 * 24 * 60 * 60;
const GROESSTER_TAG = 400_000;
const GROESSTER_VORSCHLAG = 20_000;
const PRUEFUNG = "https://oauth2.googleapis.com/tokeninfo";
const NONCE = 12;
/**
 * Wann zuletzt alles gelöscht wurde, mit `:<Kennung>` nur für einen Stammbaum oder ein Gerät. Der Name liegt außerhalb
 * von „nutzung:“, damit er nicht als Tag gilt.
 */
const GELEERT = "nutzung-geleert";
/** Geräte, die bei mehreren Stammbäumen waren, von denen einer gelöscht ist. */
const MEHRERE = "nutzung-mehrere:";

const antworte = (status: number, inhalt?: unknown, kopf?: Record<string, string>) => antworteRoh(status, inhalt === undefined ? null : JSON.stringify(inhalt), kopf);

const antworteRoh = (status: number, inhalt: string | ArrayBuffer | null, kopf?: Record<string, string>) =>
  new Response(inhalt, {
    status,
    // Am ersten Kopf erkennt die App, dass es das Protokoll an dieser Adresse gibt.
    headers: { "X-Nutzung": "1", "Cache-Control": "no-store", "Content-Type": "application/json", "X-Content-Type-Options": "nosniff", ...kopf },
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
  const [, art, id, datum, baum] = /^(tag|vorschlag|geraet|stammbaum)\/([\w-]{22})(?:\/(\d{4}-\d\d-\d\d))?(?:\/([\w-]{22}))?$/.exec(weg) ?? [];
  const verwalter = () => gleich(request.headers.get("X-Code") ?? "", code);

  if (!weg && request.method === "GET") {
    return (await verwalter()) ? antworte(200, await uebersicht(kasten, code)) : antworte(401);
  }
  if (!weg && request.method === "DELETE") {
    if (!(await verwalter())) return antworte(401);
    await leere(kasten, code);
    return antworte(204);
  }
  if (!id || (art === "tag") !== !!datum || (baum && art !== "tag" && art !== "vorschlag")) return antworte(404);
  const mitBaum = (name: string) => (baum ? `${name}:${baum}` : name);
  switch (`${request.method} ${art}`) {
    case "PUT tag":
    case "PUT vorschlag": {
      if (!(await angemeldet(request))) return antworte(401);
      const inhalt = await lies(request, art === "tag" ? GROESSTER_TAG : GROESSTER_VORSCHLAG);
      if (!inhalt) return antworte(413);
      const ohneBaum = art === "tag" ? `nutzung:${id}:${datum}` : `vorschlag:${id}`;
      const name = mitBaum(ohneBaum);
      const geleert = art === "tag" ? await geleertUm(kasten, code, baum ?? id) : 0;
      if (geleert && istGepackt(inhalt)) {
        // Auspacken und Kürzen wäre hier zu viel Arbeit. Das Gerät sagt, wann der Tag beginnt, und kürzt selbst.
        if (!(Number(request.headers.get("X-Ab")) > geleert)) return antworte(409, undefined, { "X-Geleert": String(geleert) });
      }
      const bleibt = art === "tag" && !istGepackt(inhalt) ? ohneGeloeschtes(inhalt, geleert) : inhalt;
      if (bleibt) await kasten.put(name, await verschluessle(bleibt, code, name), { expirationTtl: FRIST });
      // Was am selben Tag schon ohne Stammbaum kam, steckt in dieser Sendung mit drin und zählte sonst doppelt.
      if (art === "tag" && baum && (await kasten.get(ohneBaum, "arrayBuffer"))) await kasten.delete(ohneBaum);
      return antworte(204);
    }
    case "GET tag": {
      if (!(await verwalter())) return antworte(401);
      const name = mitBaum(`nutzung:${id}:${datum}`);
      const geheim = await kasten.get(name, "arrayBuffer");
      // Mit einem früheren Code Abgelegtes ist nicht mehr lesbar.
      const inhalt = geheim && (await oeffne(geheim, code, name).catch(() => undefined));
      return inhalt ? antworteRoh(200, inhalt, { "Content-Type": "application/octet-stream" }) : antworte(404);
    }
    case "DELETE geraet": {
      if (!(await angemeldet(request))) return antworte(401);
      await Promise.all((await namen(kasten, `nutzung:${id}:`)).map((name) => kasten.delete(name)));
      return antworte(204);
    }
    case "DELETE vorschlag":
      if (!(await verwalter())) return antworte(401);
      await kasten.delete(mitBaum(`vorschlag:${id}`));
      return antworte(204);
    case "DELETE stammbaum":
      if (!(await verwalter())) return antworte(401);
      await leereStammbaum(kasten, code, id);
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
  await merkeGeleert(kasten, code, GELEERT);
  const liste = await Promise.all([namen(kasten, "nutzung:"), namen(kasten, "vorschlag:")]);
  await Promise.all(liste.flat().map((name) => kasten.delete(name)));
}

const merkeGeleert = async (kasten: Speicher, code: string, name: string) =>
  kasten.put(name, await verschluessle(bytes(String(Date.now())).buffer as ArrayBuffer, code, name), { expirationTtl: FRIST });

/** Alle Tage mit ihrem Stammbaum, auch dem erschlossenen. */
async function zugeordnet(kasten: Speicher) {
  const [tage, mehrere] = await Promise.all([namen(kasten, "nutzung:"), namen(kasten, MEHRERE)]);
  const eintraege = tage.map((name) => {
    const [, geraet, datum, stammbaum] = name.split(":") as [string, string, string, string?];
    return { name, geraet, datum, ...(stammbaum && { stammbaum }) };
  });
  return ordneZu(eintraege, mehrere.map((name) => name.slice(MEHRERE.length)));
}

/** Löscht Protokoll und Vorschläge eines Stammbaums, samt dem, was ihm nur über das Gerät zugeordnet ist. */
async function leereStammbaum(kasten: Speicher, code: string, stammbaum: string) {
  await merkeGeleert(kasten, code, `${GELEERT}:${stammbaum}`);
  const tage = await zugeordnet(kasten);
  const [seine, andere] = [tage.filter((t) => t.stammbaum === stammbaum), tage.filter((t) => t.stammbaum !== stammbaum)];
  for (const geraet of new Set(seine.map((t) => t.geraet))) {
    // Bleibt vom Gerät etwas übrig, darf dessen Altes danach nicht dem zweiten Stammbaum zufallen.
    if (andere.some((t) => t.geraet === geraet)) await kasten.put(MEHRERE + geraet, new ArrayBuffer(1), { expirationTtl: FRIST });
    // Sonst könnte eine ältere Fassung der App das Gelöschte ohne Stammbaum noch einmal schicken.
    else await merkeGeleert(kasten, code, `${GELEERT}:${geraet}`);
  }
  const vorschlaege = (await namen(kasten, "vorschlag:")).filter((name) => name.endsWith(`:${stammbaum}`));
  await Promise.all([...seine.map((t) => t.name), ...vorschlaege].map((name) => kasten.delete(name)));
}

/** Der spätere Zeitpunkt: alles gelöscht oder nur, was zu dieser Kennung gehört. */
async function geleertUm(kasten: Speicher, code: string, kennung: string): Promise<number> {
  const zeiten = [GELEERT, `${GELEERT}:${kennung}`].map(async (name) => {
    const geheim = await kasten.get(name, "arrayBuffer");
    // Mit einem früheren Code Abgelegtes ist nicht mehr lesbar.
    return geheim ? entschluessle(geheim, code, name).then(Number, () => 0) : 0;
  });
  return Math.max(...(await Promise.all(zeiten)));
}

/** Geräte schicken immer den ganzen Tag; ohne das Kürzen käme Gelöschtes damit zurück. Nichts, wenn nichts übrig bleibt. */
function ohneGeloeschtes(inhalt: ArrayBuffer, geleert: number): ArrayBuffer | undefined {
  if (!geleert) return inhalt;
  const tag = JSON.parse(new TextDecoder().decode(inhalt)) as { ereignisse?: { z: number }[] };
  const ereignisse = tag.ereignisse?.filter((e) => e.z > geleert);
  return ereignisse?.length ? (bytes(JSON.stringify({ ...tag, ereignisse })).buffer as ArrayBuffer) : undefined;
}

/** Mit gzip verkleinert, erkennbar an den ersten beiden Bytes. */
function istGepackt(inhalt: ArrayBuffer): boolean {
  const [a, b] = new Uint8Array(inhalt);
  return a === 0x1f && b === 0x8b;
}

/** Vorschläge samt Text, von den Tagen nur, welche es gibt: Alle auf einmal zu öffnen, schaffte der kostenlose Dienst nicht. */
async function uebersicht(kasten: Speicher, code: string) {
  const oeffneText = async (name: string): Promise<unknown> => {
    const geheim = await kasten.get(name, "arrayBuffer");
    if (!geheim) return undefined;
    try {
      return JSON.parse(await entschluessle(geheim, code, name));
    } catch {
      // Mit einem früheren Code abgelegt.
      return undefined;
    }
  };
  const [tage, vorschlaege] = await Promise.all([zugeordnet(kasten), namen(kasten, "vorschlag:")]);
  const mitInhalt = async <T extends { name: string }>(liste: T[]) =>
    (await Promise.all(liste.map(async ({ name, ...angaben }) => ({ ...angaben, inhalt: await oeffneText(name) })))).filter((e) => e.inhalt !== undefined);
  return {
    tage: tage.map(({ name, ...angaben }) => ({ ...angaben, weg: name.split(":").slice(1).join("/") })),
    vorschlaege: await mitInhalt(
      vorschlaege.map((name) => {
        const [, id, stammbaum] = name.split(":");
        return { name, id, ...(stammbaum && { stammbaum }) };
      }),
    ),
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
