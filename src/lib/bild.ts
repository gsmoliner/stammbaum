const LAENGSTE_SEITE = 1600;

export class KeinBild extends Error {}

/** Anzeigefassung als JPEG. Dabei gehen auch Aufnahmeort und andere Kameradaten verloren, das ist erwünscht. */
export async function verkleinere(datei: Blob, laengsteSeite = LAENGSTE_SEITE): Promise<Blob> {
  let bild: ImageBitmap;
  try {
    // Handyfotos liegen oft gedreht in der Datei; der Browser richtet sie hier auf.
    bild = await createImageBitmap(datei, { imageOrientation: "from-image" });
  } catch {
    throw new KeinBild("Bildformat nicht lesbar");
  }
  const mass = Math.min(1, laengsteSeite / Math.max(bild.width, bild.height));
  const flaeche = document.createElement("canvas");
  flaeche.width = Math.max(1, Math.round(bild.width * mass));
  flaeche.height = Math.max(1, Math.round(bild.height * mass));
  const stift = flaeche.getContext("2d")!;
  // JPEG kennt keine Durchsichtigkeit; ohne Grund würde sie schwarz.
  stift.fillStyle = "#fff";
  stift.fillRect(0, 0, flaeche.width, flaeche.height);
  stift.imageSmoothingQuality = "high";
  stift.drawImage(bild, 0, 0, flaeche.width, flaeche.height);
  bild.close();
  return new Promise((ja, nein) =>
    flaeche.toBlob((b) => (b ? ja(b) : nein(new KeinBild("Bild lässt sich nicht umwandeln"))), "image/jpeg", 0.82),
  );
}
