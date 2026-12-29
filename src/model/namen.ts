import { vulgozusatz } from "@/model/abfragen";
import { zeigeDatum, sortierwert } from "@/model/datum";
import type { Familie, Namensaenderung, NamensAnlass, Person } from "@/model/typen";

/**
 * Namen im Lauf des Lebens. `nachname` bleibt, was im Stammbaum groß steht, in der Regel der Geburtsname. Was später
 * dazukam, steht in `namen`; Freies wie „geb. Beispiel“ weiterhin in
 * `weitereNamen`, der Hofname in `vulgoname`.
 */
export const ANLAESSE: Record<NamensAnlass, string> = {
  heirat: "Hochzeit",
  scheidung: "Scheidung",
  adoption: "Adoption",
  amtlich: "Amtliche Änderung",
  schreibweise: "Andere Schreibweise",
};

/** Ohne Hofnamen und Zusätze: „Muster vlg. Hofbauer“ → „Muster“. */
export const ohneZusatz = (name: string) => name.replace(/[,(/].*$/, "").replace(/\s+(vlg|vulgo|genannt|gen|geb|verh|verw)\b.*$/i, "").trim();

const GEBOREN = /^geb\.?\s+(.+)$/i;
export const istGeburtsname = (weiterer: string) => GEBOREN.test(weiterer);

/** Der Name nach der letzten Änderung; ohne vergleichbares Datum gilt die Reihenfolge der Liste. */
export function spaetererName(p: Pick<Person, "namen">): string | undefined {
  let letzte: Namensaenderung | undefined;
  for (const n of p.namen ?? []) {
    if (n.anlass === "schreibweise") continue;
    const [alt, neu] = [letzte?.datum?.von, n.datum?.von];
    if (!alt || !neu || sortierwert(neu) >= sortierwert(alt)) letzte = n;
  }
  return letzte?.name;
}

/** Ausdrücklich eingetragen, oder der Name im Stammbaum, wenn danach ein anderer kam. */
export function geburtsname(p: Person): string | undefined {
  const genannt = p.weitereNamen?.map((n) => GEBOREN.exec(n)?.[1]).find(Boolean);
  if (genannt) return genannt;
  // Ist auch der Name im Stammbaum durch eine Änderung entstanden, bleibt offen, wie die Person geboren wurde.
  const geaendert = (p.namen ?? []).filter((n) => n.anlass !== "schreibweise");
  return p.nachname && geaendert.length && geaendert.every((n) => n.name !== p.nachname) ? p.nachname : undefined;
}

/** „Anna Beispiel, geb. Muster“ für Personenkarte und Buch (geschützter Abstand, damit „geb.“ nicht allein am Zeilenende steht); ohne Namensänderung der Name wie im Stammbaum. */
export function nameMitGeburtsname(p: Person): string {
  const spaeter = spaetererName(p);
  const geboren = geburtsname(p);
  const name = [p.titel, p.vorname, spaeter ?? p.nachname, vulgozusatz(p)].filter(Boolean).join(" ") || "Ohne Namen";
  return spaeter && geboren && geboren !== spaeter ? `${name}, geb.\u00A0${geboren}` : name;
}

const schreibweisen = (p: Person) => (p.namen ?? []).filter((n) => n.anlass === "schreibweise").map((n) => `auch ${n.name}`);

/** Zeile unter `nameMitGeburtsname`; was dort schon steht, nicht noch einmal. */
export function beinamen(p: Person): string[] {
  const weitere = spaetererName(p) ? (p.weitereNamen ?? []).filter((n) => !istGeburtsname(n)) : (p.weitereNamen ?? []);
  return [...(p.rufname ? [`genannt ${p.rufname}`] : []), ...schreibweisen(p), ...weitere];
}

/** Zusatz in Listen und im Baum, wo der Name im Stammbaum steht. */
export function andereNamen(p: Person): string[] {
  const spaeter = spaetererName(p);
  return [...(spaeter && spaeter !== p.nachname ? [`später ${spaeter}`] : []), ...schreibweisen(p), ...(p.weitereNamen ?? [])];
}

/** Unter dem Namen in Suche und Listen: Rufname und ein weiterer Name. Sonst bliebe unklar, warum „Sepp“ einen Josef findet. */
export function namenszusatz(p: Person): string | undefined {
  const rufname = p.rufname && !p.vorname.split(/[\s-]+/).includes(p.rufname) ? `genannt ${p.rufname}` : undefined;
  return [rufname, andereNamen(p)[0]].filter(Boolean).join(" · ") || undefined;
}

/** Alle Namen für Suche und Vergleich. */
export const alleNachnamen = (p: Person): string[] => [p.nachname, ...(p.namen ?? []).map((n) => n.name), ...(p.weitereNamen ?? []), ...(p.vulgoname ? [p.vulgoname] : [])];

/** „Heirat 1948“; leer, wenn nichts davon bekannt ist. */
export const anlassText = (n: Namensaenderung): string => [n.anlass && ANLAESSE[n.anlass], n.datum && zeigeDatum(n.datum)].filter(Boolean).join(" · ");

/** „Beispiel (Heirat · 1948)“. */
export const namenstext = (n: Namensaenderung | undefined): string => (n ? [n.name, anlassText(n) && `(${anlassText(n)})`].filter(Boolean).join(" ") : "");

/** Alle Stationen zum Nachlesen, zuerst der Geburtsname; leer ohne Namensänderung. */
export function namensfolge(p: Person): { id: string; name: string; dazu: string }[] {
  if (!p.namen?.length) return [];
  const geboren = geburtsname(p);
  const alle = p.namen.map((n) => ({ id: n.id, name: n.name, dazu: anlassText(n) }));
  const vorher = geboren ? [{ id: "geburt", name: geboren, dazu: "Geburtsname" }] : [];
  // Der Name im Stammbaum fehlt sonst, wenn er weder Geburtsname noch eine Station ist.
  if (p.nachname && p.nachname !== geboren && !alle.some((n) => n.name === p.nachname)) vorher.push({ id: "stammbaum", name: p.nachname, dazu: "Name im Stammbaum" });
  return [...vorher, ...alle];
}

export interface Namenswahl {
  wert: string;
  text: string;
  /** Fehlt, wenn nichts einzutragen ist. */
  name?: string;
}

export type NameBisher = Pick<Person, "nachname" | "namen">;

/** Was nach der Heirat in Frage kommt. Eine Vermutung stellt die App nicht an. */
export function wahlNachHeirat(p: NameBisher, partner: NameBisher): Namenswahl[] {
  const eigener = ohneZusatz(spaetererName(p) ?? p.nachname);
  const anderer = ohneZusatz(spaetererName(partner) ?? partner.nachname);
  const verschieden = anderer && anderer !== eigener;
  return [
    ...(eigener ? [{ wert: "gleich", text: `Wie bisher: ${eigener}` }] : []),
    ...(verschieden ? [{ wert: "partner", text: anderer, name: anderer }] : []),
    ...(verschieden && eigener
      ? [`${eigener}-${anderer}`, `${anderer}-${eigener}`].map((name, i) => ({ wert: `doppelt${i}`, text: name, name }))
      : []),
    { wert: "unbekannt", text: "Nicht bekannt" },
  ];
}

/** Trägt den Namen nach einer Heirat ein, außer er steht schon so da. */
export function mitHeiratsnamen(p: Person, neu: Namensaenderung): Person {
  if (p.namen?.some((n) => n.anlass === "heirat" && n.name === neu.name)) return p;
  return { ...p, namen: [...(p.namen ?? []), neu] };
}

/** Was nach der Scheidung in Frage kommt. Leer, wenn die Person ihren Namen mit der Heirat behalten hat. */
export function wahlNachScheidung(p: NameBisher): Namenswahl[] {
  const jetzt = spaetererName(p);
  if (!jetzt || !p.namen?.some((n) => n.anlass === "heirat" && n.name === jetzt)) return [];
  const frueher = [...new Set([p.nachname, ...p.namen.filter((n) => n.anlass !== "schreibweise").map((n) => n.name)].map(ohneZusatz))].filter((n) => n && n !== jetzt);
  return [
    { wert: "gleich", text: `Weiter ${jetzt}` },
    ...frueher.map((name) => ({ wert: `wieder ${name}`, text: `Wieder ${name}`, name })),
    { wert: "unbekannt", text: "Nicht bekannt" },
  ];
}

export const mitScheidungsnamen = (p: Person, neu: Namensaenderung): Person => ({ ...p, namen: [...(p.namen ?? []), neu] });

/** Ob die Person etwas mit jemandem verbindet, für den `trifftZu` gilt; dann verrät ein Hochzeitsdatum auch über den etwas. */
export const verbundenMit = (p: Person, familien: Record<string, Familie>, trifftZu: (id: string) => boolean): boolean =>
  p.familienIds.some((id) => [familien[id]?.partner1Id, familien[id]?.partner2Id].some((x) => x !== undefined && x !== p.id && trifftZu(x)));
