import { ereignis, istUnverheiratet, istVerstorben, partnerIds } from "@/model/abfragen";
import { sortierwert, zeigeDatum } from "@/model/datum";
import type { Datum, Familie, Stammbaum } from "@/model/typen";

const paarVon = (baum: Stammbaum, familie: Familie) => partnerIds(familie).flatMap((id) => baum.personen[id] ?? []);

/**
 * Einer der beiden ist verstorben, der andere lebt. Nach einer Scheidung endete die Ehe schon vorher. Gästen zeigt der
 * Link bei Lebenden keine Scheidung; das Zeichen könnte dort falsch sein und fehlt deshalb.
 */
export const istVerwitwet = (baum: Stammbaum, familie: Familie, gast = false): boolean => {
  const paar = paarVon(baum, familie);
  return !gast && paar.length === 2 && !ereignis(familie, "scheidung") && paar.filter(istVerstorben).length === 1;
};

/** „seit 1973“, aber „um 1900“ und „vor 1750“ ohne ein zweites Wort davor. */
const mitWort = (wort: string, datum: Datum) => (datum.art === "genau" ? `${wort} ${zeigeDatum(datum)}` : zeigeDatum(datum));

/** Durch wessen Tod die Verbindung endete. Fehlt, wenn beide leben oder nicht klar ist, wer zuerst starb. */
function todesende(baum: Stammbaum, familie: Familie): string | undefined {
  const tote = paarVon(baum, familie).filter(istVerstorben).map((p) => ({ p, datum: ereignis(p, "tod")?.datum }));
  if (tote.length === 2) {
    const [a, b] = tote.map(({ datum }) => (datum?.art === "genau" && datum.von ? datum.von : undefined));
    // Im selben Jahr zählt der Tag nur, wenn er bei beiden bekannt ist.
    if (!a || !b || (a.j === b.j && !(a.m && b.m && a.t && b.t)) || sortierwert(a) === sortierwert(b)) return undefined;
    if (sortierwert(a) > sortierwert(b)) tote.reverse();
  }
  const [erster] = tote;
  if (!erster) return undefined;
  const { p, datum } = erster;
  const wann = datum && (datum.art === "genau" && datum.von?.t ? ` am ${zeigeDatum(datum)}` : ` ${zeigeDatum(datum)}`);
  return `bis zum Tod von ${p.vorname || p.nachname || "einem der beiden"}${wann ?? ""}`;
}

/** Für das Schild an den Ringen: seit wann, wo und wie es geendet hat. Gäste erfahren nicht alles; „unbekannt“ wäre dort falsch. */
export function paartext(baum: Stammbaum, familie: Familie, gast = false): string {
  const [heirat, scheidung] = [ereignis(familie, "heirat"), ereignis(familie, "scheidung")];
  if (scheidung) {
    const wann = scheidung.datum ? `Geschieden ${zeigeDatum(scheidung.datum)}` : gast ? "Geschieden" : "Geschieden, Datum unbekannt";
    return heirat?.datum ? `${wann}, verheiratet ${mitWort("ab", heirat.datum)}` : wann;
  }
  const verstorben = paarVon(baum, familie).filter(istVerstorben).length;
  // Von einer Scheidung wissen Gäste bei Lebenden nichts, also auch nicht, ob die Ehe bis heute oder zum Tod dauerte.
  const offen = gast && verstorben < 2;
  const ende = offen ? undefined : todesende(baum, familie);
  const mitEnde = (text: string) => [text, ende].filter(Boolean).join(", ");
  if (!heirat) return istUnverheiratet(familie) ? "Nicht verheiratet" : "Keine Hochzeit eingetragen";
  if (!heirat.datum) return mitEnde(["Verheiratet", heirat.ort, !gast && "Datum unbekannt"].filter(Boolean).join(", "));
  // „seit“ passt nur, solange die Ehe besteht oder ihr Ende dabeisteht.
  const wann = !offen && (ende || !verstorben) ? mitWort("seit", heirat.datum) : zeigeDatum(heirat.datum);
  return mitEnde([`Verheiratet ${wann}`, heirat.ort].filter(Boolean).join(", "));
}
