import { ereignis, istUnverheiratet, partnerIds } from "@/model/abfragen";
import { zeigeDatum } from "@/model/datum";
import type { Ereignis, Familie, Person, Stammbaum } from "@/model/typen";

/** Davon gibt es bei einer Ehe nur je eines; alles andere steht nach dem Zusammenlegen einfach beisammen. */
const EINMALIG = ["heirat", "scheidung"] as const;

const alsText = (feld: string, wert: unknown) => (feld === "datum" ? zeigeDatum(wert as NonNullable<Ereignis["datum"]>) : JSON.stringify(wert));

/** Beide Angaben zusammen, `a` geht vor. Fehlt, wenn sie einander widersprechen. */
function vereine(a: Ereignis, b: Ereignis): Ereignis | undefined {
  const [ausA, ausB] = [a, b].map((e) => new Map(Object.entries(e).filter(([feld, wert]) => feld !== "id" && wert !== undefined))) as [Map<string, unknown>, Map<string, unknown>];
  if ([...ausB].some(([feld, wert]) => ausA.has(feld) && alsText(feld, ausA.get(feld)) !== alsText(feld, wert))) return undefined;
  return { ...b, ...Object.fromEntries(ausA), id: a.id } as Ereignis;
}

/** Hochzeit und Scheidung beider Familien zusammengeführt. Was sich widerspricht, bleibt nebeneinander stehen. */
export function vereinteEreignisse(nach: Familie, von: Familie): Ereignis[] {
  const doppelt = new Set<Ereignis>();
  const eigene = nach.ereignisse.map((e) => {
    const zweites = EINMALIG.some((art) => art === e.art) && e === ereignis(nach, e.art) ? ereignis(von, e.art) : undefined;
    const beide = zweites && vereine(e, zweites);
    if (zweites && beide) doppelt.add(zweites);
    return beide ?? e;
  });
  return [...eigene, ...von.ereignisse.filter((e) => !doppelt.has(e))];
}

function vereinbar(a: Familie, b: Familie): boolean {
  if ([[a, b], [b, a]].some(([x, y]) => istUnverheiratet(x!) && EINMALIG.some((art) => ereignis(y!, art)))) return false;
  return EINMALIG.every((art) => {
    const [x, y] = [ereignis(a, art), ereignis(b, art)];
    return !x || !y || !!vereine(x, y);
  }) &&
    // Verheiratet, geschieden und ohne Näheres noch einmal verheiratet: Das kann eine zweite Ehe sein.
    !(!!ereignis(a, "scheidung") !== !!ereignis(b, "scheidung") && ereignis(a, "heirat") && ereignis(b, "heirat"));
}

export interface DoppeltesPaar {
  paar: [Person, Person];
  /** Die mit den meisten Angaben zuerst; sie bleibt beim Zusammenlegen. */
  familien: Familie[];
  /** Ob sich diese Familie ohne Widerspruch in die erste einfügen lässt. */
  vereinbar: (familie: Familie) => boolean;
}

/** Zwei Personen, die mehr als einmal miteinander als Paar eingetragen sind. */
export function doppeltePaare(baum: Stammbaum): DoppeltesPaar[] {
  const jePaar = new Map<string, Familie[]>();
  for (const f of Object.values(baum.familien)) {
    const paar = partnerIds(f);
    if (paar.length < 2 || paar[0] === paar[1] || !paar.every((id) => baum.personen[id])) continue;
    const schluessel = [...paar].sort().join(" ");
    jePaar.set(schluessel, [...(jePaar.get(schluessel) ?? []), f]);
  }
  return [...jePaar.values()].filter((f) => f.length > 1).map((alle) => {
    const familien = [...alle].sort((a, b) => b.ereignisse.length - a.ereignisse.length || a.id.localeCompare(b.id));
    const [erste] = familien;
    const [a, b] = partnerIds(erste!);
    return { paar: [baum.personen[a!]!, baum.personen[b!]!], familien, vereinbar: (f) => vereinbar(erste!, f) };
  });
}
