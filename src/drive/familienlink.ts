import { GOOGLE } from "@/config";
import { DriveFehler } from "@/drive/anmeldung";
import { angaben, gibOeffentlichFrei, inDenPapierkorb, inhalt, JSON_ART, ladeHoch, loesche, suche } from "@/drive/dateien";
import { lade as ladeErgaenzungen, gleicheVon, postfachFuer, rueckmeldung, schliessePostfach } from "@/drive/ergaenzungen";
import { verkleinere } from "@/lib/bild";
import { BriefkastenFehler } from "@/lib/briefkasten";
import { packe } from "@/lib/paket";
import { verschliesse } from "@/lib/tresor";
import { auszug, type Gastregeln } from "@/model/auszug";
import { neuigkeitenFuer } from "@/model/beitrag";
import type { Mitbauer } from "@/model/mitbau";
import type { Stammbaum } from "@/model/typen";
import { schneideZu, type Zweig } from "@/model/zweig";
import type { Fotos } from "@/speicher/fotos";

/** Ein Link für alles und je einer für jeden geteilten Zweig, erkennbar an der Kennung der Person. */
const name = (endung: "bin" | "json", kennung?: string) =>
  kennung?.startsWith(MITBAU) ? `mitbau-link-${kennung.slice(MITBAU.length)}.${endung}` : `familien-link${kennung ? `-${kennung}` : ""}.${endung}`;
/** Anderer Anfang als beim Familien-Link: Eine ältere, noch offene Fassung der App hielte die Datei sonst für den Link für alles. */
const ANGABEN = /^(familien-link(-.+)?|mitbau-link-.+)\.json$/;
const MITBAU = "mitbau-";
export const kennungFuerMitbau = (id: string) => MITBAU + id;
/** Welcher Link: nichts für alles, die Person bei einem Zweig, `mitbau-…` bei einem Mitbau-Link. */
export const kennungVon = ({ zweig, mitbau }: Pick<Familienlink, "zweig" | "mitbau">) => (mitbau ? kennungFuerMitbau(mitbau.id) : zweig?.personId);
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
  /** Diese Geschichten in der Fassung, die der Eigentümer freigegeben hat; fehlt bei älteren Links. */
  texte?: Record<string, string>;
  /** Zeigt nur diesen Teil; fehlt beim Link für alles. */
  zweig?: Zweig;
  /** Für eine vertraute Person, die mitbaut. Geschichten zeigt er dieselben wie der Familien-Link. */
  mitbau?: Mitbauer;
  /** `false`: Gäste können nichts vorschlagen. */
  vorschlaege?: false;
  /** Kennung des Schlitzes im Briefkasten, den der Link kennt; fehlt, solange der Briefkasten nicht verbunden ist. */
  schlitz?: string;
  /** Stand der Vorschläge, den der Link kennt; siehe `rueckmeldung`. Fehlt bei Links aus früheren Fassungen. */
  beitraege?: string;
  /** Letzte Aktualisierung. */
  zeit: string;
  /** Welche Fassung des Stammbaums in Drive er zeigt; fehlt bei älteren. */
  fassung?: string;
}

/** Was der Eigentümer am Link einstellt. */
export type Linkangaben = Omit<Familienlink, "dateiId" | "zeit" | "fassung" | "schlitz" | "beitraege">;

/** Geschichten, die seit der Freigabe geändert wurden, je Link. */
export interface GeaenderteGeschichten {
  zweig?: string;
  personen: string[];
}

/** Nur der Eigentümer darf teilen, was in seinem Google Drive liegt. */
export async function darfTeilen(stammbaumDatei: string): Promise<boolean> {
  return !!(await angaben(stammbaumDatei)).ownedByMe;
}

export async function ladeLink(ordner: string, zweig?: string): Promise<Familienlink | undefined> {
  const [datei] = await suche({ name: name("json", zweig), ordner });
  return datei && (JSON.parse(await inhalt(datei.id)) as Familienlink);
}

/** Welche freigegebenen Geschichten jetzt anders lauten. Eine gelöschte zählt nicht: Sie fehlt auch im Link sofort. */
export const geaenderteGeschichten = (baum: Stammbaum, { geschichten, texte = {} }: Pick<Familienlink, "geschichten" | "texte">): string[] =>
  geschichten.filter((id) => id in texte && !!baum.personen[id]?.notiz && baum.personen[id].notiz !== texte[id]);

/**
 * Setzt die freigegebenen Fassungen ein. Was noch keine hat, gilt so, wie es jetzt dasteht. Eine gelöschte Geschichte
 * fehlt danach in `texte`: Schreibt jemand später eine neue, ist sie nicht freigegeben.
 */
export function mitFreigegebenen(baum: Stammbaum, geschichten: string[], alte: Record<string, string> = {}): { baum: Stammbaum; texte: Record<string, string> } {
  const personen = { ...baum.personen };
  const texte: Record<string, string> = {};
  for (const id of geschichten) {
    const p = personen[id];
    if (!p?.notiz) continue;
    texte[id] = alte[id] ?? p.notiz;
    personen[id] = { ...p, notiz: texte[id] };
  }
  return { baum: { ...baum, personen }, texte };
}

