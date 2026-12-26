import type { Auftrag, Leseauftrag } from "@/model/lesung";

/** Zugang zu den Leseaufträgen (functions/api/lesen). Es gibt sie nur an der Adresse bei Cloudflare. */
const ADRESSE = "/api/lesen";

export type Lesegrund =
  /** An dieser Adresse gibt es den Dienst nicht, oder er ist noch nicht eingerichtet. */
  | "fehlt"
  | "code"
  | "gross"
  | "voll"
  | "netz";

export class LesenFehler extends Error {
  override name = "LesenFehler";
  constructor(readonly grund: Lesegrund) {
    super(`Lesen: ${grund}`);
  }
}

const GRUENDE: Record<number, Lesegrund> = { 401: "code", 403: "code", 413: "gross", 429: "voll", 503: "fehlt" };

async function rufe(weg: string, code: string, init: RequestInit = {}): Promise<Response> {
  let antwort: Response;
  try {
    antwort = await fetch(`${ADRESSE}${weg}`, { ...init, headers: { "X-Code": code }, cache: "no-store", signal: AbortSignal.timeout(180_000) });
  } catch {
    throw new LesenFehler("netz");
  }
  if (antwort.headers.get("X-Lesen") !== "1") throw new LesenFehler("fehlt");
  if (!antwort.ok) throw new LesenFehler(GRUENDE[antwort.status] ?? "netz");
  return antwort;
}

/** Die Liste bei Cloudflare hinkt bis zu einer Minute nach; so lange gilt, was hier gerade geschehen ist. */
const NACHLAUF = 2 * 60_000;
const gerade = new Map<string, { bis: number; auftrag?: Leseauftrag }>();
const merke = (id: string, auftrag?: Leseauftrag) => void gerade.set(id, { bis: Date.now() + NACHLAUF, auftrag });

export async function ladeLesungen(code: string): Promise<Leseauftrag[]> {
  const liste = (await (await rufe("", code)).json()) as Leseauftrag[];
  for (const [id, { bis, auftrag }] of gerade) {
    const stelle = liste.findIndex((a) => a.id === id);
    if (bis < Date.now()) gerade.delete(id);
    else if (!auftrag && stelle >= 0) liste.splice(stelle, 1);
    else if (auftrag && stelle < 0) liste.push(auftrag);
  }
  return liste;
}

export async function gibLeseauftrag(id: string, auftrag: Auftrag, bild: Blob, code: string): Promise<Leseauftrag> {
  // Zuerst das Bild: Einen Auftrag ohne Bild könnte niemand lesen.
  await rufe(`/bild/${id}`, code, { method: "PUT", body: await bild.arrayBuffer() });
  await rufe(`/auftrag/${id}`, code, { method: "PUT", body: new TextEncoder().encode(JSON.stringify(auftrag)) });
  const neu = { id, auftrag };
  merke(id, neu);
  return neu;
}

export const holeLesebild = async (id: string, code: string): Promise<Blob> => (await rufe(`/bild/${id}`, code)).blob();

export async function entferneLeseauftrag(id: string, code: string): Promise<void> {
  await rufe(`/auftrag/${id}`, code, { method: "DELETE" });
  merke(id);
}
