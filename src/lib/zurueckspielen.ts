import { verkleinere } from "@/lib/bild";
import { ZUORDNUNG, zipName, type Zuordnung } from "@/lib/geraetesicherung";
import { entpacke } from "@/lib/zip";
import { erstBeimOeffnen } from "@/model/dokumente";
import type { Medium, Stammbaum } from "@/model/typen";
import { pruefeStammbaum } from "@/speicher/ablage";
import type { Fotoeintrag, Fotos } from "@/speicher/fotos";

/** Keine Datei aus „Alles herunterladen“. */
export class KeineSicherung extends Error {}

type Quelle = { medium: Medium; klein: boolean; lies: () => Promise<Blob> };

export interface Sicherungsinhalt {
  baum: Stammbaum;
  dateien: Quelle[];
  /** Medien ohne Datei in der Sicherung. */
  fehlt: Medium[];
}

export async function liesSicherung(datei: Blob): Promise<Sicherungsinhalt> {
  const alle = await entpacke(datei);
  // Neu gepackt liegt oft alles in einem Ordner; der oberste Treffer ist der richtige.
  const pfad = [...(alle?.keys() ?? [])].filter((n) => /(^|\/)stammbaum\.json$/.test(n) && !n.startsWith("__MACOSX")).sort((a, b) => a.length - b.length)[0];
  if (!alle || !pfad) throw new KeineSicherung("Kein stammbaum.json");
  const ordner = pfad.slice(0, -"stammbaum.json".length);
  const lies = async (name: string) => JSON.parse(await (await alle.get(ordner + name)!()).text()) as unknown;
  const baum = pruefeStammbaum(await lies("stammbaum.json"));
  const medien = Object.values(baum.medien);
  const zuordnung = alle.has(ordner + ZUORDNUNG) ? ((await lies(ZUORDNUNG)) as Zuordnung) : errate(medien, (n) => alle.has(ordner + n));
  const dateien = medien.flatMap((medium): Quelle[] => {
    const da = zuordnung[medium.id];
    const quelle = da && alle.get(ordner + da.name.normalize("NFC"));
    return quelle ? [{ medium, klein: !!da.klein, lies: quelle }] : [];
  });
  const gefunden = new Set(dateien.map((d) => d.medium.id));
  return { baum, dateien, fehlt: medien.filter((m) => !gefunden.has(m.id)) };
}

/** Sicherungen vor 0.27.0 sagen nicht, welche Datei wohin gehört. Bei gleichen Namen lieber nichts als das falsche Bild. */
function errate(medien: Medium[], gibtEs: (name: string) => boolean): Zuordnung {
  const gruppe = (stamm: string) => stamm.toLowerCase().replace(/( \(\d+\))+$/, "");
  const anzahl = new Map<string, number>();
  for (const m of medien) anzahl.set(gruppe(zipName(m).stamm), (anzahl.get(gruppe(zipName(m).stamm)) ?? 0) + 1);
  return Object.fromEntries(
    medien.flatMap((m) => {
      const { stamm, endung } = zipName(m);
      if (anzahl.get(gruppe(stamm)) !== 1) return [];
      const [voll, klein] = [`${stamm}${endung}`, `${stamm}.jpg`].map((n) => n.normalize("NFC")) as [string, string];
      if (gibtEs(voll)) return [[m.id, { name: voll }]];
      return gibtEs(klein) ? [[m.id, { name: klein, klein: true }]] : [];
    }),
  );
}

const ARTEN: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", avif: "image/avif",
  heic: "image/heic", heif: "image/heif", tif: "image/tiff", tiff: "image/tiff", svg: "image/svg+xml", pdf: "application/pdf",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", flac: "audio/flac", amr: "audio/amr",
};

/** Legt alle Bilder und Dokumente auf einmal in diesem Browser ab; nennt, was sich nicht lesen ließ. */
export async function legeDateienAb(
  { dateien }: Sicherungsinhalt,
  fotos: Fotos,
  melde: (fertig: number) => void,
  mache: (bild: Blob) => Promise<Blob> = verkleinere,
): Promise<Medium[]> {
  await fotos.oeffne();
  const eintraege: Fotoeintrag[] = [];
  const unlesbar: Medium[] = [];
  let fertig = 0;
  for (const { medium, klein, lies } of dateien) {
    try {
      const endung = /\.([a-z0-9]+)$/i.exec(medium.dateiname)?.[1]?.toLowerCase() ?? "";
      // Eine eigene Kopie: Die Sicherung liegt vielleicht auf einem USB-Stick, der gleich abgezogen wird.
      const daten = new Blob([await lies()], { type: klein ? "image/jpeg" : (ARTEN[endung] ?? "") });
      const vorhanden = fotos.eintrag(medium.id);
      const istBild = (medium.dokument?.format ?? "bild") === "bild";
      eintraege.push({
        id: medium.id,
        klein: vorhanden?.klein ?? (klein || !istBild ? daten : await mache(daten)),
        offen: !erstBeimOeffnen(medium),
        ...(vorhanden?.original ? { original: vorhanden.original } : !klein && { original: { daten, name: medium.dateiname, pruefe: true } }),
      });
    } catch {
      unlesbar.push(medium);
    }
    melde(++fertig);
  }
  await fotos.lege(eintraege);
  return unlesbar;
}
