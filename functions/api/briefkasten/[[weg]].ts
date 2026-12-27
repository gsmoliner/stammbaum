/**
 * Briefkasten für Ergänzungen von Verwandten, läuft bei Cloudflare Pages unter /api/briefkasten (docs/datenmodell.md).
 * Hier liegt nur Verschlüsseltes, und alles verfällt von selbst. Schreiben kann nur, wer eine offene Bitte kennt oder den
 * Schlitz aus einem Familien-Link; beides anlegen, Post holen und löschen nur, wer den Code des Eigentümers hat.
 */

/** Teil von Cloudflare KV, den der Briefkasten braucht. */
export interface Speicher {
  get(schluessel: string, art: "arrayBuffer"): Promise<ArrayBuffer | null>;
  getWithMetadata(schluessel: string, art: "stream"): Promise<{ value: ReadableStream | null; metadata: unknown }>;
  put(schluessel: string, wert: ArrayBuffer, angaben: { expirationTtl: number; metadata?: unknown }): Promise<void>;
  delete(schluessel: string): Promise<void>;
  list(angaben: { prefix: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

export interface Umgebung {
  BRIEFKASTEN?: Speicher;
  BRIEFKASTEN_CODE?: string;
}

const FRIST = 30 * 24 * 60 * 60;
const GROESSTE_BITTE = 50_000;
const GROESSTE_ANTWORT = 8_000_000;
/** Wer den Link hat, darf sich verbessern, aber nicht den Speicher eines Tages verbrauchen. */
const HOECHSTENS = 20;
/** Vorschlag aus dem Familien-Link, mit höchstens drei verkleinerten Fotos. */
export const GROESSTER_BRIEF = 3_000_000;
/** Je Link und Tag. Auch wenn 30 Tage niemand abholt, bleibt der Gratis-Speicher (1 GB) so frei. */
export const MENGE_AM_TAG = 25_000_000;
/** Je Link und Tag, damit niemand mit dem Passwort das Tageslimit des Speichers aufbraucht. */
export const BRIEFE_AM_TAG = 50;
/** Mitbau-Link für eine vertraute Person, die ganze Zweige samt Fotos einträgt. Den Schlitz dafür öffnet nur, wer den Code hat. */
export const VERTRAUT = { brief: 8_000_000, menge: 60_000_000, briefe: 200 };
const TAG = 24 * 60 * 60;
/** Die App des Eigentümers erneuert den Schlitz monatlich; hier ist nur die Grenze, falls sie nie mehr aufgeht. */
const SCHLITZ = 365 * TAG;
export const KUERZESTER_CODE = 20;

const antworte = (status: number, inhalt: ArrayBuffer | null = null) =>
  new Response(inhalt, {
    status,
    headers: {
      // Daran erkennt die App, dass wirklich der Briefkasten antwortet und nicht ein Server ohne ihn.
      "X-Briefkasten": "1",
      "Cache-Control": "no-store",
      "Content-Type": "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    },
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
  const kasten = env.BRIEFKASTEN;
  const code = env.BRIEFKASTEN_CODE;
  const fehlt = [
    typeof kasten?.get !== "function" && "speicher",
    !code ? "code" : code.length < KUERZESTER_CODE && "code-zu-kurz",
  ].filter(Boolean);
  if (!kasten || !code || fehlt.length) {
    const antwort = antworte(503);
    // Nur welcher Punkt offen ist, nie ein Wert. Solange etwas fehlt, ist der Briefkasten ohnehin gesperrt.
    antwort.headers.set("X-Briefkasten-Fehlt", fehlt.join(","));
    return antwort;
  }

  const weg = new URL(request.url).pathname.replace(/^\/api\/briefkasten\/?/, "");
  const eigentuemer = () => gleich(request.headers.get("X-Code") ?? "", code);
  if (!weg) return antworte((await eigentuemer()) ? 204 : 401);

  const schlitz = /^familie\/([\w-]{22})(?:\/([\w-]{22}))?$/.exec(weg);
  if (schlitz) return familie(request, kasten, eigentuemer, schlitz[1]!, schlitz[2]);

  const [, art, id] = /^(bitte|antwort)\/([\w-]{22})$/.exec(weg) ?? [];
  if (!id) return antworte(404);
  const [bitte, antwort] = [`bitte:${id}`, `antwort:${id}`];

  switch (`${request.method} ${art}`) {
    case "GET bitte": {
      const inhalt = await kasten.get(bitte, "arrayBuffer");
      return inhalt ? antworte(200, inhalt) : antworte(404);
    }
    case "PUT bitte": {
      if (!(await eigentuemer())) return antworte(401);
      const inhalt = await lies(request, GROESSTE_BITTE);
      if (!inhalt) return antworte(413);
      await kasten.put(bitte, inhalt, { expirationTtl: FRIST });
      return antworte(204);
    }
    case "DELETE bitte":
      if (!(await eigentuemer())) return antworte(401);
      await Promise.all([kasten.delete(bitte), kasten.delete(antwort)]);
      return antworte(204);
    case "PUT antwort": {
      if (!(await kasten.get(bitte, "arrayBuffer"))) return antworte(404);
      const bisher = await kasten.getWithMetadata(antwort, "stream");
      await bisher.value?.cancel();
      const mal = ((bisher.metadata as { mal?: number } | null)?.mal ?? 0) + 1;
      if (mal > HOECHSTENS) return antworte(429);
      const inhalt = await lies(request, GROESSTE_ANTWORT);
      if (!inhalt) return antworte(413);
      await kasten.put(antwort, inhalt, { expirationTtl: FRIST, metadata: { mal } });
      return antworte(204);
    }
    case "GET antwort": {
      if (!(await eigentuemer())) return antworte(401);
      const inhalt = await kasten.get(antwort, "arrayBuffer");
      return inhalt ? antworte(200, inhalt) : antworte(404);
    }
    default:
      return antworte(405);
  }
}

/** Schlitz eines Familien-Links: Viele werfen ein, jeder Brief liegt für sich. */
async function familie(request: Request, kasten: Speicher, eigentuemer: () => Promise<boolean>, id: string, brief?: string): Promise<Response> {
  const schlitz = `familie:${id}`;
  if (request.method === "PUT" && brief) {
    const da = await kasten.getWithMetadata(schlitz, "stream");
    if (!da.value) return antworte(404);
    await da.value.cancel();
    const grenze = (da.metadata as { vertraut?: boolean } | null)?.vertraut ? VERTRAUT : { brief: GROESSTER_BRIEF, menge: MENGE_AM_TAG, briefe: BRIEFE_AM_TAG };
    // Eigener Zähler: Abgeholte Briefe sind weg und zählten sonst nicht mehr.
    const zahl = `zahl:${id}:${new Date().toISOString().slice(0, 10)}`;
    const bisher = await kasten.getWithMetadata(zahl, "stream");
    await bisher.value?.cancel();
    const gezaehlt = bisher.metadata as { mal?: number; menge?: number } | null;
    const mal = (gezaehlt?.mal ?? 0) + 1;
    if (mal > grenze.briefe) return antworte(429);
    const inhalt = await lies(request, grenze.brief);
    if (!inhalt) return antworte(413);
    const menge = (gezaehlt?.menge ?? 0) + inhalt.byteLength;
    if (menge > grenze.menge) return antworte(429);
    await kasten.put(`brief:${id}:${brief}`, inhalt, { expirationTtl: FRIST });
    try {
      await kasten.put(zahl, new ArrayBuffer(1), { expirationTtl: 2 * TAG, metadata: { mal, menge } });
    } catch {
      // Zwei zugleich: Der Brief liegt schon da, nur gezählt ist er nicht.
    }
    return antworte(204);
  }
  if (!(await eigentuemer())) return antworte(401);
  switch (`${request.method} ${brief ? "brief" : "schlitz"}`) {
    case "PUT schlitz":
      await kasten.put(schlitz, new ArrayBuffer(1), { expirationTtl: SCHLITZ, ...(new URL(request.url).searchParams.has("vertraut") && { metadata: { vertraut: true } }) });
      return antworte(204);
    case "DELETE schlitz":
      await kasten.delete(schlitz);
      return antworte(204);
    case "GET schlitz": {
      const prefix = `brief:${id}:`;
      // Eine Seite fasst 1.000; was darüber liegt, kommt beim nächsten Abholen.
      const { keys } = await kasten.list({ prefix });
      return antworte(200, new TextEncoder().encode(JSON.stringify(keys.map((k) => k.name.slice(prefix.length)))).buffer as ArrayBuffer);
    }
    case "GET brief": {
      const inhalt = await kasten.get(`brief:${id}:${brief}`, "arrayBuffer");
      return inhalt ? antworte(200, inhalt) : antworte(404);
    }
    case "DELETE brief":
      await kasten.delete(`brief:${id}:${brief}`);
      return antworte(204);
    default:
      return antworte(405);
  }
}

/** Nichts bei leerem oder zu großem Inhalt. Die angekündigte Länge zuerst, um Großes gar nicht erst einzulesen. */
export async function lies(request: Request, groesste: number): Promise<ArrayBuffer | undefined> {
  const laenge = Number(request.headers.get("Content-Length"));
  if (!laenge || laenge > groesste) return undefined;
  const inhalt = await request.arrayBuffer();
  return inhalt.byteLength && inhalt.byteLength <= groesste ? inhalt : undefined;
}

/** Vergleicht die Prüfsummen, damit die Dauer nichts über den Code verrät. */
export async function gleich(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all(
    [a, b].map(async (t) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))),
  );
  return x!.reduce((summe, wert, i) => summe | (wert ^ y![i]!), 0) === 0;
}
