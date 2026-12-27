import { alleElternVon, alleKinderVon, elternVon, ereignis, familienVon, kurzName, lebtVielleicht, nichtLeiblich, partnerIds, partnerIn, sindVollgeschwister } from "@/model/abfragen";
import { sortierwert } from "@/model/datum";
import { elternwort, kindwort, mitVorsilbe } from "@/model/elternart";
import type { Elternart, Geschlecht, Person, Stammbaum } from "@/model/typen";

/** Bezeichnung für Mann, Frau und unbekannt. */
type Wort = Record<Geschlecht, string>;
const wort = (m: string, w: string, u = `${m}/${w}`): Wort => ({ m, w, u });

export interface Schritt {
  person: Person;
  /** Was diese Person für die vorige im Weg ist, z. B. „Mutter“; beim ersten leer. */
  wie?: string;
  /** Gesetzt, wenn der Schritt über eine Partnerschaft führt. */
  paar?: Paar;
}

/** Was die Kinder der gemeinsamen Vorfahren füreinander sind. */
interface Geschwister {
  halb: boolean;
  /** Gesetzt, wenn einer der beiden nicht leiblich zu den gemeinsamen Eltern gehört. */
  art?: Elternart;
}

export type Paar = "verheiratet" | "getrennt" | "partner";

export interface Verwandtschaft {
  /** Was B für A ist, z. B. „Cousine 2. Grades“. Fehlt, wenn es dafür kein Wort gibt. */
  name?: string;
  /** Der Weg von A zu B. */
  weg: Schritt[];
  /** Gemeinsame Vorfahren, mitsamt den Wegen von dort hinunter. */
  ueber?: { vorfahren: Person[]; zuA: Person[]; zuB: Person[]; geschwister: Geschwister };
  /** Weitere gemeinsame Vorfahren auf anderem Weg, etwa nach einer Heirat unter Verwandten. */
  weitere?: { vorfahren: Person[]; name: string }[];
  /** Bei Verwandtschaft über eine Ehe: `verwandt` ist mit `partner` blutsverwandt, `partner` ein Paar mit `anderer`. */
  ehe?: { verwandt: Person; name: string; partner: Person; anderer: Person; paar: Paar };
}

const PARTNER = wort("Partner", "Partnerin", "Partner/in");
const FRUEHER = wort("früherer Partner", "frühere Partnerin", "frühere/r Partner/in");

const vorsilbe = (n: number, wert: string) => (n <= 0 ? wert : `${"Ur".repeat(n - 1)}${n > 1 ? "groß" : "Groß"}${wert.toLowerCase()}`);
const jeGeschlecht = (w: Wort, f: (s: string) => string): Wort => ({ m: f(w.m), w: f(w.w), u: f(w.u) });

/** Wie heißt jemand, der vom gemeinsamen Vorfahren `b` Generationen entfernt ist, für jemanden mit Abstand `a`? */
export function blutsname(a: number, b: number): Wort {
  if (a === 0) {
    if (b === 1) return wort("Sohn", "Tochter", "Kind");
    const ur = "Ur".repeat(b - 2);
    return jeGeschlecht(wort("Enkel", "Enkelin"), (s) => (ur ? ur.charAt(0) + ur.slice(1).toLowerCase() + s.toLowerCase() : s));
  }
  if (b === 0) return ahn(a - 1, wort("Vater", "Mutter", "Elternteil"));
  if (a === 1 && b === 1) return wort("Bruder", "Schwester", "Geschwister");
  const grad = Math.min(a, b);
  const zusatz = (n: number) => (n > 1 ? ` ${n}. Grades` : "");
  if (a === b) return jeGeschlecht(wort("Cousin", "Cousine"), (s) => s + zusatz(grad - 1));
  const w = a > b ? wort("Onkel", "Tante") : wort("Neffe", "Nichte");
  return jeGeschlecht(ahn(Math.abs(a - b) - 1, w), (s) => s + zusatz(grad));
}

