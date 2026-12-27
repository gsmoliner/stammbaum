import { elternVon, ereignis } from "@/model/abfragen";
import type { Geschlecht, Person, Stammbaum } from "@/model/typen";

/**
 * Schreibweisen und alte oder slowenische Formen, die denselben Namen meinen. Bewusst nur eindeutige: Kosenamen, die zu
 * mehreren Namen gehören können, und eigene Namen wie Johanna bleiben für sich.
 */
const GLEICH: string[][] = [
  ["Johann", "Johannes", "Joannes", "Johan", "Joann", "Hans", "Janez", "Ivan"],
  ["Josef", "Joseph", "Josephus", "Jožef", "Jozef"],
  ["Matthias", "Mathias", "Matija"],
  ["Philipp", "Filipp", "Philip", "Filip", "Philippus", "Philipus"],
  ["Jakob", "Jacob", "Jacobus", "Jacobi", "Jakobus"],
  ["Anton", "Antonius"],
  ["Alois", "Aloisius", "Alojz"],
  ["Anna", "Ana"],
  ["Maria", "Marija"],
  ["Agnes", "Agnetis"],
  ["Katharina", "Catharina", "Katarina"],
  ["Margarete", "Margaretha", "Margareta", "Margarethe"],
  ["Lukas", "Lucas"],
  ["Magdalena", "Magdalene"],
  ["Helena", "Helene"],
  ["Christine", "Christina"],
  ["Michael", "Miha"],
  ["Franz", "Franc", "Franciscus"],
  ["Georg", "Georgius"],
  ["Stefan", "Stephan", "Stephanus"],
  ["Andreas", "Andrej"],
  ["Florian", "Florianus"],
  ["Emily", "Emely"],
  ["René", "Rene"],
  ["Jutta", "Juta"],
  ["Elisabeth", "Elisabetha"],
  ["Theresia", "Theresa", "Therese"],
];
const HAUPTFORM = new Map(GLEICH.flatMap((formen) => formen.map((f) => [f.toLocaleLowerCase("de"), formen[0]!])));
/** Namen mit vielen Endungen in alten Büchern. */
const MUSTER: [RegExp, string][] = [
  [/^matt?h(ä|ae|e|o)/iu, "Matthäus"],
  [/^gertra?ud/iu, "Gertrud"],
  [/^alo[iyj]+[sz]i/iu, "Aloisia"],
];
const KEIN_NAME = /^(nn|unbek\p{L}*|namenlos|totgeburt|kind|sohn|tochter)$/iu;

/** Der gemeinsame Name hinter einer Schreibweise. */
export const hauptform = (name: string) => HAUPTFORM.get(name.toLocaleLowerCase("de")) ?? MUSTER.find(([m]) => m.test(name))?.[1] ?? name;

/** Vornamen in Hauptform; ohne `alle` nur der erste. „N.“ und „?“ sind keine Namen. */
export function vornamenVon(person: Person, alle = false): string[] {
  const teile = person.vorname.normalize("NFC").replace(/\(.*?\)/g, " ").trim().split(/[\s,]+/);
  const namen = (alle ? teile : teile.slice(0, 1)).filter((t) => /^\p{L}[\p{L}\p{M}’'-]+$/u.test(t) && !KEIN_NAME.test(t));
  return [...new Set(namen.map(hauptform))];
}

export interface Name {
  name: string;
  traeger: Person[];
  /** Andere vorkommende Schreibweisen. */
  formen: string[];
  geschlecht: Geschlecht;
  /** Jüngstes bekanntes Geburtsjahr. */
  zuletzt?: number;
}

const geburtsjahr = (p: Person) => {
  const d = (ereignis(p, "geburt") ?? ereignis(p, "taufe"))?.datum;
  return d?.art === "freitext" ? undefined : d?.von?.j;
};

/** Alle Vornamen, die häufigsten zuerst. */
export function alleVornamen(baum: Stammbaum, alle = false): Name[] {
  const namen = new Map<string, Name>();
  for (const p of Object.values(baum.personen)) {
    for (const n of vornamenVon(p, alle)) {
      const da = namen.get(n) ?? { name: n, traeger: [], formen: [], geschlecht: "u" };
      da.traeger.push(p);
      const jahr = geburtsjahr(p);
      if (jahr !== undefined) da.zuletzt = Math.max(da.zuletzt ?? -Infinity, jahr);
      for (const wort of p.vorname.normalize("NFC").split(/[\s,]+/)) if (wort !== n && hauptform(wort) === n && !da.formen.includes(wort)) da.formen.push(wort);
      namen.set(n, da);
    }
  }
  for (const n of namen.values()) {
    const w = n.traeger.filter((p) => p.geschlecht === "w").length;
    const m = n.traeger.filter((p) => p.geschlecht === "m").length;
    n.geschlecht = w > m ? "w" : m > w ? "m" : "u";
  }
  return [...namen.values()].sort((a, b) => b.traeger.length - a.traeger.length || a.name.localeCompare(b.name, "de"));
}

/** So viele Jahre ohne neues Kind mit dem Namen, dann gilt er als verschwunden. */
const VERSCHWUNDEN = 60;

/** Namen, die seit langem kein Kind mehr bekommen hat, die häufigsten zuerst. */
export const verschwundene = (namen: Name[], heuer = new Date().getFullYear()) => namen.filter((n) => n.zuletzt !== undefined && n.zuletzt <= heuer - VERSCHWUNDEN);

export interface Erbe {
  person: Person;
  /** Nächste Vorfahren mit demselben Namen, jeweils der Weg vom Kind hinauf (beide Enden enthalten). */
  wege: Person[][];
  /** „neu“: Eltern bekannt, aber kein gleichnamiger Vorfahr bis zu den Urgroßeltern. „offen“: keine Eltern eingetragen. */
  herkunft: "eltern" | "grosseltern" | "urgrosseltern" | "neu" | "offen";
}

const WEIT = ["eltern", "grosseltern", "urgrosseltern"] as const;

/** Von wem jeder Träger den Namen haben könnte. Belegt ist nur die Gleichheit, nicht die Absicht der Eltern. */
export function erbfolge(baum: Stammbaum, { name, traeger }: Name, alle = false): Erbe[] {
  return traeger.map((person): Erbe => {
    let reihe = elternVon(baum, person).map((e) => [person, e]);
    if (!reihe.length) return { person, wege: [], herkunft: "offen" };
    for (const herkunft of WEIT) {
      const wege = reihe.filter((w) => vornamenVon(w.at(-1)!, alle).includes(name));
      if (wege.length) return { person, wege, herkunft };
      reihe = reihe.flatMap((w) => elternVon(baum, w.at(-1)!).map((e) => [...w, e]));
    }
    return { person, wege: [], herkunft: "neu" };
  });
}

/** Die längste Folge, in der der Name unmittelbar von Eltern auf Kind überging, die Ältesten zuerst. */
export function laengsteKette(erben: Erbe[]): Person[] {
  const vor = new Map(erben.filter((e) => e.herkunft === "eltern").map((e) => [e.person.id, e.wege.map((w) => w.at(-1)!)]));
  const kette = (p: Person): Person[] => {
    const aeltere = (vor.get(p.id) ?? []).map(kette).sort((a, b) => b.length - a.length)[0] ?? [];
    return [...aeltere, p];
  };
  return erben.map((e) => kette(e.person)).sort((a, b) => b.length - a.length)[0] ?? [];
}
