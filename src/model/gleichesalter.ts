import { ereignis, familienVon, kinderVon, lebtVielleicht, nichtLeiblich, partnerIn } from "@/model/abfragen";
import { heute, jahreZwischen, sortierwert } from "@/model/datum";
import { vaterUndMutter } from "@/model/seiten";
import type { Datum, Person, Stammbaum } from "@/model/typen";
import { blutsname } from "@/model/verwandtschaft";
import { kindwort, mitVorsilbe } from "@/model/elternart";

export const HOECHSTES = 100;

export type Lebensmarke = { alter: number; art: "heirat" | "scheidung" | "kind" | "verwitwet" | "elternteil"; text: string };

/** Das Leben einer Person nach ihrem Alter statt nach Jahreszahlen. */
export interface Altersleben {
  person: Person;
  generation: number;
  /** „Großmutter“; bei der gewählten Person leer. */
  wie: string;
  geburtsjahr: number;
  /** Geburt nur ungefähr bekannt, dann kann jedes Alter um ein Jahr oder mehr danebenliegen. */
  ungefaehr: boolean;
  /** Alter beim Tod bzw. heute. Fehlt, wenn der Tod nicht eingetragen ist. */
  ende?: number;
  lebt: boolean;
  /** Bis zu diesem Alter gibt es Einträge; danach weiß man ohne Sterbedatum nichts mehr. */
  belegtBis: number;
  marken: Lebensmarke[];
  ehen: { partner?: Person; heirat?: number; scheidung?: number; verwitwet?: number }[];
  /** Alter bei der Geburt jedes Kindes; `tod`, falls es zu Lebzeiten gestorben ist. */
  kinder: { person: Person; alter: number; tod?: number }[];
  /** Alter beim Tod des Elternteils; -1 heißt: schon vor der Geburt. Fehlt, wenn unbekannt. */
  eltern: { person: Person; tod?: number; lebtNoch: boolean }[];
}

export interface Altersbild {
  leben: Altersleben[];
  /** Vorfahren, bei denen kein Geburtsjahr eingetragen ist. */
  ohneJahr: number;
}

const brauchbar = (d: Datum | undefined) => (d?.von && (d.art === "genau" || d.art === "um") ? d : undefined);
const geburtVon = (p: Person) => brauchbar(ereignis(p, "geburt")?.datum) ?? brauchbar(ereignis(p, "taufe")?.datum);
const todVon = (p: Person) => brauchbar(ereignis(p, "tod")?.datum) ?? brauchbar(ereignis(p, "begraebnis")?.datum);
const nenne = (p: Person | undefined) => p?.vorname || p?.nachname || "";

/** Volle Jahre von der Geburt bis zu einem Datum, -1 davor. */
function alterBei(geburt: Datum, datum: Datum | undefined): number | undefined {
  const d = brauchbar(datum);
  if (!d) return undefined;
  return jahreZwischen(geburt, d)?.jahre ?? (sortierwert(d.von!) < sortierwert(geburt.von!) ? -1 : undefined);
}

