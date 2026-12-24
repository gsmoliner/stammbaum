import { angaben, inhalt, inhaltRoh, JSON_ART, ladeHoch, legeOrdnerAn, ORDNER, suche, type Datei } from "@/drive/dateien";
import { eigenerOrdner } from "@/drive/bearbeiter";
import { erstBeimOeffnen } from "@/model/dokumente";
import type { Stammbaum } from "@/model/typen";
import type { Fotoeintrag, Fotos } from "@/speicher/fotos";

/**
 * Anzeigefassungen liegen gesammelt in wenigen Dateien, die der Eigentümer anlegt: Die App sieht beim einen keine
 * Dateien, die ein anderer anlegt, wohl aber Änderungen an gemeinsamen (docs/entscheidungen.md).
 */
const ANZAHL = 8;
const NAME = /^fotos-([1-8])\.json$/;

interface Sammlung {
  schemaVersion: 1;
  fotos: Record<string, { art: string; daten: string }>;
}

/** Zuletzt übernommene Fassung je Sammeldatei. */
export interface Fotostand {
  lade(): Promise<Record<string, string>>;
  speichere(stand: Record<string, string>): Promise<void>;
}

/** In welcher Sammeldatei ein Foto liegt; aus der Kennung berechnet, daher überall gleich und nirgends gespeichert. */
export function sammlungVon(id: string): number {
  let summe = 0;
  for (const zeichen of id) summe = (summe * 31 + zeichen.charCodeAt(0)) % 65521;
  return (summe % ANZAHL) + 1;
}

export async function gleicheFotosAb(
  stammbaumDatei: string,
  fotos: Fotos,
  baum: () => Stammbaum,
  stand: Fotostand,
  /** Kennungen der Sammeldateien, wenn der Stammbaum jemand anderem gehört. */
  geteilt?: string[],
): Promise<void> {
  await fotos.oeffne();
  if (geteilt) {
    const dateien = await Promise.all(geteilt.map((id) => angaben(id).catch(() => undefined)));
    const sammlungen = new Map<number, Datei>();
    for (const d of dateien) {
      const nr = Number(NAME.exec(d?.name ?? "")?.[1]);
      if (d && nr) sammlungen.set(nr, d);
    }
    await gleicheSammlungenAb(sammlungen, fotos, baum, stand);
    // In den Ordner des Eigentümers kann ein Bearbeiter nichts legen.
    if (fotos.alle().some((e) => e.original)) await legeOriginaleAb(await eigenerOrdner(), fotos, baum());
    return;
  }
  const { parents, ownedByMe } = await angaben(stammbaumDatei);
  const ordner = parents?.[0];
  if (!ordner) return;
  const sammlungen = new Map<number, Datei>();
  for (const d of await suche({ ordner })) {
    const nr = Number(NAME.exec(d.name)?.[1]);
    if (nr && !sammlungen.has(nr)) sammlungen.set(nr, d);
  }
  // Nur beim Eigentümer anlegen: Eigene Sammeldateien eines Bearbeiters würde sonst niemand sehen.
  for (let nr = 1; ownedByMe && nr <= ANZAHL; nr++) {
    if (sammlungen.has(nr)) continue;
    const leer: Sammlung = { schemaVersion: 1, fotos: {} };
    sammlungen.set(nr, await ladeHoch({ name: `fotos-${nr}.json`, parents: [ordner] }, JSON.stringify(leer), JSON_ART));
  }
  await gleicheSammlungenAb(sammlungen, fotos, baum, stand);
  await legeOriginaleAb(ordner, fotos, baum());
}

async function gleicheSammlungenAb(sammlungen: Map<number, Datei>, fotos: Fotos, baum: () => Stammbaum, stand: Fotostand) {
  const bekannt = { ...(await stand.lade()) };
  for (const [nr, datei] of sammlungen) {
    if (bekannt[datei.id] !== datei.headRevisionId) {
      await uebernimm(await liesSammlung(datei.id), nr, fotos, baum());
      bekannt[datei.id] = datei.headRevisionId!;
      await stand.speichere(bekannt);
    }
    const offen = fotos.alle().filter((e) => e.offen && sammlungVon(e.id) === nr);
    if (!offen.length) continue;
    bekannt[datei.id] = await ergaenze(datei.id, offen, baum());
    await fotos.lege(offen.map((e) => ({ ...fotos.eintrag(e.id)!, offen: false })));
    await stand.speichere(bekannt);
  }
}

