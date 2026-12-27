import { alleElternVon, alleKinderVon, ereignis, familienVon, lebtVielleicht, partnerIds, partnerIn } from "@/model/abfragen";
import { MONATE } from "@/model/datum";
import { ohneZusatz, spaetererName } from "@/model/namen";
import type { Datum, Person, Stammbaum, Tag } from "@/model/typen";

export type Kalenderart = "geburt" | "heirat" | "tod";

export interface Kalendertag {
  id: string;
  art: Kalenderart;
  /** Bei einem Hochzeitstag das Paar. */
  personen: Person[];
  j: number;
  m: number;
  t: number;
}

const ganzerTag = (datum: Datum | undefined): Required<Tag> | undefined => {
  const { j, m, t } = datum?.art === "genau" && datum.von ? datum.von : {};
  return j && m && t ? { j, m, t } : undefined;
};

/**
 * Was in den Kalender kommt: Geburtstage Lebender, auf Wunsch Hochzeitstage von Paaren, die beide leben und nicht
 * geschieden sind, und Todestage. Nur vollständige, genaue Daten. `nur` begrenzt auf bestimmte Personen.
 */
export function kalendertage(baum: Stammbaum, arten: ReadonlySet<Kalenderart>, nur?: ReadonlySet<string>): Kalendertag[] {
  const drin = (p: Person) => !nur || nur.has(p.id);
  const tage: Kalendertag[] = [];
  const nimm = (id: string, art: Kalenderart, personen: Person[], datum: Datum | undefined) => {
    const tag = ganzerTag(datum);
    if (tag) tage.push({ id: `${id}-${art}`, art, personen, ...tag });
  };
  for (const p of Object.values(baum.personen).filter(drin)) {
    if (arten.has("geburt") && lebtVielleicht(p)) nimm(p.id, "geburt", [p], ereignis(p, "geburt")?.datum);
    if (arten.has("tod")) nimm(p.id, "tod", [p], ereignis(p, "tod")?.datum);
  }
  if (arten.has("heirat")) {
    for (const f of Object.values(baum.familien)) {
      const paar = partnerIds(f).flatMap((id) => baum.personen[id] ?? []);
      if (paar.length < 2 || !paar.some(drin) || !paar.every((p) => lebtVielleicht(p)) || ereignis(f, "scheidung")) continue;
      nimm(f.id, "heirat", paar, ereignis(f, "heirat")?.datum);
    }
  }
  return tage.sort((a, b) => a.m - b.m || a.t - b.t || kalendername(a).localeCompare(kalendername(b), "de"));
}

/** Lebende, deren Geburtstag nicht vollständig eingetragen ist. */
export const ohneGeburtstag = (baum: Stammbaum, nur?: ReadonlySet<string>): Person[] =>
  Object.values(baum.personen).filter((p) => (!nur || nur.has(p.id)) && lebtVielleicht(p) && !ganzerTag(ereignis(p, "geburt")?.datum));

/** So viele Schritte hinauf und hinunter: Cousins sind 4 entfernt (zwei hinauf, zwei hinunter). */
const NAHE = 4;
/** Bei der Familie des Partners: Eltern, Geschwister, Kinder. */
const NAHE_PARTNER = 2;

/** Nahe Verwandte samt Partnern, dazu die engste Familie des eigenen Partners. */
export function naheVerwandte(baum: Stammbaum, person: Person): Set<string> {
  const nahe = new Set<string>();
  const partner = (p: Person) => familienVon(baum, p).flatMap((f) => (ereignis(f, "scheidung") ? [] : (partnerIn(baum, f, p) ?? [])));
  blutsverwandte(baum, person, NAHE, nahe);
  for (const p of partner(person)) blutsverwandte(baum, p, NAHE_PARTNER, nahe);
  for (const id of [...nahe]) partner(baum.personen[id]!).forEach((p) => nahe.add(p.id));
  return nahe;
}

function blutsverwandte(baum: Stammbaum, start: Person, schritte: number, gefunden: Set<string>) {
  const hinunter = (p: Person, rest: number) => {
    gefunden.add(p.id);
    if (rest) familienVon(baum, p).flatMap((f) => alleKinderVon(baum, f)).forEach((k) => hinunter(k, rest - 1));
  };
  const hinauf = (p: Person, rest: number) => {
    hinunter(p, rest);
    if (rest) alleElternVon(baum, p).forEach((e) => hinauf(e, rest - 1));
  };
  hinauf(start, schritte);
}

