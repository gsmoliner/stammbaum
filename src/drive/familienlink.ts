import { GOOGLE } from "@/config";
import { DriveFehler } from "@/drive/anmeldung";
import { angaben, gibOeffentlichFrei, inDenPapierkorb, inhalt, JSON_ART, ladeHoch, loesche, suche } from "@/drive/dateien";
import { verkleinere } from "@/lib/bild";
import { packe } from "@/lib/paket";
import { verschliesse } from "@/lib/tresor";
import { auszug } from "@/model/auszug";
import type { Stammbaum } from "@/model/typen";
import type { Fotos } from "@/speicher/fotos";

const LINK = "familien-link.bin";
/**
 * Passwort und Freigaben, damit der Eigentümer sie auf jedem Gerät wieder sieht. Die Datei liegt neben dem Stammbaum;
 * wer den Ordner öffnen darf, sieht dort ohnehin schon mehr, als der Link zeigt.
 */
const ANGABEN = "familien-link.json";
/** Kleiner als in der App: Der Link wird meist am Handy unterwegs geöffnet. */
const LAENGSTE_SEITE = 1000;
/** Bei Urkunden muss die Schrift lesbar bleiben. */
const SCHRIFTSTUECK = 1800;

export interface Familienlink {
  dateiId: string;
  passwort: string;
  /** Personen, deren Lebensgeschichte der Link zeigt. */
  geschichten: string[];
  /** Letzte Aktualisierung. */
  zeit: string;
}

/** Nur der Eigentümer darf teilen, was in seinem Google Drive liegt. */
export async function darfTeilen(stammbaumDatei: string): Promise<boolean> {
  return !!(await angaben(stammbaumDatei)).ownedByMe;
}

export async function ladeLink(ordner: string): Promise<Familienlink | undefined> {
  const [datei] = await suche({ name: ANGABEN, ordner });
  return datei && (JSON.parse(await inhalt(datei.id)) as Familienlink);
}

/** Erstellt den Link oder bringt einen vorhandenen auf den neuesten Stand; die Adresse bleibt dabei gleich. */
export async function speichereLink(
  ordner: string,
  baum: Stammbaum,
  fotos: Fotos,
  holeDatei: (medienId: string) => Promise<Blob | undefined>,
  { passwort, geschichten }: Pick<Familienlink, "passwort" | "geschichten">,
): Promise<Familienlink> {
  await fotos.oeffne();
  const gezeigt = auszug(baum, new Set(geschichten));
  const bilder = new Map<string, Blob>();
  for (const id of Object.keys(gezeigt.medien)) {
    const e = fotos.eintrag(id);
    const { dokument } = gezeigt.medien[id]!;
    if (dokument && dokument.format !== "bild") {
      const datei = e?.klein ?? (await holeDatei(id));
      if (datei) bilder.set(id, datei);
    }
    else if (e) bilder.set(id, await verkleinere(e.klein, dokument ? SCHRIFTSTUECK : LAENGSTE_SEITE));
  }
  const zeit = new Date().toISOString();
  const tresor = await verschliesse(await packe({ baum: gezeigt, zeit, fotos: bilder }), passwort);

  const alt = await ladeLink(ordner);
  const daten = new Blob([tresor], { type: "application/octet-stream" });
  const datei = await ladeHoch(alt ? {} : { name: LINK, parents: [ordner] }, daten, daten.type, alt?.dateiId);
  const link: Familienlink = { dateiId: datei.id, passwort, geschichten, zeit };
  const [vorhanden] = await suche({ name: ANGABEN, ordner });
  // Erst merken, dann freigeben: Sonst könnte eine öffentliche Datei zurückbleiben, von der die App nichts weiß.
  await ladeHoch(vorhanden ? {} : { name: ANGABEN, parents: [ordner] }, JSON.stringify(link), JSON_ART, vorhanden?.id);
  // Auch beim Aktualisieren: Vielleicht scheiterte die Freigabe beim ersten Mal.
  await gibOeffentlichFrei(datei.id);
  return link;
}

const TAG = 24 * 60 * 60 * 1000;

/** Hält einen bestehenden Link höchstens einmal am Tag von selbst aktuell, etwa wenn jemand gestorben ist. */
export async function aktualisiereWennNoetig(ordner: string, baum: Stammbaum, fotos: Fotos, holeDatei: (medienId: string) => Promise<Blob | undefined>): Promise<void> {
  const link = await ladeLink(ordner);
  if (!link || Date.now() - Date.parse(link.zeit) < TAG || baum.meta.geaendert <= link.zeit) return;
  await speichereLink(ordner, baum, fotos, holeDatei, link);
}

/** Der Link führt danach ins Leere, auch für alle, die ihn schon haben. */
export async function schalteLinkAb(ordner: string): Promise<void> {
  const link = await ladeLink(ordner);
  // Im Papierkorb von Drive bliebe die Datei über den Link lesbar, daher endgültig löschen.
  if (link) {
    try {
      await loesche(link.dateiId);
    } catch (e) {
      if (!(e instanceof DriveFehler && e.status === 404)) throw e;
    }
  }
  for (const d of await suche({ name: ANGABEN, ordner })) await inDenPapierkorb(d.id);
}

export class LinkUngueltig extends Error {
  override name = "LinkUngueltig";
}

/** Liest die verschlüsselte Datei ohne Anmeldung. */
export async function holeTresor(dateiId: string): Promise<Uint8Array<ArrayBuffer>> {
  const adresse = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(dateiId)}?alt=media&key=${GOOGLE.apiSchluessel}`;
  const antwort = await fetch(adresse, { signal: AbortSignal.timeout(120_000) });
  if (antwort.status === 404) throw new LinkUngueltig("Der Link gilt nicht mehr");
  if (!antwort.ok) throw new DriveFehler(antwort.status);
  return new Uint8Array(await antwort.arrayBuffer());
}
