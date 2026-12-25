import { inhalt, JSON_ART, ladeHoch, suche } from "@/drive/dateien";
import { LEERER_FUNDSTAND, type Fundstand } from "@/model/funde";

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
