/**
 * Briefkasten für Ergänzungen von Verwandten, läuft bei Cloudflare Pages unter /api/briefkasten (docs/datenmodell.md).
 * Hier liegt nur Verschlüsseltes, und alles verfällt von selbst. Schreiben kann nur, wer eine offene Bitte kennt;
 * Bitten anlegen, Antworten holen und löschen nur, wer den Code des Eigentümers hat.
 */

/** Teil von Cloudflare KV, den der Briefkasten braucht. */
export interface Speicher {
  get(schluessel: string, art: "arrayBuffer"): Promise<ArrayBuffer | null>;
  getWithMetadata(schluessel: string, art: "stream"): Promise<{ value: ReadableStream | null; metadata: unknown }>;
  put(schluessel: string, wert: ArrayBuffer, angaben: { expirationTtl: number; metadata?: unknown }): Promise<void>;
  delete(schluessel: string): Promise<void>;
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
