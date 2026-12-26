import { ereignis, HOECHSTALTER, kinderVon, lebtVielleicht, sterbealter } from "@/model/abfragen";
import { heute, jahreZwischen } from "@/model/datum";
import type { Datum, Familie, Geschlecht, Person, Stammbaum } from "@/model/typen";

const PLAETZE = 3;
const NAMEN = 5;
/** Unter so vielen Kindern ist es keine Schar. */
const SCHAR = 3;
/** Ein Durchschnitt aus weniger Personen sagt nichts über ein Jahrhundert. */
const MINDESTENS = 3;

export interface Alt {
  person: Person;
  jahre: number;
  ungefaehr: boolean;
}

const aelteste = (liste: Alt[]): Alt[] =>
  liste.filter((a) => a.jahre <= HOECHSTALTER).sort((a, b) => b.jahre - a.jahre || a.person.id.localeCompare(b.person.id)).slice(0, PLAETZE);

/** Die ältesten Lebenden. Wessen Tod nicht eingetragen ist, gilt bis zum Höchstalter als lebend. */
export function aeltesteLebende(baum: Stammbaum, stichtag: Datum = heute()): Alt[] {
  return aelteste(Object.values(baum.personen).flatMap((person) => {
    const geburt = ereignis(person, "geburt")?.datum;
    const alter = geburt && lebtVielleicht(person, stichtag.von?.j) ? jahreZwischen(geburt, stichtag) : undefined;
    return alter ? [{ person, ...alter }] : [];
  }));
}

/** Wer von den Verstorbenen am ältesten wurde. */
export function laengsteLeben(baum: Stammbaum): Alt[] {
  return aelteste(Object.values(baum.personen).flatMap((person) => {
    const alter = sterbealter(person);
    return alter ? [{ person, ...alter }] : [];
  }));
}

export interface Namenszahl {
  name: string;
  anzahl: number;
}

/** Die häufigsten ersten Vornamen, nur solche, die es öfter gibt. */
export function haeufigsteVornamen(baum: Stammbaum, geschlecht: Geschlecht): Namenszahl[] {
  const zahl = new Map<string, number>();
  for (const p of Object.values(baum.personen)) {
    if (p.geschlecht !== geschlecht) continue;
    // Buchstaben und Bindestrich: „Johann (Hans)“ zählt zu Johann, „N.“ und „?“ sind keine Namen.
    const name = /^\p{L}[\p{L}\p{M}’'-]+(?![\p{L}.])/u.exec(p.vorname.normalize("NFC").trim())?.[0];
    if (!name || /^(nn|unbekannt\p{L}*)$/iu.test(name)) continue;
    zahl.set(name, (zahl.get(name) ?? 0) + 1);
  }
  return [...zahl]
    .map(([name, anzahl]) => ({ name, anzahl }))
    .filter((n) => n.anzahl > 1)
    .sort((a, b) => b.anzahl - a.anzahl || a.name.localeCompare(b.name, "de"))
    .slice(0, NAMEN);
}

export interface Jahrhundertalter {
  jahrhundert: number;
  /** Durchschnittliches Alter beim Tod. */
  schnitt: number;
  anzahl: number;
}

/**
 * Wie alt die Menschen wurden, nach dem Jahrhundert des Todes. Nach dem Jahrhundert der Geburt käme bei den jüngeren zu
 * wenig heraus: Wer noch lebt, fehlte in der Rechnung.
 */
export function alterJeJahrhundert(baum: Stammbaum): Jahrhundertalter[] {
  const alter = new Map<number, number[]>();
  for (const p of Object.values(baum.personen)) {
    const tod = ereignis(p, "tod")?.datum;
    const wert = sterbealter(p)?.jahre;
    if (wert === undefined || wert > HOECHSTALTER || !tod?.von || (tod.art !== "genau" && tod.art !== "um")) continue;
    const jahrhundert = Math.floor((tod.von.j - 1) / 100) + 1;
    alter.set(jahrhundert, [...(alter.get(jahrhundert) ?? []), wert]);
  }
  return [...alter]
    .filter(([, werte]) => werte.length >= MINDESTENS)
    .sort(([a], [b]) => a - b)
    .map(([jahrhundert, werte]) => ({ jahrhundert, schnitt: Math.round(werte.reduce((s, w) => s + w, 0) / werte.length), anzahl: werte.length }));
}

/** Familien mit den meisten Kindern. Halbgeschwister aus einer anderen Verbindung zählen dort. */
export function groessteGeschwisterscharen(baum: Stammbaum): { familie: Familie; kinder: Person[] }[] {
  return Object.values(baum.familien)
    .map((familie) => ({ familie, kinder: kinderVon(baum, familie) }))
    .filter((f) => f.kinder.length >= SCHAR)
    .sort((a, b) => b.kinder.length - a.kinder.length || a.familie.id.localeCompare(b.familie.id))
    .slice(0, PLAETZE);
}
