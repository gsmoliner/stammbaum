import { alterText, ereignis, familienVon, istVerstorben, kinderVon, kurzName, lebtVielleicht, paarart, partnerIn, type Paarart } from "@/model/abfragen";
import { zeigeDatum } from "@/model/datum";
import type { Ereignis, Person, Stammbaum } from "@/model/typen";
import { ahnenname, verwandtschaft } from "@/model/verwandtschaft";

/** Ein Halt auf dem Lebensweg im Kopf der Personenseite. */
export interface Station {
  id: string;
  zeichen: "geburt" | "paar" | "tod" | "heute";
  titel: string;
  /** Hauptzeile; bei Paaren steht hier der Name von `person`. */
  wert: string;
  person?: Person;
  weiteres: string[];
}

const UNBEKANNT = "nicht bekannt";
/** Mehr Ehen machen den Kopf unübersichtlich; alle stehen unter „Familie“. */
const MEISTE_PAARE = 2;

const PAAR: Record<Paarart, Record<Person["geschlecht"], string>> = {
  ehe: { m: "Verheiratet mit", w: "Verheiratet mit", u: "Verheiratet mit" },
  getrennt: { m: "Früher verheiratet mit", w: "Früher verheiratet mit", u: "Früher verheiratet mit" },
  partner: { m: "Partner", w: "Partnerin", u: "Partner/in" },
  paar: { m: "Partner", w: "Partnerin", u: "Partner/in" },
};

function angabe(e: Ereignis | undefined): { wert: string; weiteres: string[] } {
  const wann = e?.datum && zeigeDatum(e.datum);
  // Ohne Datum ist der Ort das Einzige, was man weiß, und rückt in die Hauptzeile.
  return wann ? { wert: wann, weiteres: e.ort ? [e.ort] : [] } : { wert: e?.ort || UNBEKANNT, weiteres: [] };
}

/** Geburt, Partnerschaften, Tod oder heutiges Alter. Leer, wenn von alldem nichts eingetragen ist. */
export function lebensweg(baum: Stammbaum, person: Person, gast = false): Station[] {
  const paare = familienVon(baum, person).flatMap((familie): Station[] => {
    const partner = partnerIn(baum, familie, person);
    if (!partner) return [];
    const heirat = ereignis(familie, "heirat")?.datum;
    const kinder = kinderVon(baum, familie).length;
    return [{
      id: familie.id,
      zeichen: "paar",
      titel: PAAR[paarart(baum, familie, gast)][partner.geschlecht],
      wert: kurzName(partner),
      person: partner,
      weiteres: [...(heirat ? [zeigeDatum(heirat)] : []), ...(kinder ? [`${kinder}\u00A0${kinder === 1 ? "Kind" : "Kinder"}`] : [])],
    }];
  });
  const mehr = paare.length - MEISTE_PAARE;
  const gezeigt = paare.slice(0, MEISTE_PAARE);
  if (mehr > 0) gezeigt[MEISTE_PAARE - 1]!.weiteres.push(`und ${mehr} weitere, siehe „Familie“`);
  // Bei Lebenden zeigt der Familien-Link keine Lebensdaten; „nicht bekannt“ wäre dort falsch.
  if (person.lebt) return gezeigt;

  const [geburt, tod, begraebnis] = [ereignis(person, "geburt"), ereignis(person, "tod"), ereignis(person, "begraebnis")];
  const alter = alterText(person);
  const ende: Station[] = [];
  if (tod || begraebnis || istVerstorben(person)) {
    const e = tod && (tod.datum || tod.ort) ? tod : undefined;
    ende.push({
      id: "tod",
      zeichen: "tod",
      titel: !e && begraebnis ? "Begraben" : "Gestorben",
      ...angabe(e ?? begraebnis),
    });
    if (tod && alter) ende[0]!.weiteres.push(alter);
  } else if (alter && lebtVielleicht(person)) {
    ende.push({ id: "heute", zeichen: "heute", titel: "Heute", wert: alter, weiteres: [] });
  }
  const bekannt = !!(geburt?.datum || geburt?.ort);
  if (!bekannt && !gezeigt.length && !ende.length) return [];
  return [{ id: "geburt", zeichen: "geburt", titel: "Geboren", ...angabe(geburt) }, ...gezeigt, ...ende];
}

/** Ab hier liest „Urururur…“ niemand mehr. */
const ZU_VIELE_UR = /^ur(ur){5}/i;

/** Das Schildchen im Kopf: „Urgroßvater von Friedrich“. Fehlt, wenn die beiden nichts verbindet. */
export function schildchen(baum: Stammbaum, stamm: Person, person: Person): string | undefined {
  if (stamm.id === person.id) return "Stammperson";
  const v = verwandtschaft(baum, stamm, person);
  if (!v) return undefined;
  const wem = stamm.vorname || kurzName(stamm);
  if (v.name) {
    if (!ZU_VIELE_UR.test(v.name)) return `${v.name} von ${wem}`;
    const weit = v.weg.length - 1;
    // Nur Vorfahren haben keine gemeinsamen Vorfahren dazwischen und stehen im Weg lauter Eltern hinauf.
    return !v.ueber && v.name.match(/(vater|mutter|elternteil)$/) ? `${ahnenname([person], weit)} von ${wem}, ${weit} Generationen zurück` : `Weit verwandt mit ${wem}`;
  }
  return v.ehe ? `Durch Heirat mit ${wem} verwandt` : `Über mehrere Familien mit ${wem} verbunden`;
}