/** So, wie man jemanden heute nennt: mit dem Namen nach der Heirat und ohne Hofnamen. */
const nachname = (p: Person) => ohneZusatz(spaetererName(p) ?? p.nachname);
const ganzerName = (p: Person) => [p.vorname, nachname(p)].filter(Boolean).join(" ") || "Ohne Namen";

/** „Maria Muster“, bei Paaren „Friedrich und Ingrid Muster“. */
export function kalendername({ personen }: Pick<Kalendertag, "personen">): string {
  const [a, b] = personen;
  if (a && b && a.vorname && b.vorname && nachname(a) === nachname(b)) return `${a.vorname} und ${ganzerName(b)}`;
  return personen.map(ganzerName).join(" und ");
}

const istSchaltjahr = (jahr: number) => new Date(Date.UTC(jahr, 1, 29)).getUTCMonth() === 1;
const amSchalttag = ({ m, t }: Kalendertag) => m === 2 && t === 29;

/** Der Tag in diesem Jahr. Der 29. Februar rückt wie auf der Startseite in anderen Jahren auf den 1. März. */
export const tagImJahr = (tag: Kalendertag, jahr: number): { m: number; t: number } =>
  amSchalttag(tag) && !istSchaltjahr(jahr) ? { m: 3, t: 1 } : { m: tag.m, t: tag.t };

/** „wird 70“, „40. Hochzeitstag“, „12. Todestag“. */
export function anlassImJahr({ art, j }: Kalendertag, jahr: number): string {
  if (art === "geburt") return `wird ${jahr - j}`;
  return `${jahr - j}. ${art === "heirat" ? "Hochzeitstag" : "Todestag"}`;
}

/** „Maria Muster wird 70“ für das Kalenderblatt. */
export const eintragstext = (tag: Kalendertag, jahr: number): string =>
  tag.art === "geburt" ? `${kalendername(tag)} ${anlassImJahr(tag, jahr)}` : `${anlassImJahr(tag, jahr)} ${kalendername(tag)}`;

/** Runde Zahlen, die man feiert: ganze Zehner, 25 und ab 75 auch die halben. Todestage nie. */
export function istRund({ art, j }: Kalendertag, jahr: number): boolean {
  const n = jahr - j;
  return art !== "tod" && n > 0 && (n % 10 === 0 || n === 25 || (n >= 75 && n % 5 === 0));
}

export const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

export interface Kalenderblatt {
  monat: number;
  /** Wochen von Montag bis Sonntag; außerhalb des Monats leer. */
  wochen: ({ t: number; tage: Kalendertag[] } | undefined)[][];
}

export function monatsblatt(tage: Kalendertag[], jahr: number, monat: number): Kalenderblatt {
  const hier = tage.filter((tag) => tag.j < jahr && tagImJahr(tag, jahr).m === monat);
  const anzahl = new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
  // Der Sonntag ist 0, soll aber hinten stehen.
  const davor = (new Date(Date.UTC(jahr, monat - 1, 1)).getUTCDay() + 6) % 7;
  const wochen = Array.from({ length: Math.ceil((davor + anzahl) / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const t = w * 7 + d - davor + 1;
      return t < 1 || t > anzahl ? undefined : { t, tage: hier.filter((tag) => tagImJahr(tag, jahr).t === t) };
    }),
  );
  return { monat, wochen };
}

/** Zwölf Monatsblätter mit allen Einträgen dieses Jahres. */
export const kalenderblaetter = (tage: Kalendertag[], jahr: number): Kalenderblatt[] => MONATE.map((_, i) => monatsblatt(tage, jahr, i + 1));

export interface Monatsliste {
  monat: number;
  eintraege: { t: number; tag: Kalendertag }[];
}

/** Alle Einträge eines Jahres, je Monat eine Liste; auch leere Monate sind dabei. */
export const jahresuebersicht = (tage: Kalendertag[], jahr: number): Monatsliste[] =>
  kalenderblaetter(tage, jahr).map(({ monat, wochen }) => ({ monat, eintraege: wochen.flat().flatMap((feld) => feld?.tage.map((tag) => ({ t: feld.t, tag })) ?? []) }));

/** „Maria Muster (70)“, bei anderen Anlässen „Maria Muster (12. Todestag)“; geschützter Abstand im Anlass. */
export const jahrestext = (tag: Kalendertag, jahr: number): string =>
  `${kalendername(tag)} (${tag.art === "geburt" ? jahr - tag.j : anlassImJahr(tag, jahr).replace(" ", "\u00A0")})`;