function lebenNachAlter(baum: Stammbaum, person: Person, generation: number): Altersleben | undefined {
  const geburt = geburtVon(person);
  if (!geburt) return undefined;
  const lebt = !!person.lebt || lebtVielleicht(person);
  const ende = lebt ? alterBei(geburt, heute()) : alterBei(geburt, todVon(person));
  // Was laut Daten nach dem Tod kam, etwa ein nachgeborenes Kind, gehört nicht mehr zu diesem Leben.
  const erlebt = (a: number | undefined): a is number => a !== undefined && a >= 0 && (ende === undefined || a <= ende);
  const marken: Lebensmarke[] = [];
  const familien = familienVon(baum, person);
  const ehen = familien.map((f) => {
    const partner = partnerIn(baum, f, person);
    const heirat = alterBei(geburt, ereignis(f, "heirat")?.datum);
    const scheidung = alterBei(geburt, ereignis(f, "scheidung")?.datum);
    const verwitwet = partner && !ereignis(f, "scheidung") ? alterBei(geburt, todVon(partner)) : undefined;
    const wer = nenne(partner);
    if (erlebt(heirat)) marken.push({ alter: heirat, art: "heirat", text: wer ? `Hochzeit mit ${wer}` : "Hochzeit" });
    if (erlebt(scheidung)) marken.push({ alter: scheidung, art: "scheidung", text: "Scheidung" });
    if (erlebt(verwitwet) && ereignis(f, "heirat")) marken.push({ alter: verwitwet, art: "verwitwet", text: wer ? `${wer} stirbt` : "verwitwet" });
    return { partner, heirat: erlebt(heirat) ? heirat : undefined, scheidung: erlebt(scheidung) ? scheidung : undefined, verwitwet: erlebt(verwitwet) ? verwitwet : undefined };
  });
  const kinder = familien.flatMap((f) => kinderVon(baum, f)).flatMap((kind) => {
    const alter = alterBei(geburt, geburtVon(kind));
    if (!erlebt(alter)) return [];
    const tod = alterBei(geburt, todVon(kind));
    marken.push({ alter, art: "kind", text: `${kindwort(kind, person)} ${nenne(kind)} kommt zur Welt`.replace("  ", " ") });
    return [{ person: kind, alter, ...(erlebt(tod) && { tod }) }];
  });
  const { vater, mutter } = vaterUndMutter(baum, person);
  const eltern = [mutter, vater].flatMap((e) => {
    if (!e) return [];
    const tod = alterBei(geburt, todVon(e));
    if (erlebt(tod)) marken.push({ alter: tod, art: "elternteil", text: `${mitVorsilbe(e === vater ? "Vater" : "Mutter", nichtLeiblich(person, e.id))} stirbt` });
    return [{ person: e, tod, lebtNoch: !!e.lebt || lebtVielleicht(e) }];
  });
  marken.sort((a, b) => a.alter - b.alter);
  return {
    person,
    generation,
    wie: generation ? blutsname(generation, 0)[person.geschlecht] : "",
    geburtsjahr: geburt.von!.j,
    ungefaehr: geburt.art !== "genau" || !geburt.von!.m,
    ...(ende !== undefined && ende >= 0 && { ende }),
    lebt,
    // Der Tod der Eltern sagt nichts darüber, ob die Person selbst noch lebte.
    belegtBis: Math.max(0, ...marken.filter((m) => m.art === "heirat" || m.art === "kind" || m.art === "scheidung").map((m) => m.alter)),
    marken,
    ehen,
    kinder: kinder.sort((a, b) => a.alter - b.alter),
    eltern,
  };
}

/** Die Person und ihre Vorfahren, Generation für Generation, der Vater jeweils vor der Mutter. */
export function berechneGleichesAlter(baum: Stammbaum, person: Person, generationen: number): Altersbild {
  const leben: Altersleben[] = [];
  const da = new Set<string>();
  let ohneJahr = 0;
  let reihe = [person];
  for (let g = 0; g <= generationen; g++) {
    for (const p of reihe) {
      if (da.has(p.id)) continue;
      da.add(p.id);
      const l = lebenNachAlter(baum, p, g);
      if (l) leben.push(l);
      else ohneJahr++;
    }
    reihe = reihe.flatMap((p) => Object.values(vaterUndMutter(baum, p)).filter((e): e is Person => !!e));
  }
  return { leben, ohneJahr };
}

export interface Altersstand {
  /** „lebt“ heißt hier: war in diesem Alter am Leben. */
  zustand: "lebt" | "gestorben" | "nochNicht" | "unbekannt";
  jahr: number;
  /** Was in genau diesem Lebensjahr geschah. */
  jetzt: string[];
  /** Wie die Person in diesem Alter lebte, nur soweit es die Daten hergeben. */
  lage: string[];
  kinder: number;
}

const zahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

