import { inhalt, JSON_ART, ladeHoch, suche } from "@/drive/dateien";
import { LEERER_FUNDSTAND, type Fundeintrag, type Fundstand } from "@/model/funde";

/** Neben dem Stammbaum statt darin: Dort steht nur, was jemand geprüft hat. */
const LISTE = "funde.json";

async function lies(ordner: string): Promise<{ id?: string; stand: Fundstand }> {
  const [datei] = await suche({ name: LISTE, ordner });
  if (!datei) return { stand: LEERER_FUNDSTAND };
  const stand = JSON.parse(await inhalt(datei.id)) as Fundstand;
  if (stand.schemaVersion !== 1) throw new Error("Funde einer neueren Fassung der App");
  return { id: datei.id, stand };
}

export const ladeFunde = async (ordner: string): Promise<Fundstand> => (await lies(ordner)).stand;

// Hintereinander, sonst überschriebe eine schnelle zweite Entscheidung die erste.
let schlange: Promise<unknown> = Promise.resolve();

/** Liest unmittelbar davor neu, falls ein anderes Gerät etwas entschieden hat. */
export function aendereFunde(ordner: string, wandle: (stand: Fundstand) => Fundstand): Promise<Fundstand> {
  const arbeit = schlange.then(async () => {
    const { id, stand } = await lies(ordner);
    const neu = wandle(stand);
    if (neu !== stand) await ladeHoch(id ? {} : { name: LISTE, parents: [ordner] }, JSON.stringify(neu), JSON_ART, id);
    return neu;
  });
  schlange = arbeit.catch(() => {});
  return arbeit;
}

// --- Bilder mit Abschrift ---

/** Doppelpunkte mag nicht jedes System in Dateinamen; „~“ kommt in keiner Kennung vor. */
const dateiname = (schluessel: string) => `fund-${schluessel.replace(":", "~")}.json`;

async function pruefsumme(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Nur in diesem Tab. Ohne ihn lüde jedes Auf- und Zuklappen einer Karte das Bild neu. */
const geladen = new Map<string, Promise<Fundeintrag | undefined>>();
const merkname = (ordner: string, schluessel: string) => `${ordner} ${schluessel}`;

/** Je Eintrag eine Datei. Was schon genau so in Drive liegt, wird übersprungen. */
export async function legeFundeintraege(ordner: string, eintraege: Record<string, Fundeintrag>, onFortschritt: (fertig: number, von: number) => void): Promise<void> {
  const alle = Object.entries(eintraege);
  if (!alle.length) return;
  const da = new Map((await suche({ ordner, art: JSON_ART })).map((d) => [d.name, d]));
  for (const [i, [schluessel, eintrag]] of alle.entries()) {
    onFortschritt(i, alle.length);
    const name = dateiname(schluessel);
    const inhaltNeu = JSON.stringify({ schemaVersion: 1, ...eintrag });
    const summe = await pruefsumme(inhaltNeu);
    const alt = da.get(name);
    if (alt?.appProperties?.pruefsumme === summe) continue;
    await ladeHoch({ ...(!alt && { name, parents: [ordner] }), appProperties: { pruefsumme: summe } }, inhaltNeu, JSON_ART, alt?.id);
    geladen.delete(merkname(ordner, schluessel));
  }
}

/** `undefined`, wenn das Bild nicht mehr in Drive liegt. */
export function ladeFundeintrag(ordner: string, schluessel: string): Promise<Fundeintrag | undefined> {
  const merke = merkname(ordner, schluessel);
  const schon = geladen.get(merke);
  if (schon) return schon;
  const laedt = (async () => {
    const [datei] = await suche({ name: dateiname(schluessel), ordner });
    if (!datei) return undefined;
    const eintrag = JSON.parse(await inhalt(datei.id)) as Fundeintrag & { schemaVersion: number };
    if (eintrag.schemaVersion !== 1) throw new Error("Eintrag einer neueren Fassung der App");
    return eintrag;
  })();
  geladen.set(merke, laedt);
  // Fehlendes und Misslungenes nicht merken, sonst hülfe kein neuer Versuch.
  void laedt.then((e) => e ?? geladen.delete(merke), () => geladen.delete(merke));
  return laedt;
}