/** Jeder Eintrag einmal, der nächste zuerst, heute eingeschlossen. */
export function naechste(tage: Kalendertag[], jetzt = new Date()): { tag: Kalendertag; wann: Date; inTagen: number }[] {
  // Mit UTC rechnen, sonst verschiebt die Zeitumstellung einen Tag.
  const heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  return tage
    .map((tag) => {
      const am = (jahr: number) => {
        const { m, t } = tagImJahr(tag, jahr);
        return Date.UTC(jahr, m - 1, t);
      };
      const heuer = Math.max(jetzt.getFullYear(), tag.j + 1);
      const wann = am(heuer) >= heute ? am(heuer) : am(heuer + 1);
      return { tag, wann: new Date(wann), inTagen: (wann - heute) / 86_400_000 };
    })
    .sort((a, b) => a.inTagen - b.inTagen);
}

const zwei = (n: number) => String(n).padStart(2, "0");
const alsDatum = (d: Date) => `${d.getUTCFullYear()}${zwei(d.getUTCMonth() + 1)}${zwei(d.getUTCDate())}`;
const maskiere = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Zeilen dürfen höchstens 75 Bytes lang sein; die Fortsetzung beginnt mit einem Leerzeichen. */
function falte(zeile: string): string {
  const bytes = new TextEncoder();
  let ergebnis = "";
  let laenge = 0;
  for (const zeichen of zeile) {
    const dazu = bytes.encode(zeichen).length;
    if (laenge + dazu > 75) {
      ergebnis += "\r\n ";
      laenge = 1;
    }
    ergebnis += zeichen;
    laenge += dazu;
  }
  return ergebnis;
}

const TITEL: Record<Kalenderart, string> = { geburt: "Geburtstag", heirat: "Hochzeitstag", tod: "Todestag" };
const HERKUNFT: Record<Kalenderart, string> = { geburt: "Geboren", heirat: "Geheiratet", tod: "Gestorben" };

/** Kalenderdatei (iCalendar, RFC 5545) mit jährlich wiederkehrenden, ganztägigen Einträgen. */
export function kalenderdatei(tage: Kalendertag[], erinnern: boolean, jetzt = new Date()): string {
  const stempel = `${jetzt.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
  const eintrag = (tag: Kalendertag, jahr: number, alle: number, uid: string) => {
    const { m, t } = tagImJahr(tag, jahr);
    const titel = `${TITEL[tag.art]} ${kalendername(tag)} (${tag.j})`;
    return [
      "BEGIN:VEVENT",
      `UID:${uid}@stammbaum`,
      `DTSTAMP:${stempel}`,
      `DTSTART;VALUE=DATE:${alsDatum(new Date(Date.UTC(jahr, m - 1, t)))}`,
      `DTEND;VALUE=DATE:${alsDatum(new Date(Date.UTC(jahr, m - 1, t + 1)))}`,
      `RRULE:FREQ=YEARLY${alle > 1 ? `;INTERVAL=${alle}` : ""}`,
      `SUMMARY:${maskiere(titel)}`,
      `DESCRIPTION:${maskiere(`${HERKUNFT[tag.art]} am ${tag.t}. ${MONATE[tag.m - 1]} ${tag.j}`)}`,
      // Sonst gälte man den ganzen Tag als beschäftigt.
      "TRANSP:TRANSPARENT",
      // 15 Stunden vor Mitternacht: am Vortag um 9 Uhr.
      ...(erinnern ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${maskiere(`Morgen: ${titel}`)}`, "TRIGGER:-PT15H", "END:VALARM"] : []),
      "END:VEVENT",
    ];
  };
  const eintraege = tage.flatMap((tag) => {
    // Ab heuer statt ab dem Ursprungsjahr: Manche Kalender kommen mit sehr alten Daten nicht zurecht.
    const beginn = Math.max(jetzt.getFullYear(), tag.j + 1);
    if (!amSchalttag(tag)) return eintrag(tag, beginn, 1, tag.id);
    // „Jedes Jahr am 29. Februar“ käme nur in Schaltjahren. Vier Reihen im Abstand von vier Jahren versteht jeder Kalender.
    return [0, 1, 2, 3].flatMap((i) => eintrag(tag, beginn + i, 4, `${tag.id}-${(beginn + i) % 4}`));
  });
  const zeilen = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Stammbaum//Geburtstagskalender//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Geburtstage", ...eintraege, "END:VCALENDAR"];
  return zeilen.map(falte).join("\r\n") + "\r\n";
}
