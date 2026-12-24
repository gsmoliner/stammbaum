import { GOOGLE } from "@/config";
import { DriveFehler } from "@/drive/anmeldung";
import { angaben, gibOeffentlichFrei, inDenPapierkorb, inhalt, JSON_ART, ladeHoch, loesche, suche } from "@/drive/dateien";
import { verkleinere } from "@/lib/bild";
import { packe } from "@/lib/paket";
import { verschliesse } from "@/lib/tresor";
import { auszug, type Gastregeln } from "@/model/auszug";
import type { Stammbaum } from "@/model/typen";
import { schneideZu, type Zweig } from "@/model/zweig";
import type { Fotos } from "@/speicher/fotos";

/** Ein Link für alles und je einer für jeden geteilten Zweig, erkennbar an der Kennung der Person. */
const name = (endung: "bin" | "json", zweig?: string) => `familien-link${zweig ? `-${zweig}` : ""}.${endung}`;
const ANGABEN = /^familien-link(-.+)?\.json$/;
/** Kleiner als in der App: Der Link wird meist am Handy unterwegs geöffnet. */
const LAENGSTE_SEITE = 1000;
/** Bei Urkunden muss die Schrift lesbar bleiben. */
const SCHRIFTSTUECK = 1800;

/**
 * Passwort und Freigaben, damit der Eigentümer sie auf jedem Gerät wieder sieht. Die Datei liegt neben dem Stammbaum;
 * wer den Ordner öffnen darf, sieht dort ohnehin schon mehr, als der Link zeigt.
 */
export interface Familienlink extends Gastregeln {
  dateiId: string;
  passwort: string;
  /** Personen, deren Lebensgeschichte der Link zeigt. */
  geschichten: string[];
  /** Zeigt nur diesen Teil; fehlt beim Link für alles. */
  zweig?: Zweig;
  /** Letzte Aktualisierung. */
  zeit: string;
  /** Welche Fassung des Stammbaums in Drive er zeigt; fehlt bei älteren. */
  fassung?: string;
}

/** Was der Eigentümer am Link einstellt. */
export type Linkangaben = Omit<Familienlink, "dateiId" | "zeit" | "fassung">;

/** Nur der Eigentümer darf teilen, was in seinem Google Drive liegt. */
export async function darfTeilen(stammbaumDatei: string): Promise<boolean> {
  return !!(await angaben(stammbaumDatei)).ownedByMe;
}

export async function ladeLink(ordner: string, zweig?: string): Promise<Familienlink | undefined> {
  const [datei] = await suche({ name: name("json", zweig), ordner });
  return datei && (JSON.parse(await inhalt(datei.id)) as Familienlink);
}

export async function ladeAlleLinks(ordner: string): Promise<Familienlink[]> {
  const dateien = (await suche({ ordner })).filter((d) => ANGABEN.test(d.name));
  return Promise.all(dateien.map(async (d) => JSON.parse(await inhalt(d.id)) as Familienlink));
}

/** Erstellt den Link oder bringt einen vorhandenen auf den neuesten Stand; die Adresse bleibt dabei gleich. */
export async function speichereLink(
  ordner: string,
  baum: Stammbaum,
  fotos: Fotos,
  holeDatei: (medienId: string) => Promise<Blob | undefined>,
  { passwort, geschichten, zweig, lebende, ausgenommen }: Linkangaben,
  fassung?: string,
): Promise<Familienlink> {
  await fotos.oeffne();
  const alles = auszug(baum, new Set(geschichten), undefined, { lebende, ausgenommen });
  // Erst danach zuschneiden: Ob ein Foto oder Dokument auch Lebende betrifft, entscheidet der ganze Stammbaum.
  const gezeigt = zweig ? schneideZu(alles, zweig) : alles;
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

  const alt = await ladeLink(ordner, zweig?.personId);
  const daten = new Blob([tresor], { type: "application/octet-stream" });
  const datei = await ladeHoch(alt ? {} : { name: name("bin", zweig?.personId), parents: [ordner] }, daten, daten.type, alt?.dateiId);
  const link: Familienlink = { dateiId: datei.id, passwort, geschichten, ...(zweig && { zweig }), ...(lebende && { lebende }), ...(ausgenommen?.length && { ausgenommen }), zeit, ...(fassung && { fassung }) };
  const [vorhanden] = await suche({ name: name("json", zweig?.personId), ordner });
  // Erst merken, dann freigeben: Sonst könnte eine öffentliche Datei zurückbleiben, von der die App nichts weiß.
  await ladeHoch(vorhanden ? {} : { name: name("json", zweig?.personId), parents: [ordner] }, JSON.stringify(link), JSON_ART, vorhanden?.id);
  // Auch beim Aktualisieren: Vielleicht scheiterte die Freigabe beim ersten Mal.
  await gibOeffentlichFrei(datei.id);
  return link;
}

/** So lange muss Ruhe sein: Mehrere Änderungen gehen zusammen hinaus, und ein Tippfehler lässt sich vorher berichtigen. */
export const RUHE = 5 * 60_000;

/** Wie lange die Links noch warten. Die Uhr eines anderen Geräts kann vorgehen, länger als `RUHE` wird es trotzdem nicht. */
export const ruheNoch = (baum: Stammbaum, jetzt = Date.now()) => Math.max(0, Math.min(RUHE, Date.parse(baum.meta.geaendert) + RUHE - jetzt || 0));

/**
 * Bringt Links auf den Stand des Stammbaums in Drive, auch nach Änderungen anderer Bearbeiter. `fassung` gehört zu
 * `baum`: Hat inzwischen ein anderes Gerät gespeichert, wäre dieser Stand veraltet und bleibt hier.
 */
export async function aktualisiereWennNoetig(
  stammbaumDatei: string,
  fassung: string,
  ordner: string,
  baum: Stammbaum,
  fotos: Fotos,
  holeDatei: (medienId: string) => Promise<Blob | undefined>,
): Promise<void> {
  const veraltet = (await ladeAlleLinks(ordner)).filter((link) => link.fassung !== fassung);
  if (!veraltet.length || (await angaben(stammbaumDatei)).headRevisionId !== fassung) return;
  for (const link of veraltet) {
    // Ohne die Person gibt es keinen Zweig mehr; der Link bleibt, wie er war, bis ihn jemand abschaltet.
    if (link.zweig && !(link.zweig.personId in baum.personen)) continue;
    await speichereLink(ordner, baum, fotos, holeDatei, link, fassung);
  }
}

/** Der Link führt danach ins Leere, auch für alle, die ihn schon haben. */
export async function schalteLinkAb(ordner: string, zweig?: string): Promise<void> {
  const link = await ladeLink(ordner, zweig);
  // Im Papierkorb von Drive bliebe die Datei über den Link lesbar, daher endgültig löschen.
  if (link) {
    try {
      await loesche(link.dateiId);
    } catch (e) {
      if (!(e instanceof DriveFehler && e.status === 404)) throw e;
    }
  }
  for (const d of await suche({ name: name("json", zweig), ordner })) await inDenPapierkorb(d.id);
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
