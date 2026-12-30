import { nachkommenIds, partnerIds } from "@/model/abfragen";
import type { Stammbaum } from "@/model/typen";

/** Wäre danach jemand sein eigener Vorfahr? `eltern` sollen alle Eltern von allen `kinder` werden. */
export const ergaebeKreis = (baum: Stammbaum, eltern: readonly string[], kinder: readonly string[]): boolean =>
  kinder.some((k) => {
    if (eltern.includes(k)) return true;
    const nachkommen = nachkommenIds(baum, k);
    return eltern.some((e) => nachkommen.has(e));
  });

/** Für die Fehlermeldung, falls es die Auswahl doch einmal zulässt. */
export const KREIS = "So wäre jemand sein eigener Vorfahr.";

export interface Kreisschluss {
  kindId: string;
  /** Steht als Elternteil da und stammt selbst vom Kind ab. */
  elternteilId: string;
  familieId: string;
}

const gemerkt = new WeakMap<Stammbaum["personen"], { familien: Stammbaum["familien"]; schluesse: Kreisschluss[] }>();

/** Verbindungen, die einen Kreis schließen, etwa aus einer fehlerhaften Datei. Ohne sie bleibt keiner übrig. */
export function kreisschluesse(baum: Stammbaum): Kreisschluss[] {
  const da = gemerkt.get(baum.personen);
  if (da?.familien === baum.familien) return da.schluesse;
  const schluesse: Kreisschluss[] = [];
  const zustand = new Map<string, "unterwegs" | "fertig">();
  const gehe = (id: string) => {
    zustand.set(id, "unterwegs");
    const { elternFamilieId, weitereElternFamilieId } = baum.personen[id]!;
    for (const familieId of new Set([elternFamilieId, weitereElternFamilieId])) {
      const familie = familieId ? baum.familien[familieId] : undefined;
      for (const e of familie ? partnerIds(familie) : []) {
        if (!baum.personen[e]) continue;
        if (zustand.get(e) === "unterwegs") schluesse.push({ kindId: id, elternteilId: e, familieId: familie!.id });
        else if (!zustand.has(e)) gehe(e);
      }
    }
    zustand.set(id, "fertig");
  };
  for (const id of Object.keys(baum.personen)) if (!zustand.has(id)) gehe(id);
  gemerkt.set(baum.personen, { familien: baum.familien, schluesse });
  return schluesse;
}

/** Nur zum Zeichnen: Die Bibliothek für den Baum liefe in einem Kreis endlos. Ohne Kreis ist es derselbe Stammbaum. */
export function ohneKreise(baum: Stammbaum): Stammbaum {
  const schluesse = kreisschluesse(baum);
  if (!schluesse.length) return baum;
  const personen = { ...baum.personen };
  const familien = { ...baum.familien };
  for (const { kindId, familieId } of schluesse) {
    const kind = { ...personen[kindId]! };
    if (kind.elternFamilieId === familieId) delete kind.elternFamilieId;
    if (kind.weitereElternFamilieId === familieId) delete kind.weitereElternFamilieId;
    personen[kindId] = kind;
    familien[familieId] = { ...familien[familieId]!, kinderIds: familien[familieId]!.kinderIds.filter((k) => k !== kindId) };
  }
  return { ...baum, personen, familien };
}
