/** Packt Dateien unverändert in eine ZIP-Datei. Fotos, PDF und Ton sind schon verdichtet; kleiner würde kaum etwas. */
export interface Zipdatei {
  name: string;
  daten: Blob;
}

const TABELLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function pruefsumme(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = TABELLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Felder der Reihe nach, je mit ihrer Länge in Bytes. */
function felder(...werte: [wert: number, bytes: 2 | 4][]): Uint8Array<ArrayBuffer> {
  const puffer = new DataView(new ArrayBuffer(werte.reduce((n, [, b]) => n + b, 0)));
  let stelle = 0;
  for (const [wert, bytes] of werte) {
    if (bytes === 2) puffer.setUint16(stelle, wert, true);
    else puffer.setUint32(stelle, wert, true);
    stelle += bytes;
  }
  return new Uint8Array(puffer.buffer);
}

export async function packe(dateien: Zipdatei[], jetzt = new Date()): Promise<Blob> {
  const zeit = (jetzt.getHours() << 11) | (jetzt.getMinutes() << 5) | (jetzt.getSeconds() >> 1);
  const tag = ((jetzt.getFullYear() - 1980) << 9) | ((jetzt.getMonth() + 1) << 5) | jetzt.getDate();
  const teile: BlobPart[] = [];
  const verzeichnis: Uint8Array<ArrayBuffer>[] = [];
  let stelle = 0;
  for (const { name, daten } of dateien) {
    const n = new TextEncoder().encode(name);
    const summe = pruefsumme(new Uint8Array(await daten.arrayBuffer()));
    // Kennzeichen 0x0800: Namen in UTF-8.
    const gemeinsam: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [zeit, 2], [tag, 2], [summe, 4], [daten.size, 4], [daten.size, 4], [n.length, 2], [0, 2]];
    const kopf = felder([0x04034b50, 4], ...gemeinsam);
    teile.push(kopf, n, daten);
    verzeichnis.push(felder([0x02014b50, 4], [20, 2], ...gemeinsam, [0, 2], [0, 2], [0, 2], [0, 4], [stelle, 4]), n);
    stelle += kopf.length + n.length + daten.size;
  }
  const laenge = verzeichnis.reduce((n, v) => n + v.length, 0);
  // Darüber bräuchte das Format eine andere Bauart; lieber abbrechen als eine unlesbare Sicherung liefern.
  if (stelle + laenge > 0xffffffff || dateien.length > 0xffff) throw new Error("Zu groß für eine Datei");
  const ende = felder([0x06054b50, 4], [0, 2], [0, 2], [dateien.length, 2], [dateien.length, 2], [laenge, 4], [stelle, 4], [0, 2]);
  return new Blob([...teile, ...verzeichnis, ende], { type: "application/zip" });
}