const ELTERN = wort("Eltern", "Eltern", "Eltern");
/** Darüber werden die vielen „Ur“ unlesbar. */
const MEISTE_UR = 6;
/** „Eltern“, „Großeltern“, „Urgroßeltern“ … für ein Paar, sonst „Vater“, „Großmutter“ … */
export const ahnenname = (vorfahren: Person[], generationen: number): string =>
  generationen > MEISTE_UR ? (vorfahren.length > 1 ? "Vorfahren" : { m: "Vorfahr", w: "Vorfahrin", u: "Vorfahr" }[vorfahren[0]!.geschlecht])
  : vorfahren.length > 1 ? ahn(generationen - 1, ELTERN).u : blutsname(generationen, 0)[vorfahren[0]!.geschlecht];

/** Was zwei Personen füreinander sind, die gleich weit vom gemeinsamen Vorfahren weg sind: „Brüder“, „Cousinen“ … */
export function paarname(x: Person, y: Person, abstand: number, { halb, art }: Geschwister = { halb: x.elternFamilieId !== y.elternFamilieId }): string {
  const g = x.geschlecht === y.geschlecht ? x.geschlecht : "u";
  if (abstand === 1) {
    const name = { m: "Brüder", w: "Schwestern", u: "Geschwister" }[g];
    return halb ? `Halb${name.toLowerCase()}` : mitVorsilbe(name, art);
  }
  const grad = abstand > 2 ? ` ${abstand - 1}. Grades` : "";
  return { m: mitVorsilbe("Cousins", art), w: mitVorsilbe("Cousinen", art), u: `${mitVorsilbe("Cousin", art)} und ${mitVorsilbe("Cousine", art)}` }[g] + grad;
}

/** Welcher Schritt den Weg hinunter zu keinem leiblichen macht; `eltern` steht über dem ersten der Kinder. */
const wegart = (eltern: Person, kinder: Person[]): Elternart | undefined => {
  for (const [i, kind] of kinder.entries()) {
    const art = nichtLeiblich(kind, (kinder[i - 1] ?? eltern).id);
    if (art) return art;
  }
  return undefined;
};

/** Verwandt sind zwei auf beiden Wegen nur so leiblich wie der ganze Weg zwischen ihnen. */
export const artZwischen = ({ vorfahren, zuA, zuB }: NonNullable<Verwandtschaft["ueber"]>, bisA = zuA.length, bisB = zuB.length): Elternart | undefined =>
  wegart(vorfahren[0]!, zuA.slice(0, bisA)) ?? wegart(vorfahren[0]!, zuB.slice(0, bisB));

/** „Vater“, „Großvater“, „Urgroßvater“, „Ururgroßvater“ … */
function ahn(n: number, w: Wort): Wort {
  return jeGeschlecht(w, (s) => {
    const mit = vorsilbe(n, s);
    return mit.charAt(0) + mit.slice(1).toLowerCase();
  });
}

/** Nur leibliche Eltern oder auch Adoptiv-, Stief- und Pflegeeltern; je aus beiden Elternpaaren. */
type Umfang = "leiblich" | "alle";
const elternIm = (baum: Stammbaum, p: Person, umfang: Umfang): Person[] =>
  alleElternVon(baum, p).filter((e) => umfang === "alle" || !nichtLeiblich(p, e.id));

/** Zu welchem Paar beide Kinder gehören; sonst nur der eine gemeinsame Elternteil. */
function gemeinsameEltern(baum: Stammbaum, a: Person, b: Person, elternteil: Person, umfang: Umfang): Person[] {
  const beider = elternIm(baum, a, umfang).filter((e) => elternIm(baum, b, umfang).includes(e));
  const familie = [a.elternFamilieId, a.weitereElternFamilieId].map((id) => baum.familien[id ?? ""]).find((f) => f && partnerIds(f).includes(elternteil.id));
  const paar = familie ? beider.filter((e) => partnerIds(familie).includes(e.id)) : [];
  return paar.length ? paar : [elternteil];
}