export function standMit(l: Altersleben, alter: number): Altersstand {
  const jahr = l.geburtsjahr + alter;
  const leer = { jahr, jetzt: [], lage: [], kinder: 0 };
  if (l.ende !== undefined && alter > l.ende) return { ...leer, zustand: l.lebt ? "nochNicht" : "gestorben" };
  if (l.ende === undefined && alter > l.belegtBis) return { ...leer, zustand: "unbekannt" };

  const lage: string[] = [];
  const w = l.person.geschlecht === "w";
  const letzte = l.ehen.filter((e) => e.heirat !== undefined && e.heirat <= alter).sort((a, b) => b.heirat! - a.heirat!)[0];
  if (letzte) {
    const mit = nenne(letzte.partner);
    if (letzte.scheidung !== undefined && letzte.scheidung <= alter) lage.push("geschieden");
    else if (letzte.verwitwet !== undefined && letzte.verwitwet <= alter) lage.push(w ? "Witwe" : l.person.geschlecht === "m" ? "Witwer" : "verwitwet");
    else lage.push(mit ? `verheiratet mit ${mit}` : "verheiratet");
  } else if (alter >= 16 && l.ehen.length > 0 && l.ehen.every((e) => e.heirat !== undefined)) lage.push("noch nicht verheiratet");
  const da = l.kinder.filter((k) => k.alter <= alter);
  const verloren = da.filter((k) => k.tod !== undefined && k.tod <= alter).length;
  if (da.length) lage.push(zahl(da.length, "Kind", "Kinder") + (!verloren ? "" : verloren === da.length ? ", verstorben" : `, ${verloren} davon verstorben`));
  lage.push(...elternlage(l, alter));
  const jetzt = l.marken.filter((m) => m.alter === alter).map((m) => m.text);
  if (alter === 0) jetzt.unshift("kommt zur Welt");
  if (!l.lebt && alter === l.ende) jetzt.push(w ? "ihr letztes Lebensjahr" : l.person.geschlecht === "m" ? "sein letztes Lebensjahr" : "das letzte Lebensjahr");
  return { zustand: "lebt", jahr, jetzt, lage, kinder: da.length };
}

function elternlage(l: Altersleben, alter: number): string[] {
  const lebten = l.eltern.map((e) => (e.tod !== undefined ? e.tod > alter : e.lebtNoch ? true : undefined));
  if (l.eltern.length === 2 && lebten.every((x) => x === true)) return ["beide Eltern leben"];
  if (l.eltern.length === 2 && lebten.every((x) => x === false)) return ["beide Eltern verstorben"];
  return l.eltern.flatMap((e, i) => {
    if (lebten[i] !== false) return [];
    return [`${e.person.geschlecht === "w" ? "Mutter" : e.person.geschlecht === "m" ? "Vater" : "ein Elternteil"} verstorben`];
  });
}

/** Ein Satz über alle Vorfahren in diesem Alter. */
export function altersatz({ leben }: Altersbild, alter: number): string {
  const ahnen = leben.filter((l) => l.generation);
  const staende = ahnen.map((l) => standMit(l, alter));
  const da = staende.filter((s) => s.zustand === "lebt");
  const tot = staende.filter((s) => s.zustand === "gestorben").length;
  if (!ahnen.length) return "Hier sind keine Vorfahren mit Geburtsjahr eingetragen.";
  const mitKindern = da.filter((s) => s.kinder).length;
  const teile = [`Mit ${alter} waren von ${zahl(ahnen.length, "Vorfahren", "Vorfahren")} noch ${da.length} am Leben`];
  if (mitKindern) teile.push(`${mitKindern} ${mitKindern === 1 ? "hatte" : "hatten"} schon Kinder`);
  if (tot) teile.push(`${tot} ${tot === 1 ? "war" : "waren"} bereits verstorben`);
  return `${teile.length > 1 ? `${teile.slice(0, -1).join(", ")} und ${teile.at(-1)}` : teile[0]}.`;
}

/** Das heutige Alter, wenn die Person lebt. */
export const alterHeute = ({ leben }: Altersbild): number | undefined => leben.find((l) => !l.generation && l.lebt)?.ende;