const geschichtenVon = (link?: Familienlink): Pick<Familienlink, "geschichten" | "texte"> => ({ geschichten: link?.geschichten ?? [], texte: link?.texte });
/** Nur Geschichten, die der Mitbau-Link auch zeigen könnte: Eine inzwischen gelöschte zählt nicht. */
const gleicheGeschichten = (soll: Pick<Familienlink, "texte">, { texte = {} }: Familienlink) => {
  const eintraege = Object.entries(soll.texte ?? {});
  return eintraege.length === Object.keys(texte).length && eintraege.every(([id, text]) => texte[id] === text);
};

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
  angabenZumLink: Linkangaben,
  fassung?: string,
): Promise<Familienlink> {
  const { passwort, zweig, lebende, geburtstage, ausgenommen, vorschlaege, mitbau } = angabenZumLink;
  const { geschichten, texte: alteTexte } = mitbau ? geschichtenVon(await ladeLink(ordner)) : angabenZumLink;
  const kennung = kennungVon(angabenZumLink);
  await fotos.oeffne();
  const { baum: freigegeben, texte } = mitFreigegebenen(baum, geschichten, alteTexte);
  const alles = auszug(freigegeben, new Set(geschichten), undefined, { lebende, geburtstage, ausgenommen });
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
  const alt = await ladeLink(ordner, kennung);
  // Mit einem neuen Passwort auch ein neuer Schlitz: Wer nur das alte kennt, soll nichts mehr einwerfen.
  if (vorschlaege === false || (alt && alt.passwort !== passwort)) await schliessePostfach(ordner, kennung);
  const schlitz = vorschlaege === false ? undefined : await postfachFuer(ordner, kennung, mitbau);
  if (mitbau && !schlitz) throw new BriefkastenFehler("fehlt");
  const ergaenzungen = await ladeErgaenzungen(ordner);
  const { erledigt, neuigkeiten, stempel } = rueckmeldung(ergaenzungen);
  // Nur, wen der Link zeigt: Sonst verriete er Kennungen von Ausgeblendeten.
  const gleich = mitbau && Object.fromEntries(Object.entries(gleicheVon(ergaenzungen, mitbau.id)).filter(([, id]) => id in gezeigt.personen));
  const tresor = await verschliesse(await packe({ baum: gezeigt, zeit, fotos: bilder, schlitz, erledigt, neuigkeiten: neuigkeitenFuer(gezeigt, neuigkeiten), ...(mitbau && gleich && { mitbau: { name: mitbau.name, gleich } }) }), passwort);

  const daten = new Blob([tresor], { type: "application/octet-stream" });
  const datei = await ladeHoch(alt ? {} : { name: name("bin", kennung), parents: [ordner] }, daten, daten.type, alt?.dateiId);
  const link: Familienlink = { dateiId: datei.id, passwort, geschichten: Object.keys(texte), texte, ...(zweig && { zweig }), ...(mitbau && { mitbau }), ...(lebende && { lebende }), ...(geburtstage && { geburtstage }), ...(ausgenommen?.length && { ausgenommen }), ...(vorschlaege === false && { vorschlaege }), ...(schlitz && { schlitz: schlitz.kennung }), beitraege: stempel, zeit, ...(fassung && { fassung }) };
  const [vorhanden] = await suche({ name: name("json", kennung), ordner });
  // Erst merken, dann freigeben: Sonst könnte eine öffentliche Datei zurückbleiben, von der die App nichts weiß.
  await ladeHoch(vorhanden ? {} : { name: name("json", kennung), parents: [ordner] }, JSON.stringify(link), JSON_ART, vorhanden?.id);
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
 * `baum`: Hat inzwischen ein anderes Gerät gespeichert, wäre dieser Stand veraltet und bleibt hier. Geänderte
 * Lebensgeschichten zeigt der Link weiter in der freigegebenen Fassung; sie kommen zurück, damit die App nachfragt.
 */
export async function aktualisiereWennNoetig(
  stammbaumDatei: string,
  fassung: string,
  ordner: string,
  baum: Stammbaum,
  fotos: Fotos,
  holeDatei: (medienId: string) => Promise<Blob | undefined>,
): Promise<GeaenderteGeschichten[]> {
  const alle = await ladeAlleLinks(ordner);
  const allgemein = alle.find((l) => !kennungVon(l));
  const offen = alle
    // Der Mitbau-Link folgt dem Familien-Link, dort wird gefragt.
    .filter((link) => !link.mitbau)
    .map((link) => ({ ...(link.zweig && { zweig: link.zweig.personId }), personen: geaenderteGeschichten(baum, link) }))
    .filter(({ personen }) => personen.length);
  // Ältere Links kennen die freigegebenen Fassungen noch nicht und merken sie sich hier.
  const veraltet: Familienlink[] = [];
  const stempel = alle.length ? rueckmeldung(await ladeErgaenzungen(ordner)).stempel : "";
  for (const link of alle) {
    // Schon verteilte Links bekommen den Knopf für Vorschläge, sobald der Briefkasten verbunden ist.
    const knopfFehlt = async () => link.vorschlaege !== false && !link.schlitz && !!(await postfachFuer(ordner, kennungVon(link), link.mitbau));
    const andereGeschichten = !!link.mitbau && !gleicheGeschichten(geschichtenVon(allgemein), link);
    if (link.fassung !== fassung || !link.texte || link.beitraege !== stempel || andereGeschichten || (await knopfFehlt())) veraltet.push(link);
  }
  if (!veraltet.length || (await angaben(stammbaumDatei)).headRevisionId !== fassung) return offen;
  // Der Familien-Link zuerst, denn die Mitbau-Links übernehmen dessen Geschichten.
  for (const link of veraltet.sort((a, b) => Number(!!a.mitbau) - Number(!!b.mitbau))) {
    // Ohne die Person gibt es keinen Zweig mehr; der Link bleibt, wie er war, bis ihn jemand abschaltet.
    if (link.zweig && !(link.zweig.personId in baum.personen)) continue;
    await speichereLink(ordner, baum, fotos, holeDatei, link, fassung);
  }
  return offen;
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
  await schliessePostfach(ordner, zweig);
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