/** Vorfahren samt sich selbst, je mit dem kürzesten Weg dorthin (ohne sich selbst). */
function ahnenwege(start: Person, eltern: (p: Person) => Person[]): Map<string, Person[]> {
  const wege = new Map<string, Person[]>([[start.id, []]]);
  const offen = [start];
  for (const p of offen) {
    for (const e of eltern(p)) {
      if (wege.has(e.id)) continue;
      wege.set(e.id, [...wege.get(p.id)!, e]);
      offen.push(e);
    }
  }
  return wege;
}

/** Alle Wege hinauf; dieselbe Person kommt mehrfach vor, wenn unter ihren Nachkommen Verwandte geheiratet haben. */
function alleAhnenwege(baum: Stammbaum, start: Person, umfang: Umfang): Person[][] {
  const wege: Person[][] = [[start]];
  for (const weg of wege) {
    // Fehlerhafte Daten könnten im Kreis führen.
    for (const e of elternIm(baum, weg.at(-1)!, umfang)) if (!weg.includes(e)) wege.push([...weg, e]);
  }
  return wege;
}

/** Gemeinsame Vorfahren, zu denen beide auf ganz getrennten Wegen kommen, ohne die schon genannten. */
function andereWege(baum: Stammbaum, a: Person, b: Person, genannt: Set<string>, umfang: Umfang): NonNullable<Verwandtschaft["weitere"]> {
  const nachVorfahr = new Map<string, Person[][]>();
  for (const weg of alleAhnenwege(baum, b, umfang)) {
    const id = weg.at(-1)!.id;
    nachVorfahr.set(id, [...(nachVorfahr.get(id) ?? []), weg]);
  }
  const paare = alleAhnenwege(baum, a, umfang)
    .flatMap((wegA) => (nachVorfahr.get(wegA.at(-1)!.id) ?? []).map((wegB) => ({ wegA, wegB })))
    .filter(({ wegA, wegB }) => wegA.length > 1 && wegB.length > 1 && !wegA.slice(0, -1).some((p) => wegB.includes(p)))
    .sort((x, y) => x.wegA.length + x.wegB.length - y.wegA.length - y.wegB.length);
  const weitere: NonNullable<Verwandtschaft["weitere"]> = [];
  for (const { wegA, wegB } of paare) {
    const vorfahr = wegA.at(-1)!;
    if (genannt.has(vorfahr.id)) continue;
    const [kindA, kindB] = [wegA.at(-2)!, wegB.at(-2)!];
    const vorfahren = gemeinsameEltern(baum, kindA, kindB, vorfahr, umfang);
    vorfahren.forEach((p) => genannt.add(p.id));
    const art = wegart(vorfahr, wegA.slice(0, -1).reverse()) ?? wegart(vorfahr, wegB.slice(0, -1).reverse());
    weitere.push({ vorfahren, name: mitVorsilbe(blutsname(wegA.length - 1, wegB.length - 1)[b.geschlecht], art) });
  }
  return weitere;
}

type Verwandt = Verwandtschaft & { a: number; b: number; art?: Elternart };

/** Über gemeinsame Vorfahren. Adoptiv-, Stief- und Pflegeeltern zählen, wo sie näher verbinden als leibliche. */
function ueberVorfahren(baum: Stammbaum, a: Person, b: Person): Verwandt | undefined {
  const leiblich = nachUmfang(baum, a, b, "leiblich");
  const naeher = nachUmfang(baum, a, b, "alle");
  if (!naeher?.art || (leiblich && naeher.a + naeher.b >= leiblich.a + leiblich.b)) return leiblich;
  if (!leiblich) return naeher;
  return { ...naeher, weitere: [{ vorfahren: leiblich.ueber?.vorfahren ?? [leiblich.a ? b : a], name: leiblich.name! }, ...(leiblich.weitere ?? [])] };
}

