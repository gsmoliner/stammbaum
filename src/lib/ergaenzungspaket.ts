import { verbinde } from "@/lib/tresor";
import { liesAntwort, type Antwort } from "@/model/ergaenzung";

/** Antwort und Fotos in einem Stück: Länge des Kopfs (4 Bytes), Kopf als JSON, dann die Bilder hintereinander. */
export async function packeAntwort(antwort: Antwort, fotos: Map<string, Blob>): Promise<Uint8Array<ArrayBuffer>> {
  const bilder = await Promise.all([...fotos].map(async ([id, b]) => [id, new Uint8Array(await b.arrayBuffer())] as const));
  const kopf = new TextEncoder().encode(JSON.stringify({ antwort, fotos: bilder.map(([id, d]) => [id, d.length]) }));
  const laenge = new Uint8Array(4);
  new DataView(laenge.buffer).setUint32(0, kopf.length);
  return verbinde([laenge, kopf, ...bilder.map(([, d]) => d)]);
}

/** Die Bilder kommen von außen und werden vor dem Anzeigen neu gezeichnet; die Art ist hier nur eine Annahme. */
export function entpackeAntwort(daten: Uint8Array<ArrayBuffer>): { antwort: Antwort; fotos: Map<string, Blob> } {
  const laenge = new DataView(daten.buffer, daten.byteOffset).getUint32(0);
  const kopf = JSON.parse(new TextDecoder().decode(daten.subarray(4, 4 + laenge))) as { antwort: unknown; fotos: [string, number][] };
  let stelle = 4 + laenge;
  const fotos = new Map<string, Blob>();
  for (const [id, groesse] of kopf.fotos) {
    fotos.set(String(id), new Blob([daten.subarray(stelle, stelle + groesse)], { type: "image/jpeg" }));
    stelle += groesse;
  }
  return { antwort: liesAntwort(kopf.antwort), fotos };
}
