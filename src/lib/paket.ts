import { verbinde } from "@/lib/tresor";
import type { Neuigkeit } from "@/model/beitrag";
import type { Stammbaum } from "@/model/typen";

/** Wohin Vorschläge von Gästen gehen: Kennung im Briefkasten und öffentlicher Schlüssel, mit dem nur der Eigentümer sie öffnet. */
export interface Schlitz {
  kennung: string;
  schluessel: string;
}

/** Nur im Mitbau-Link. */
export interface Mitbauangaben {
  /** Für wen der Link ist; so heißt die Person auch beim Eigentümer. */
  name: string;
  /** Vorgeschlagene, die es im Stammbaum schon gab, damit Weiteres an der richtigen Person hängt. */
  gleich: Record<string, string>;
}

/** Inhalt des Familien-Links: Stammbaum und Fotos in einem Stück, damit nichts außerhalb des Tresors liegt. */
export interface Paket {
  baum: Stammbaum;
  /** Fehlt, wenn Gäste nichts vorschlagen können. */
  schlitz?: Schlitz;
  /** Vorschläge, über die schon entschieden ist. */
  erledigt?: string[];
  /** Für „Neu in der Familie“, die ältesten zuerst. */
  neuigkeiten?: Neuigkeit[];
  mitbau?: Mitbauangaben;
  /** Zeitpunkt der Erstellung. */
  zeit: string;
  fotos: Map<string, Blob>;
}

interface Kopf {
  schemaVersion: 1;
  zeit: string;
  baum: Stammbaum;
  schlitz?: Schlitz;
  erledigt?: string[];
  neuigkeiten?: Neuigkeit[];
  mitbau?: Mitbauangaben;
  /** Kennung, Art und Länge in der Reihenfolge der Bilddaten. */
  fotos: [string, string, number][];
}

/** Länge des Kopfs (4 Bytes), Kopf als JSON, dann die Bilder hintereinander. */
export async function packe({ baum, zeit, fotos, schlitz, erledigt, neuigkeiten, mitbau }: Paket): Promise<Uint8Array<ArrayBuffer>> {
  const bilder = await Promise.all([...fotos].map(async ([id, b]) => [id, b.type, new Uint8Array(await b.arrayBuffer())] as const));
  const kopf: Kopf = { schemaVersion: 1, zeit, baum, ...(schlitz && { schlitz }), ...(erledigt?.length && { erledigt }), ...(neuigkeiten?.length && { neuigkeiten }), ...(mitbau && { mitbau }), fotos: bilder.map(([id, art, daten]) => [id, art, daten.length]) };
  const text = new TextEncoder().encode(JSON.stringify(kopf));
  const laenge = new Uint8Array(4);
  new DataView(laenge.buffer).setUint32(0, text.length);
  return verbinde([laenge, text, ...bilder.map(([, , daten]) => daten)]);
}

export class NeuereFassung extends Error {
  override name = "NeuereFassung";
}

export function entpacke(daten: Uint8Array<ArrayBuffer>): Paket {
  const laenge = new DataView(daten.buffer, daten.byteOffset).getUint32(0);
  const kopf = JSON.parse(new TextDecoder().decode(daten.subarray(4, 4 + laenge))) as Kopf;
  if (kopf.schemaVersion !== 1) throw new NeuereFassung("Mit einer neueren Fassung der App erstellt");
  let stelle = 4 + laenge;
  const fotos = new Map<string, Blob>();
  for (const [id, art, groesse] of kopf.fotos) {
    fotos.set(id, new Blob([daten.subarray(stelle, stelle + groesse)], { type: art }));
    stelle += groesse;
  }
  return { baum: kopf.baum, zeit: kopf.zeit, fotos, ...(kopf.schlitz && { schlitz: kopf.schlitz }), ...(kopf.erledigt && { erledigt: kopf.erledigt }), ...(kopf.neuigkeiten && { neuigkeiten: kopf.neuigkeiten }), ...(kopf.mitbau && { mitbau: kopf.mitbau }) };
}