function nachUmfang(baum: Stammbaum, a: Person, b: Person, umfang: Umfang): Verwandt | undefined {
  const wegeA = ahnenwege(a, (p) => elternIm(baum, p, umfang));
  const wegeB = ahnenwege(b, (p) => elternIm(baum, p, umfang));
  const gemeinsam = [...wegeA].flatMap(([id, wegA]) => {
    const wegB = wegeB.get(id);
    return wegB ? [{ id, wegA, wegB, laenge: wegA.length + wegB.length }] : [];
  });
  const naechster = gemeinsam.reduce<(typeof gemeinsam)[number] | undefined>((x, y) => (!x || y.laenge < x.laenge ? y : x), undefined);
  if (!naechster) return undefined;
  const { wegA, wegB } = naechster;
  const hinunter = [b, ...wegB].reverse().slice(1);
  const oben = [a, ...wegA].at(-1)!;
  const weg = [
    { person: a },
    ...wegA.map((person, i) => ({ person, wie: elternwort(wegA[i - 1] ?? a, person) })),
    ...hinunter.map((person, i) => ({ person, wie: kindwort(person, hinunter[i - 1] ?? oben) })),
  ];
  // Kommen beide über dieselbe Ehe, gehört auch der andere Teil des Paares zu den gemeinsamen Vorfahren.
  const kindA = [a, ...wegA].at(-2);
  const kindB = [b, ...wegB].at(-2);
  const paar = kindA && kindB ? gemeinsameEltern(baum, kindA, kindB, oben, umfang) : [oben];
  const zuA = [a, ...wegA.slice(0, -1)].reverse();
  const geschwisterart = kindA && kindB && (nichtLeiblich(kindA, oben.id) ?? nichtLeiblich(kindB, oben.id));
  const geschwister = { halb: !geschwisterart && !!kindA && !!kindB && !sindVollgeschwister(baum, kindA, kindB), art: geschwisterart };
  const ueber = wegA.length && wegB.length ? { vorfahren: paar, zuA, zuB: hinunter, geschwister } : undefined;
  const weitere = ueber ? andereWege(baum, a, b, new Set(paar.map((p) => p.id)), umfang) : [];
  const art = wegart(oben, wegA.length ? zuA : []) ?? wegart(oben, hinunter);
  const wort = blutsname(wegA.length, wegB.length)[b.geschlecht];
  const name = wegA.length === 1 && wegB.length === 1 && geschwister.halb ? `Halb${wort.toLowerCase()}` : mitVorsilbe(wort, art);
  return { name, weg, ueber, ...(weitere.length && { weitere }), a: wegA.length, b: wegB.length, art };
}

function partnerVon(baum: Stammbaum, person: Person): { person: Person; getrennt: boolean; paar: Paar }[] {
  return familienVon(baum, person).flatMap((f) => {
    const p = partnerIn(baum, f, person);
    const getrennt = !!ereignis(f, "scheidung");
    return p ? [{ person: p, getrennt, paar: getrennt ? "getrennt" : ereignis(f, "heirat") ? "verheiratet" : "partner" }] : [];
  });
}

/** Schwäger und Schwiegerleute, die im Deutschen einen eigenen Namen haben. Schlüssel: Abstände zum Vorfahren. */
const UEBER_EIGENEN_PARTNER: Record<string, Wort> = {
  "1 0": wort("Schwiegervater", "Schwiegermutter", "Schwiegerelternteil"),
  "1 1": wort("Schwager", "Schwägerin"),
  "0 1": wort("Stiefsohn", "Stieftochter", "Stiefkind"),
};
const ALS_PARTNER: Record<string, Wort> = {
  "0 1": wort("Schwiegersohn", "Schwiegertochter", "Schwiegerkind"),
  "1 1": wort("Schwager", "Schwägerin"),
  "1 0": wort("Stiefvater", "Stiefmutter", "Stiefelternteil"),
};

