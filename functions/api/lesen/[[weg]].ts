import type { Auftrag, Leseauftrag } from "../../../src/model/lesung";
import { liesLesung, UngueltigeLesung } from "../../../src/model/lesung";
import { gleich, KUERZESTER_CODE, lies, type Speicher, type Umgebung as Grundumgebung } from "../briefkasten/[[weg]]";
import { namen, oeffne, verschluessle } from "../nutzung/[[weg]]";

/**
 * Leseaufträge für Einträge aus Kirchenbüchern, läuft bei Cloudflare Pages unter /api/lesen (docs/datenmodell.md).
 * Zwei Zugänge: Der Eigentümer (Code des Briefkastens) legt Aufträge an, holt Antworten und löscht. Der Vorleser
 * (`LESE_CODE`) sieht nur offene Aufträge und legt Antworten ab; an Briefkasten und Bedienprotokoll kommt er nicht.
 * Abgelegt wird verschlüsselt, und nach 30 Tagen verfällt es von selbst.
 */
export interface Umgebung extends Grundumgebung {
  LESE_CODE?: string;
}

const TAG = 24 * 60 * 60;
const FRIST = 30 * TAG;
const GROESSTES_BILD = 6_000_000;
const GROESSTER_TEXT = 60_000;
/** Mehr liest der Vorleser an einem Tag nicht, damit sein Kontingent nicht leer wird. */
export const LESUNGEN_AM_TAG = 5;
export const HOECHSTENS_AUFTRAEGE = 20;
const ZWECK = "stammbaum lesen";

const antworte = (status: number, inhalt?: unknown) => sende(status, inhalt === undefined ? null : JSON.stringify(inhalt), "application/json; charset=utf-8");

