import type { Suchangaben, Verwandte, WikiPerson } from "@/model/wikitree";

/** Zugang zur Suche bei WikiTree (functions/api/wikitree). Es gibt ihn nur an der Adresse bei Cloudflare. */
export type Grund = "fehlt" | "zuoft" | "netz";
export class WikitreeFehler extends Error {
  constructor(readonly grund: Grund) {
    super(`WikiTree: ${grund}`);
  }
}

async function rufe<T>(weg: string, frage: object, abbruch: AbortSignal): Promise<T> {
  let antwort: Response;
  try {
    antwort = await fetch(`/api/wikitree/${weg}`, { method: "POST", body: JSON.stringify(frage), signal: AbortSignal.any([abbruch, AbortSignal.timeout(30_000)]) });
  } catch {
    abbruch.throwIfAborted();
    throw new WikitreeFehler("netz");
  }
  if (antwort.headers.get("X-WikiTree") !== "1") throw new WikitreeFehler("fehlt");
  if (!antwort.ok) throw new WikitreeFehler(antwort.status === 429 ? "zuoft" : "netz");
  return (await antwort.json()) as T;
}

export const sucheBeiWikitree = async (angaben: Suchangaben, abbruch: AbortSignal) =>
  (await rufe<{ treffer: WikiPerson[] }>("suche", angaben, abbruch)).treffer;

export const holeVerwandte = (id: number, abbruch: AbortSignal) => rufe<Verwandte>("verwandte", { id }, abbruch);