/** Wie B mit A verwandt ist: zuerst über gemeinsame Vorfahren, dann über eine Ehe, sonst über den kürzesten Weg. */
export function verwandtschaft(baum: Stammbaum, a: Person, b: Person): Verwandtschaft | undefined {
  const blut = ueberVorfahren(baum, a, b);
  const direkt = partnerVon(baum, a).find((p) => p.person.id === b.id);
  if (blut && !(blut.art && direkt)) return blut;
  if (direkt) {
    const name = (direkt.getrennt ? FRUEHER : PARTNER)[b.geschlecht];
    return { name, weg: [{ person: a }, { person: b, wie: name, paar: direkt.paar }] };
  }

  const moeglich: (Verwandtschaft & { laenge: number })[] = [];
  for (const { person: p, getrennt, paar } of partnerVon(baum, a)) {
    const v = ueberVorfahren(baum, p, b);
    if (!v) continue;
    const name = getrennt ? undefined : UEBER_EIGENEN_PARTNER[`${v.a} ${v.b}`]?.[b.geschlecht];
    const wie = (getrennt ? FRUEHER : PARTNER)[p.geschlecht];
    const ehe = { verwandt: b, name: v.name!, partner: p, anderer: a, paar };
    moeglich.push({ name, ehe, weg: [{ person: a }, { person: p, wie, paar }, ...v.weg.slice(1)], laenge: v.a + v.b + (getrennt ? 0.5 : 0) });
  }
  for (const { person: p, getrennt, paar } of partnerVon(baum, b)) {
    const v = ueberVorfahren(baum, a, p);
    if (!v) continue;
    // Wer mit dem Stiefvater ein Paar ist und nicht die Mutter, ist für das Kind niemand mit eigenem Namen.
    const name = getrennt || (v.art === "stief" && !v.b) ? undefined : ALS_PARTNER[`${v.a} ${v.b}`]?.[b.geschlecht];
    const wie = (getrennt ? FRUEHER : PARTNER)[b.geschlecht];
    const ehe = { verwandt: a, name: ueberVorfahren(baum, p, a)!.name!, partner: p, anderer: b, paar };
    moeglich.push({ name, ehe, weg: [...v.weg, { person: b, wie, paar }], laenge: v.a + v.b + (getrennt ? 0.5 : 0) });
  }
  if (moeglich.length) return moeglich.reduce((x, y) => (y.laenge < x.laenge ? y : x));
  return kuerzesterWeg(baum, a, b);
}

function kuerzesterWeg(baum: Stammbaum, a: Person, b: Person): Verwandtschaft | undefined {
  const wege = new Map<string, Schritt[]>([[a.id, [{ person: a }]]]);
  const offen = [a];
  for (const p of offen) {
    if (p.id === b.id) return { weg: wege.get(p.id)! };
    const naechste: Schritt[] = [
      ...alleElternVon(baum, p).map((person) => ({ person, wie: elternwort(p, person) })),
      ...familienVon(baum, p).flatMap((f) => alleKinderVon(baum, f)).map((person) => ({ person, wie: kindwort(person, p) })),
      ...partnerVon(baum, p).map(({ person, getrennt, paar }) => ({ person, paar, wie: (getrennt ? FRUEHER : PARTNER)[person.geschlecht] })),
    ];
    for (const s of naechste) {
      if (wege.has(s.person.id)) continue;
      wege.set(s.person.id, [...wege.get(p.id)!, s]);
      offen.push(s.person);
    }
  }
  return undefined;
}

const ARTIKEL: Wort = { m: "der ", w: "die ", u: "" };
/** „die Tante“, „der frühere Partner“. */
export const mitArtikel = (name: string, geschlecht: Geschlecht) => ARTIKEL[geschlecht] + name.replace(/^früherer /, "frühere ");

const rufnamen = (p: Person) => p.vorname || kurzName(p);
const undListe = (namen: string[]) => (namen.length > 1 ? `${namen.slice(0, -1).join(", ")} und ${namen.at(-1)}` : (namen[0] ?? ""));
/** „sind“ nur, wenn beide noch leben können. */
const sindWaren = (...personen: Person[]) => (personen.every((p) => lebtVielleicht(p)) ? "sind" : "waren");