const sende = (status: number, inhalt: string | ArrayBuffer | null, art: string) =>
  new Response(inhalt, {
    status,
    // Am ersten Kopf erkennt die App, dass es den Dienst an dieser Adresse gibt.
    headers: { "X-Lesen": "1", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Type": art },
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
  const { BRIEFKASTEN: kasten, BRIEFKASTEN_CODE: code, LESE_CODE: lesecode } = env;
  const fehlt = [
    typeof kasten?.list !== "function" && "speicher",
    (!code || code.length < KUERZESTER_CODE) && "code",
    !lesecode ? "lese-code" : lesecode.length < KUERZESTER_CODE && "lese-code-zu-kurz",
    // Sonst öffnete der Zugang des Vorlesers auch den Briefkasten.
    !!lesecode && lesecode === code && "lese-code-gleich",
  ].filter(Boolean);
  if (!kasten || !code || !lesecode || fehlt.length) {
    const antwort = antworte(503);
    // Nur welcher Punkt offen ist, nie ein Wert.
    antwort.headers.set("X-Lesen-Fehlt", fehlt.join(","));
    return antwort;
  }

  const lager = new Lager(kasten, code);
  const weg = new URL(request.url).pathname.replace(/^\/api\/lesen\/?/, "");
  const eigentuemer = await gleich(request.headers.get("X-Code") ?? "", code);
  const vorleser = await gleich(/^Bearer (.+)$/.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "", lesecode);
  if (!eigentuemer && !vorleser) return antworte(401);

  if (!weg && request.method === "GET") return eigentuemer ? antworte(200, await lager.alle()) : antworte(403);
  if (weg === "offen" && request.method === "GET") {
    if (!vorleser) return antworte(403);
    const uebrig = LESUNGEN_AM_TAG - (await lager.heute());
    const offene = uebrig > 0 ? (await lager.alle()).filter((a) => !a.lesung).slice(0, uebrig) : [];
    return offene.length ? antworte(200, offene) : antworte(204);
  }

  const [, art, id] = /^(bild|auftrag|antwort)\/([\w-]{22})$/.exec(weg) ?? [];
  if (!art || !id) return antworte(404);
  switch (`${request.method} ${art}`) {
    case "GET bild": {
      const bild = await lager.hole(`lesen-bild:${id}`);
      return bild ? sende(200, bild, "image/jpeg") : antworte(404);
    }
    case "PUT bild":
    case "PUT auftrag": {
      if (!eigentuemer) return antworte(403);
      const inhalt = await lies(request, art === "bild" ? GROESSTES_BILD : GROESSTER_TEXT);
      if (!inhalt) return antworte(413);
      if ((await namen(kasten, "lesen-auftrag:")).length >= HOECHSTENS_AUFTRAEGE) return antworte(429);
      await lager.lege(`lesen-${art}:${id}`, inhalt);
      return antworte(204);
    }
    case "DELETE auftrag":
      if (!eigentuemer) return antworte(403);
      await Promise.all(["auftrag", "bild", "antwort"].map((teil) => kasten.delete(`lesen-${teil}:${id}`)));
      return antworte(204);
    case "PUT antwort": {
      if (!vorleser) return antworte(403);
      if (!(await kasten.get(`lesen-auftrag:${id}`, "arrayBuffer"))) return antworte(404);
      if (await kasten.get(`lesen-antwort:${id}`, "arrayBuffer")) return antworte(409);
      const mal = (await lager.heute()) + 1;
      if (mal > LESUNGEN_AM_TAG) return antworte(429);
      const inhalt = await lies(request, GROESSTER_TEXT);
      if (!inhalt) return antworte(413);
      let lesung;
      try {
        lesung = liesLesung(JSON.parse(new TextDecoder().decode(inhalt)));
      } catch (e) {
        return antworte(400, { fehler: e instanceof UngueltigeLesung ? e.message : "Kein gültiges JSON" });
      }
      await lager.lege(`lesen-antwort:${id}`, new TextEncoder().encode(JSON.stringify(lesung)).buffer as ArrayBuffer);
      await kasten.put(tageszahl(), new ArrayBuffer(1), { expirationTtl: 2 * TAG, metadata: { mal } });
      return antworte(204);
    }
    default:
      return antworte(405);
  }
}

/** Der Tag wechselt um Mitternacht in Wien, nicht in London. */
const tageszahl = () => `lesen-zahl:${new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" })}`;

class Lager {
  constructor(private readonly kasten: Speicher, private readonly code: string) {}

  async lege(name: string, inhalt: ArrayBuffer): Promise<void> {
    await this.kasten.put(name, await verschluessle(inhalt, this.code, name, ZWECK), { expirationTtl: FRIST });
  }

  async hole(name: string): Promise<ArrayBuffer | undefined> {
    const geheim = await this.kasten.get(name, "arrayBuffer");
    if (!geheim) return undefined;
    try {
      return await oeffne(geheim, this.code, name, ZWECK);
    } catch {
      // Mit einem früheren Code abgelegt.
      return undefined;
    }
  }

  private async text<T>(name: string): Promise<T | undefined> {
    const inhalt = await this.hole(name);
    return inhalt && (JSON.parse(new TextDecoder().decode(inhalt)) as T);
  }

  /** Alle Aufträge samt Antwort, die ältesten zuerst. */
  async alle(): Promise<Leseauftrag[]> {
    const ids = (await namen(this.kasten, "lesen-auftrag:")).map((name) => name.split(":")[1]!);
    const liste = await Promise.all(ids.map(async (id): Promise<Leseauftrag[]> => {
      const [auftrag, lesung] = await Promise.all([this.text<Auftrag>(`lesen-auftrag:${id}`), this.text<Leseauftrag["lesung"]>(`lesen-antwort:${id}`)]);
      return auftrag ? [{ id, auftrag, ...(lesung && { lesung }) }] : [];
    }));
    return liste.flat().sort((a, b) => a.auftrag.zeit.localeCompare(b.auftrag.zeit));
  }

  /** Wie viele heute schon gelesen sind. */
  async heute(): Promise<number> {
    const zahl = await this.kasten.getWithMetadata(tageszahl(), "stream");
    await zahl.value?.cancel();
    return (zahl.metadata as { mal?: number } | null)?.mal ?? 0;
  }
}
