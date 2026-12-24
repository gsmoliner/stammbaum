import { exportiereGedcom } from "@/gedcom/export";
import { packe, type Zipdatei } from "@/lib/zip";
import type { Medium, Stammbaum } from "@/model/typen";
import type { Fotoeintrag } from "@/speicher/fotos";
import { version } from "../../package.json";

const GLEICHZEITIG = 4;

export interface Ergebnis {
  zip: Blob;
  /** Dokumente und Fotos, von denen gar nichts zu bekommen war. */
  fehlt: Medium[];
  /** Bilder, die nur in der Anzeigegröße dabei sind. */
  verkleinert: number;
}

/** Stammbaum, Fotos und Dokumente in einer Datei. `hole` liefert Originale aus Google Drive. */
export async function sichereAlles(
  baum: Stammbaum,
  eintrag: (id: string) => Fotoeintrag | undefined,
  hole: ((id: string) => Promise<Blob | undefined>) | undefined,
  melde: (fertig: number, von: number) => void,
): Promise<Ergebnis> {
  const medien = Object.values(baum.medien);
  const geholt = new Map<string, { daten: Blob; klein: boolean }>();
  let fertig = 0;
  const offen = [...medien];
  melde(0, medien.length);
  const arbeite = async () => {
    for (let m = offen.shift(); m; m = offen.shift()) {
      const e = eintrag(m.id);
      // PDF und Ton liegen, wenn überhaupt, unverändert auf dem Gerät.
      const ganz = e?.original?.daten ?? (m.dokument && m.dokument.format !== "bild" ? e?.klein : undefined) ?? (await hole?.(m.id).catch(() => undefined));
      const daten = ganz ?? e?.klein;
      if (daten) geholt.set(m.id, { daten, klein: !ganz });
      melde(++fertig, medien.length);
    }
  };
  await Promise.all(Array.from({ length: GLEICHZEITIG }, arbeite));

  const fehlt = medien.filter((m) => !geholt.has(m.id));
  const vergeben = new Set<string>();
  const dateien: Zipdatei[] = medien.flatMap((m) => {
    const da = geholt.get(m.id);
    return da ? [{ name: benenne(m, da.klein, vergeben), daten: da.daten }] : [];
  });
  const verkleinert = [...geholt.values()].filter((g) => g.klein).length;
  const text = (inhalt: string, type = "text/plain") => new Blob([inhalt], { type });
  const hinweis = [
    "Sicherung des Stammbaums",
    "",
    "stammbaum.ged: alle Personen und Notizen. Diese Datei liest die App unter „Daten“, „Datei einlesen“, und fast jedes andere Ahnenprogramm.",
    "stammbaum.json: der vollständige Stand der App samt Verlauf und Papierkorb.",
    "Fotos und Dokumente liegen in den Ordnern daneben.",
    ...(verkleinert ? ["", `${verkleinert} Bilder sind nur verkleinert enthalten, weil das Original nicht erreichbar war.`] : []),
    ...(fehlt.length ? ["", "Es fehlen:", ...fehlt.map((m) => `- ${m.titel ?? m.dateiname}`)] : []),
    "",
  ].join("\r\n");
  const zip = await packe([
    { name: "Bitte lesen.txt", daten: text(hinweis) },
    { name: "stammbaum.ged", daten: text(exportiereGedcom(baum, version)) },
    { name: "stammbaum.json", daten: text(JSON.stringify(baum), "application/json") },
    ...dateien,
  ]);
  return { zip, fehlt, verkleinert };
}

/** Name im Ordner, ohne Zeichen, an denen Windows scheitert, und ohne Doppelte. */
function benenne(m: Medium, klein: boolean, vergeben: Set<string>): string {
  // eslint-disable-next-line no-control-regex
  const name = (m.dateiname || m.titel || "Bild").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
  const punkt = name.lastIndexOf(".");
  const [stamm, alteEndung] = punkt > 0 ? [name.slice(0, punkt), name.slice(punkt)] : [name, ""];
  // Verkleinerte Bilder sind immer JPEG, gleich wie das Original hieß.
  const endung = klein ? ".jpg" : alteEndung;
  const ordner = m.dokument ? "Dokumente" : "Fotos";
  for (let n = 1; ; n++) {
    const voll = `${ordner}/${stamm}${n > 1 ? ` (${n})` : ""}${endung}`;
    if (vergeben.has(voll.toLowerCase())) continue;
    vergeben.add(voll.toLowerCase());
    return voll;
  }
}
