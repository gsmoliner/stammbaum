import { ereignis, HOECHSTALTER, istVerstorben, kinderVon, lebtVielleicht, nachkommenIds, sterbealter } from "@/model/abfragen";
import { heute, jahreZwischen } from "@/model/datum";
import { ortsname } from "@/model/herkunft";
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

/** Nur, was es öfter gibt, das Häufigste zuerst. */
function haeufigste(namen: (string | undefined)[]): Namenszahl[] {
  const zahl = new Map<string, number>();
  for (const name of namen) if (name) zahl.set(name, (zahl.get(name) ?? 0) + 1);
  return [...zahl]
    .map(([name, anzahl]) => ({ name, anzahl }))
    .filter((n) => n.anzahl > 1)
    .sort((a, b) => b.anzahl - a.anzahl || a.name.localeCompare(b.name, "de"))
    .slice(0, NAMEN);
}

const PLATZHALTER = /^(nn|unbek\p{L}*)$/iu;

/** Die häufigsten ersten Vornamen. */
export function haeufigsteVornamen(baum: Stammbaum, geschlecht: Geschlecht): Namenszahl[] {
  return haeufigste(Object.values(baum.personen).filter((p) => p.geschlecht === geschlecht).map((p) => {
    // Buchstaben und Bindestrich: „Johann (Hans)“ zählt zu Johann, „N.“ und „?“ sind keine Namen.
    const name = /^\p{L}[\p{L}\p{M}’'-]+(?![\p{L}.])/u.exec(p.vorname.normalize("NFC").trim())?.[0];
    return name && !PLATZHALTER.test(name) ? name : undefined;
  }));
}

/** Die häufigsten Nachnamen, wie sie in den Kästchen stehen. Schreibweisen zählen getrennt. */
export function haeufigsteNachnamen(baum: Stammbaum): Namenszahl[] {
  return haeufigste(Object.values(baum.personen).map((p) => {
    const name = p.nachname.normalize("NFC").trim();
    return /^\p{L}[\p{L}\p{M}]/u.test(name) && !PLATZHALTER.test(name) ? name : undefined;
  }));
}

/** Die häufigsten Geburtsorte, ohne Hausnummer und Land. */
export function haeufigsteGeburtsorte(baum: Stammbaum): Namenszahl[] {
  return haeufigste(Object.values(baum.personen).map((p) => ortsname(ereignis(p, "geburt")?.ort ?? "")).map((ort) => (/\p{L}{2}/u.test(ort) && !PLATZHALTER.test(ort) ? ort : undefined)));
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

export interface Ehe {
  familie: Familie;
  jahre: number;
  ungefaehr: boolean;
  /** Beide leben noch, soweit eingetragen. */
  besteht: boolean;
}

/** Die längsten Ehen, bis zum ersten Todesfall oder bis heute. Geschiedene fehlen: Bis wann sie zusammen waren, ist selten bekannt. */
export function laengsteEhen(baum: Stammbaum, stichtag: Datum = heute()): Ehe[] {
  return Object.values(baum.familien).flatMap((familie): Ehe[] => {
    const heirat = ereignis(familie, "heirat")?.datum;
    const paar = paarVon(baum, familie);
    if (!heirat || !paar || ereignis(familie, "scheidung")) return [];
    const besteht = paar.every((p) => lebtVielleicht(p, stichtag.von?.j));
    // Ist von einem nur bekannt, dass er tot ist, lässt sich das Ende nicht sagen.
    const enden = besteht ? [stichtag] : paar.filter(istVerstorben).map((p) => ereignis(p, "tod")?.datum);
    const dauern = enden.map((ende) => ende && jahreZwischen(heirat, ende));
    if (!dauern.length || dauern.some((d) => !d)) return [];
    const kuerzeste = (dauern as NonNullable<(typeof dauern)[number]>[]).sort((a, b) => a.jahre - b.jahre)[0]!;
    return kuerzeste.jahre >= 1 && kuerzeste.jahre <= LAENGSTE_EHE ? [{ familie, ...kuerzeste, besteht }] : [];
  }).sort((a, b) => b.jahre - a.jahre || a.familie.id.localeCompare(b.familie.id)).slice(0, PLAETZE);
}

/** Darüber ist es fast sicher ein Tippfehler oder ein nicht eingetragener Todestag. */
const LAENGSTE_EHE = 85;
/** Darunter ist es bei Hochzeiten und Eltern fast sicher ein Tippfehler. */
const MINDESTALTER = 14;
/** Älter wird kaum jemand Vater. */
const AELTESTER_VATER = 80;

function paarVon(baum: Stammbaum, { partner1Id, partner2Id }: Familie): [Person, Person] | undefined {
  const [a, b] = [baum.personen[partner1Id ?? ""], baum.personen[partner2Id ?? ""]];
  return a && b && [a, b];
}

const ABSCHNITTE = [
  { name: "Vor 1850", bis: 1850 },
  { name: "1850 bis 1899", bis: 1900 },
  { name: "1900 bis 1949", bis: 1950 },
  { name: "1950 bis 1999", bis: 2000 },
  { name: "Seit 2000", bis: Infinity },
];

export interface Hochzeitsalter {
  zeit: string;
  /** Durchschnittliches Alter; fehlt, wenn zu wenige bekannt sind. */
  frauen?: number;
  maenner?: number;
  /** Aus so vielen Hochzeiten. */
  anzahl: number;
}

/** Wie alt Frauen und Männer bei der Hochzeit waren, nach der Zeit der Hochzeit. */
export function alterBeiHochzeit(baum: Stammbaum): Hochzeitsalter[] {
  const gesammelt = ABSCHNITTE.map((a) => ({ ...a, w: [] as number[], m: [] as number[], familien: { w: new Set<string>(), m: new Set<string>() } }));
  for (const familie of Object.values(baum.familien)) {
    const heirat = ereignis(familie, "heirat")?.datum;
    if (!heirat?.von) continue;
    const abschnitt = gesammelt.find((a) => heirat.von!.j < a.bis)!;
    for (const id of [familie.partner1Id, familie.partner2Id]) {
      const person = baum.personen[id ?? ""];
      const geburt = person && ereignis(person, "geburt")?.datum;
      const jahre = geburt && jahreZwischen(geburt, heirat)?.jahre;
      if (!person || person.geschlecht === "u" || jahre === undefined || jahre < MINDESTALTER || jahre > HOECHSTALTER) continue;
      abschnitt[person.geschlecht].push(jahre);
      abschnitt.familien[person.geschlecht].add(familie.id);
    }
  }
  const schnitt = (werte: number[]) => (werte.length >= MINDESTENS ? Math.round(werte.reduce((s, w) => s + w, 0) / werte.length) : undefined);
  return gesammelt
    .map(({ name, w, m, familien }) => ({
      zeit: name, frauen: schnitt(w), maenner: schnitt(m),
      anzahl: new Set([...(w.length >= MINDESTENS ? familien.w : []), ...(m.length >= MINDESTENS ? familien.m : [])]).size,
    }))
    .filter((a) => a.frauen !== undefined || a.maenner !== undefined);
}

/**
 * Von wem die meisten im Stammbaum abstammen. Wessen Nachkommen alle schon bei einem Genannten zählen, steht nicht noch
 * einmal da: Sonst wäre die Liste eine einzige Linie, Generation für Generation samt den Angeheirateten.
 */
export function meisteNachkommen(baum: Stammbaum): { personen: Person[]; anzahl: number }[] {
  const alle = Object.values(baum.personen)
    .map((person) => ({ person, nachkommen: nachkommenIds(baum, person.id) }))
    .filter((x) => x.nachkommen.size >= SCHAR)
    .sort((a, b) => b.nachkommen.size - a.nachkommen.size || a.person.id.localeCompare(b.person.id));
  const liste: { personen: Person[]; anzahl: number }[] = [];
  const gezaehlt = new Set<string>();
  for (const { person, nachkommen } of alle) {
    if (liste.length === PLAETZE) break;
    if ([...nachkommen].every((id) => gezaehlt.has(id))) continue;
    const partner = person.familienIds.flatMap((id) => paarVon(baum, baum.familien[id] ?? ({} as Familie)) ?? []).filter((p) => p.id !== person.id);
    const gleichauf = partner.filter((p) => alle.find((x) => x.person.id === p.id)?.nachkommen.size === nachkommen.size);
    liste.push({ personen: [person, ...gleichauf], anzahl: nachkommen.size });
    for (const id of nachkommen) gezaehlt.add(id);
  }
  return liste;
}

/** Geburtstage je Monat, Jänner zuerst; leer, wenn es zu wenige sind. */
export function geburtstageJeMonat(baum: Stammbaum): number[] {
  const monate = Array<number>(12).fill(0);
  for (const { m } of geburtstage(baum)) monate[m - 1]!++;
  return monate.reduce((s, n) => s + n, 0) >= MINDESTENS ? monate : [];
}

/** Tage, an denen die meisten Geburtstag haben. Sind es viele gleichauf, ist keiner davon besonders. */
export function haeufigsteGeburtstage(baum: Stammbaum): { m: number; t: number; personen: Person[] }[] {
  const tage = new Map<string, { m: number; t: number; personen: Person[] }>();
  for (const { person, m, t } of geburtstage(baum)) {
    if (!t) continue;
    const tag = tage.get(`${m}.${t}`) ?? { m, t, personen: [] };
    tag.personen.push(person);
    tage.set(`${m}.${t}`, tag);
  }
  const meiste = Math.max(0, ...[...tage.values()].map((x) => x.personen.length));
  const vorne = [...tage.values()].filter((x) => x.personen.length === meiste);
  return meiste > 1 && vorne.length < PLAETZE ? vorne.sort((a, b) => a.m - b.m || a.t - b.t) : [];
}

function geburtstage(baum: Stammbaum): { person: Person; m: number; t?: number }[] {
  return Object.values(baum.personen).flatMap((person) => {
    const datum = ereignis(person, "geburt")?.datum;
    return datum?.art === "genau" && datum.von?.m ? [{ person, m: datum.von.m, t: datum.von.t }] : [];
  });
}

export interface Rekorde {
  altersunterschied?: { familie: Familie; jahre: number; ungefaehr: boolean };
  vater?: { person: Person; kind: Person; jahre: number; ungefaehr: boolean };
  /** Kinder derselben Eltern mit demselben Geburtstag. */
  mehrlinge: Person[][];
}

export function rekorde(baum: Stammbaum): Rekorde {
  const ergebnis: Rekorde = { mehrlinge: [] };
  for (const familie of Object.values(baum.familien)) {
    const paar = paarVon(baum, familie);
    const [a, b] = (paar ?? []).map((p) => ereignis(p, "geburt")?.datum);
    if (a?.von && b?.von) {
      const [frueher, spaeter] = a.von.j <= b.von.j ? [a, b] : [b, a];
      const abstand = jahreZwischen(frueher, spaeter);
      if (abstand && abstand.jahre >= 1 && abstand.jahre < HOECHSTALTER / 2 && abstand.jahre > (ergebnis.altersunterschied?.jahre ?? 0)) ergebnis.altersunterschied = { familie, ...abstand };
    }
    const tage = new Map<string, Person[]>();
    for (const kind of kinderVon(baum, familie)) {
      const geburt = ereignis(kind, "geburt")?.datum;
      if (!geburt) continue;
      if (geburt.art === "genau" && geburt.von?.t) {
        const tag = `${geburt.von.j}.${geburt.von.m}.${geburt.von.t}`;
        tage.set(tag, [...(tage.get(tag) ?? []), kind]);
      }
      for (const id of [familie.partner1Id, familie.partner2Id]) {
        const person = baum.personen[id ?? ""];
        const eigene = person?.geschlecht === "m" ? ereignis(person, "geburt")?.datum : undefined;
        const alter = eigene && jahreZwischen(eigene, geburt);
        if (person && alter && alter.jahre >= MINDESTALTER && alter.jahre <= AELTESTER_VATER && alter.jahre > (ergebnis.vater?.jahre ?? 0)) ergebnis.vater = { person, kind, ...alter };
      }
    }
    ergebnis.mehrlinge.push(...[...tage.values()].filter((k) => k.length > 1));
  }
  return ergebnis;
}