/** Der springende Punkt in Alltagssprache, z. B. „Ihre Großväter Franz und Josef waren Brüder.“ */
export function erklaerung({ ueber, ehe }: Verwandtschaft): string | undefined {
  if (ehe) {
    const { verwandt, name, partner, anderer, paar } = ehe;
    const beide = `${rufnamen(partner)} ${lebtVielleicht(partner) && lebtVielleicht(anderer) && paar !== "getrennt" ? "ist" : "war"}`;
    const verbunden = paar === "partner" ? `${beide} ${mitArtikel(PARTNER[partner.geschlecht], partner.geschlecht)} von ${rufnamen(anderer)}` : `${beide} mit ${rufnamen(anderer)} verheiratet`;
    return `${rufnamen(verwandt)} ist ${mitArtikel(name, verwandt.geschlecht)} von ${rufnamen(partner)}, und ${verbunden}.`;
  }
  if (!ueber) return undefined;
  const { vorfahren, zuA, zuB, geschwister } = ueber;
  const [x, y] = [zuA[0]!, zuB[0]!];
  const [a, b] = [zuA.at(-1)!, zuB.at(-1)!];
  if (zuA.length === 1 && zuB.length === 1) {
    if (vorfahren.length > 1) return `Beide haben dieselben Eltern: ${undListe(vorfahren.map(rufnamen))}.`;
    const eltern = { m: "denselben Vater", w: "dieselbe Mutter", u: "einen gemeinsamen Elternteil" }[vorfahren[0]!.geschlecht];
    return `Beide haben ${eltern}: ${rufnamen(vorfahren[0]!)}.`;
  }
  const sind = sindWaren(x, y);
  const paar = paarname(x, y, 1, geschwister);
  if (zuA.length === zuB.length && x.geschlecht === y.geschlecht && x.geschlecht !== "u") {
    const einzahl = blutsname(zuA.length - 1, 0)[x.geschlecht];
    const mehrzahl = einzahl.replace(/ater$/, "äter").replace(/utter$/, "ütter");
    return `Ihre ${mehrzahl} ${rufnamen(x)} und ${rufnamen(y)} ${sind} ${paar}.`;
  }
  const wer = (p: Person, von: Person, weit: number) =>
    weit ? `${rufnamen(p)}, ${mitArtikel(blutsname(weit, 0)[p.geschlecht], p.geschlecht)} von ${rufnamen(von)},` : rufnamen(p);
  return `${wer(x, a, zuA.length - 1)} und ${wer(y, b, zuB.length - 1)} ${sind} ${paar}.`;
}

/** „Josef ist der Großvater von Maria und der Großonkel von Paula.“ */
export function fuerBeide(baum: Stammbaum, person: Person, a: Person, b: Person): string {
  const [benannt, ohne]: [string[], string[]] = [[], []];
  for (const wer of [a, b]) {
    if (wer === person) continue;
    const name = verwandtschaft(baum, wer, person)?.name;
    if (name) benannt.push(`${mitArtikel(name, person.geschlecht)} von ${rufnamen(wer)}`);
    else ohne.push(rufnamen(wer));
  }
  const teile = [benannt.length && `ist ${undListe(benannt)}`, ohne.length && `ist mit ${undListe(ohne)} über eine Ehe verbunden`].filter(Boolean);
  return `${kurzName(person)} ${teile.join(" und ")}.`;
}

export interface Aeltester {
  person: Person;
  /** Generationen zurück; Eltern sind 1. */
  generationen: number;
  /** Vom Vorfahren hinunter bis zur Ausgangsperson. */
  weg: Person[];
}

export type Seite = "alle" | "vater" | "mutter";

/**
 * Wer am frühesten geboren ist und wer am meisten Generationen zurückliegt. Ohne Geburtsjahr wird nichts geraten: Die
 * Person zählt dann nur bei den Generationen.
 */