async function liesSammlung(id: string): Promise<Sammlung> {
  const daten = JSON.parse(await inhalt(id)) as Sammlung;
  if (daten.schemaVersion !== 1) throw new Error("Fotodatei einer neueren Fassung der App");
  return daten;
}

async function uebernimm({ fotos: ferne }: Sammlung, nr: number, fotos: Fotos, baum: Stammbaum) {
  const neue: Fotoeintrag[] = Object.entries(ferne)
    .filter(([id]) => !fotos.hat(id))
    .map(([id, { art, daten }]) => ({ id, klein: ausBase64(daten, art), offen: false }));
  // Haben zwei gleichzeitig hochgeladen, kann ein Foto in Drive fehlen. Wer es noch hat, lädt es wieder hoch.
  const verloren = fotos
    .alle()
    .filter((e) => !e.offen && sammlungVon(e.id) === nr && !(e.id in ferne) && e.id in baum.medien && !erstBeimOeffnen(baum.medien[e.id]!))
    .map((e) => ({ ...e, offen: true }));
  await fotos.lege([...neue, ...verloren]);
}

/** Fügt Fotos zum neuesten Inhalt der Sammeldatei hinzu und nimmt endgültig Gelöschtes heraus. */
async function ergaenze(id: string, offen: Fotoeintrag[], baum: Stammbaum): Promise<string> {
  const neue = Object.fromEntries(
    await Promise.all(offen.map(async (e) => [e.id, { art: e.klein.type, daten: await zuBase64(e.klein) }] as const)),
  );
  // Unmittelbar davor lesen, damit das Zeitfenster für gleichzeitiges Hochladen klein bleibt.
  const sammlung = await liesSammlung(id);
  const geloescht = new Set(baum.verlauf.flatMap((v) => v.geloescht ?? []));
  // Solange der Verlauf oder der Papierkorb sie zurückholen kann, bleiben die Bilder.
  for (const v of baum.verlauf) Object.keys(v.zurueck?.medien ?? {}).forEach((m) => geloescht.delete(m));
  for (const e of baum.papierkorb) {
    if (e.art === "medium") geloescht.delete((e.daten as { medium: { id: string } }).medium.id);
  }
  const bleibt = Object.entries(sammlung.fotos).filter(([m]) => m in baum.medien || !geloescht.has(m));
  const daten = JSON.stringify({ ...sammlung, fotos: { ...Object.fromEntries(bleibt), ...neue } });
  return (await ladeHoch({}, daten, JSON_ART, id)).headRevisionId!;
}

/** Original eines Dokuments. Fehlt es oder hat es ein anderer angelegt, sieht die App es nicht. */
export async function holeDatei(medienId: string): Promise<Blob | undefined> {
  const [datei] = await suche({ medium: medienId });
  return datei && new Blob([await inhaltRoh(datei.id)], { type: datei.mimeType });
}

/** Originale sind gewöhnliche Dateien in „Fotos“ und „Dokumente“, zum Ansehen und Herunterladen in Google Drive. */
async function legeOriginaleAb(ordner: string, fotos: Fotos, baum: Stammbaum) {
  const offen = fotos.alle().filter((e) => e.original);
  if (!offen.length) return;
  const ziele = new Map<string, string>();
  for (const e of offen) {
    const ablage = baum.medien[e.id]?.dokument ? "Dokumente" : "Fotos";
    if (!ziele.has(ablage)) {
      const [vorhanden] = await suche({ name: ablage, ordner, art: ORDNER });
      ziele.set(ablage, (vorhanden ?? (await legeOrdnerAn(ablage, ordner))).id);
    }
    const { daten, name, pruefe } = e.original!;
    const schonDa = pruefe && (await suche({ medium: e.id })).length > 0;
    if (!schonDa) await ladeHoch({ name, parents: [ziele.get(ablage)!], appProperties: { medium: e.id } }, daten, daten.type || "application/octet-stream");
    const ohne = { ...fotos.eintrag(e.id)! };
    delete ohne.original;
    await fotos.lege([ohne]);
  }
}

async function zuBase64(blob: Blob): Promise<string> {
  const leser = new FileReader();
  return new Promise((ja, nein) => {
    leser.onload = () => ja((leser.result as string).split(",")[1]!);
    leser.onerror = () => nein(leser.error);
    leser.readAsDataURL(blob);
  });
}

function ausBase64(text: string, art: string): Blob {
  return new Blob([Uint8Array.from(atob(text), (z) => z.charCodeAt(0))], { type: art });
}
