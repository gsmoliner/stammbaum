import { verkleinere } from "@/lib/bild";

export interface Bild {
  id: string;
  blob: Blob;
  adresse: string;
}

/** Neu gezeichnet bleibt nur ein Bild übrig, gleich was in der Datei steckt. */
export async function zeichne(fotos: Map<string, Blob>): Promise<Bild[]> {
  const bilder: Bild[] = [];
  for (const [id, roh] of fotos) {
    try {
      const blob = await verkleinere(roh);
      bilder.push({ id, blob, adresse: URL.createObjectURL(blob) });
    } catch {
      // Kein lesbares Bild: weglassen.
    }
  }
  return bilder;
}