export function aeltesteVorfahren(
  baum: Stammbaum,
  start: Person,
  seite: Seite = "alle",
): { fruehester?: Aeltester; weitester?: Aeltester; gleichWeit: number } {
  const alle = [...ahnenwege(start, (p) => elternVon(baum, p)).values()]
    .filter((weg) => weg.length && (seite === "alle" || (weg[0]!.geschlecht === "w") === (seite === "mutter")))
    .map((weg): Aeltester => ({ person: weg.at(-1)!, generationen: weg.length, weg: [start, ...weg].reverse() }));
  const geboren = ({ person }: Aeltester) => {
    const datum = ereignis(person, "geburt")?.datum;
    return datum?.von && datum.art !== "freitext" ? sortierwert(datum.von) : Infinity;
  };
  const nachGeburt = [...alle].sort((x, y) => geboren(x) - geboren(y));
  const fruehester = nachGeburt[0] && geboren(nachGeburt[0]) < Infinity ? nachGeburt[0] : undefined;
  const weit = Math.max(0, ...alle.map((x) => x.generationen));
  // Unter gleich weit entfernten gewinnt der früher Geborene.
  const ganzHinten = nachGeburt.filter((x) => x.generationen === weit);
  return { fruehester, weitester: ganzHinten[0], gleichWeit: Math.max(0, ganzHinten.length - 1) };
}

/** Was die Bezeichnung selbst bedeutet, an den beiden erklärt. Fehlt, wenn das Wort alltäglich ist oder die Erklärung schon alles sagt. */
export function begriff(v: Verwandtschaft, a: Person, b: Person): string | undefined {
  if (!v.name || v.ehe) return undefined;
  const ein = (w: Wort, p: Person) => (p.geschlecht === "u" ? "" : p.geschlecht === "w" ? "eine " : "ein ") + w[p.geschlecht];
  if (!v.ueber) {
    const weit = v.weg.length - 1;
    // Erst ab den Urgroßeltern bzw. Urenkeln muss man nachzählen.
    if (weit < 3) return undefined;
    const vorfahr = v.name.toLowerCase().endsWith(blutsname(weit, 0)[b.geschlecht].toLowerCase());
    return `${rufnamen(b)} steht ${weit} Generationen ${vorfahr ? "über" : "unter"} ${rufnamen(a)}.`;
  }
  const [zuA, zuB] = [v.ueber.zuA.length, v.ueber.zuB.length];
  if (zuA === zuB) {
    if (zuA < 2) return undefined;
    const mehrere = v.ueber.vorfahren.length > 1;
    const vorfahr = v.ueber.vorfahren[0]!;
    const gemeinsam = mehrere ? "dieselben" : { m: "denselben", w: "dieselbe", u: "einen gemeinsamen" }[vorfahr.geschlecht];
    return `Beide haben ${gemeinsam} ${ahnenname(v.ueber.vorfahren, zuA)}.`;
  }
  const versetzt = Math.abs(zuA - zuB);
  // Onkel und Neffe kennt jeder.
  if (Math.min(zuA, zuB) === 1 && versetzt === 1) return undefined;
  // Wer in derselben Generation steht wie der andere.
  if (zuA > zuB) {
    const gleich = v.weg[versetzt]!.person;
    return `${rufnamen(b)} ist ${ein(blutsname(zuB, zuB), b)} von ${rufnamen(gleich)}, und ${rufnamen(gleich)} ist ${mitArtikel(blutsname(versetzt, 0)[gleich.geschlecht], gleich.geschlecht)} von ${rufnamen(a)}.`;
  }
  const gleich = v.weg.at(-1 - versetzt)!.person;
  return `${rufnamen(gleich)} ist ${ein(blutsname(zuA, zuA), gleich)} von ${rufnamen(a)}, und ${rufnamen(b)} ist ${mitArtikel(blutsname(0, versetzt)[b.geschlecht], b.geschlecht)} von ${rufnamen(gleich)}.`;
}
