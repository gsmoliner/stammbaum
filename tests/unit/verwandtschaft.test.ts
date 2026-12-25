import { expect, test } from "vitest";
import { inStuecke } from "@/lib/vorlesen";
import { gedenktage, gedenktext } from "@/model/gedenktage";
import type { Geschlecht, Person, Stammbaum } from "@/model/typen";
import { aeltesteVorfahren, ahnenname, begriff, blutsname, erklaerung, fuerBeide, paarname, verwandtschaft } from "@/model/verwandtschaft";
import { baum } from "./muster";

const p = (id: string) => baum.personen[id]!;
const name = (a: string, b: string) => verwandtschaft(baum, p(a), p(b))?.name;

test("Bezeichnungen für alle Abstände", () => {
  const m = (a: number, b: number) => blutsname(a, b).m;
  const w = (a: number, b: number) => blutsname(a, b).w;
  expect([1, 2, 3, 4].map((n) => m(n, 0))).toEqual(["Vater", "Großvater", "Urgroßvater", "Ururgroßvater"]);
  expect([1, 2, 3, 4].map((n) => w(0, n))).toEqual(["Tochter", "Enkelin", "Urenkelin", "Ururenkelin"]);
  expect([2, 3, 4].map((n) => w(n, 1))).toEqual(["Tante", "Großtante", "Urgroßtante"]);
  expect([2, 3, 4].map((n) => m(1, n))).toEqual(["Neffe", "Großneffe", "Urgroßneffe"]);
  expect([w(2, 2), w(3, 3), m(4, 4)]).toEqual(["Cousine", "Cousine 2. Grades", "Cousin 3. Grades"]);
  // Cousin des Vaters, Kind des Cousins, Cousine der Großmutter.
  expect([m(3, 2), m(2, 3), w(4, 2)]).toEqual(["Onkel 2. Grades", "Neffe 2. Grades", "Großtante 2. Grades"]);
});

test("Verwandte in der Familie Muster", () => {
  expect(name("p_peter", "p_friedrich")).toBe("Vater");
  expect(name("p_friedrich", "p_monika")).toBe("Tochter");
  expect(name("p_monika", "p_thomas")).toBe("Bruder");
  expect(name("p_peter", "p_monika")).toBe("Halbschwester");
  expect(name("p_peter", "p_rosa")).toBe("Tante");
  expect(name("p_rosa", "p_peter")).toBe("Neffe");
  expect(name("p_friedrich", "p_ingrid")).toBe("Partnerin");
  expect(name("p_peter", "p_ingrid")).toBe("Stiefmutter");
  expect(name("p_ingrid", "p_peter")).toBe("Stiefsohn");
  expect(name("p_ingrid", "p_rosa")).toBe("Schwägerin");
  expect(name("p_rosa", "p_ingrid")).toBe("Schwägerin");
});

test("Weg und gemeinsame Vorfahren", () => {
  const v = verwandtschaft(baum, p("p_peter"), p("p_rosa"))!;
  expect(v.ueber!.vorfahren).toHaveLength(2);
  expect(v.ueber!.zuA.map((x) => x.id)).toEqual(["p_friedrich", "p_peter"]);
  expect(v.ueber!.zuB.map((x) => x.id)).toEqual(["p_rosa"]);
  expect(v.weg.map((s) => s.wie)).toEqual([undefined, "Vater", expect.stringMatching(/Vater|Mutter/), "Tochter"]);
  // Halbgeschwister haben nur einen gemeinsamen Elternteil.
  expect(verwandtschaft(baum, p("p_peter"), p("p_monika"))!.ueber!.vorfahren.map((x) => x.id)).toEqual(["p_friedrich"]);
});

/** Kleine Familie aus Zeilen „Kind: Vater + Mutter“; der letzte Buchstabe „a“ heißt Frau. */
function familie(zeilen: Record<string, string>, geburten: Record<string, number> = {}): Stammbaum {
  const personen: Record<string, Person> = {};
  const familien: Stammbaum["familien"] = {};
  const hole = (id: string) =>
    (personen[id] ??= {
      id, rev: 1, geaendert: "", geaendertVon: "", vorname: id, nachname: "Muster", geschlecht: (id.endsWith("a") ? "w" : "m") as Geschlecht,
      medienIds: [], familienIds: [],
      ereignisse: [{ id: `t${id}`, art: "tod" }, ...(geburten[id] ? [{ id: `g${id}`, art: "geburt" as const, datum: { text: "", art: "genau" as const, von: { j: geburten[id] } } }] : [])],
    });
  for (const [kind, eltern] of Object.entries(zeilen)) {
    const [v, m] = eltern.split(" + ").map((id) => hole(id));
    const f = (familien[eltern] ??= { id: eltern, rev: 1, geaendert: "", geaendertVon: "", partner1Id: v!.id, partner2Id: m!.id, kinderIds: [], ereignisse: [{ id: `h${eltern}`, art: "heirat" }] });
    f.kinderIds.push(hole(kind).id);
    hole(kind).elternFamilieId = eltern;
    for (const p of [v!, m!]) if (!p.familienIds.includes(eltern)) p.familienIds.push(eltern);
  }
  return { ...baum, personen, familien };
}
const zwischen = (b: Stammbaum, x: string, y: string) => verwandtschaft(b, b.personen[x]!, b.personen[y]!)!;

test("Erklärung in Alltagssprache", () => {
  const b = familie({
    Franz: "Ur + Ura", Josef: "Ur + Ura", Theresia: "Franz + Fa", Maria: "Josef + Ja", Paul: "Hans + Theresia", Nora: "Nik + Maria",
    Halbert: "Ur + Zweita", Heinz: "Halbert + Ha",
  });
  expect(erklaerung(zwischen(b, "Theresia", "Maria"))).toBe("Ihre Väter Franz und Josef waren Brüder.");
  expect(erklaerung(zwischen(b, "Paul", "Nora"))).toBe("Ihre Großväter Franz und Josef waren Brüder.");
  expect(erklaerung(zwischen(b, "Theresia", "Heinz"))).toBe("Ihre Väter Franz und Halbert waren Halbbrüder.");
  expect(erklaerung(zwischen(b, "Paul", "Josef"))).toBe("Franz, der Großvater von Paul, und Josef waren Brüder.");
  expect(erklaerung(zwischen(b, "Franz", "Josef"))).toBe("Beide haben dieselben Eltern: Ur und Ura.");
  expect(erklaerung(zwischen(b, "Franz", "Halbert"))).toBe("Beide haben denselben Vater: Ur.");
  expect(erklaerung(zwischen(b, "Hans", "Josef"))).toBe("Josef ist der Onkel von Theresia, und Theresia war mit Hans verheiratet.");
  expect(fuerBeide(b, b.personen.Josef!, b.personen.Paul!, b.personen.Nora!)).toBe("Josef Muster ist der Großonkel von Paul und der Großvater von Nora.");
  const [f, j, t, m] = ["Franz", "Josef", "Theresia", "Maria"].map((id) => b.personen[id]!);
  expect([paarname(f!, j!, 1), paarname(f!, t!, 2), paarname(t!, m!, 3), paarname(f!, b.personen.Halbert!, 1)]).toEqual([
    "Brüder", "Cousin und Cousine", "Cousinen 2. Grades", "Halbbrüder",
  ]);
  expect([ahnenname([f!, t!], 1), ahnenname([f!, t!], 3), ahnenname([f!], 2)]).toEqual(["Eltern", "Urgroßeltern", "Großvater"]);
});

test("Mehrere Wege: der nächste zählt, der andere wird genannt", () => {
  // Die Eltern von Kai sind Cousin und Cousine; Tom ist über beide mit ihm verwandt.
  const b = familie({
    Anton: "Ur + Ura", Berta: "Ur + Ura", Carl: "Anton + Xa", Dora: "Yves + Berta", Kai: "Carl + Dora", Emil: "Anton + Xa", Tom: "Emil + Za",
  });
  const v = zwischen(b, "Kai", "Tom");
  expect(v.name).toBe("Cousin");
  expect(v.ueber!.vorfahren.map((x) => x.id)).toEqual(["Anton", "Xa"]);
  expect(v.weitere!.map((w) => [w.vorfahren.map((x) => x.id), w.name])).toEqual([[["Ur", "Ura"], "Cousin 2. Grades"]]);
  // Gewöhnliche Cousins haben nur einen Weg, auch wenn die Urgroßeltern bekannt sind.
  expect(zwischen(b, "Carl", "Dora").weitere).toBeUndefined();
  expect(zwischen(b, "Tom", "Dora").weitere).toBeUndefined();
});

test("Älteste Vorfahren: frühestes Geburtsjahr und meiste Generationen, je Seite", () => {
  const b = familie(
    { Ich: "Vater + Mama", Vater: "Opa + Oma", Mama: "Gustl + Gerda", Gustl: "Alt + Alma" },
    { Oma: 1801, Opa: 1810, Gustl: 1850, Mama: 1880 },
  );
  const suche = (seite?: "vater" | "mutter") => aeltesteVorfahren(b, b.personen.Ich!, seite);
  // „Opa“ endet auf a, gilt hier also als Frau; für die Seite zählt nur, ob es über Vater oder Mutter geht.
  expect(suche().fruehester!.person.id).toBe("Oma");
  expect(suche().weitester).toMatchObject({ generationen: 3 });
  expect(suche().weitester!.weg.map((p) => p.id)).toEqual(["Alt", "Gustl", "Mama", "Ich"]);
  expect(suche().gleichWeit).toBe(1);
  expect(suche("mutter").fruehester!.person.id).toBe("Gustl");
  expect(suche("vater").weitester!.generationen).toBe(2);
  expect(aeltesteVorfahren(b, b.personen.Alt!)).toEqual({ gleichWeit: 0 });
});

test("jede Beziehung gilt auch umgekehrt, der Weg beginnt und endet richtig", () => {
  const alle = Object.values(baum.personen);
  for (const a of alle) {
    for (const b of alle) {
      if (a === b) continue;
      const hin = verwandtschaft(baum, a, b);
      const her = verwandtschaft(baum, b, a);
      expect(!!hin).toBe(!!her);
      expect(hin?.weg.length).toBe(her?.weg.length);
      if (hin) expect([hin.weg[0]!.person, hin.weg.at(-1)!.person]).toEqual([a, b]);
    }
  }
  // Ignaz hängt mit niemandem zusammen.
  expect(verwandtschaft(baum, p("p_ignaz"), p("p_peter"))).toBeUndefined();
});

test("Gedenktage: heute und über den Jahreswechsel, nur genaue Daten", () => {
  const mit = (id: string, art: string, j: number, m?: number, t?: number, genau = true) => ({
    ...p(id),
    ereignisse: [{ id: "e", art, datum: { text: "", art: genau ? "genau" : "um", von: { j, m, t } } }],
  });
  const stand = {
    ...baum,
    familien: {},
    personen: {
      a: mit("p_peter", "geburt", 1956, 12, 30),
      b: mit("p_rosa", "tod", 1976, 1, 2),
      c: mit("p_thomas", "geburt", 1950, 12, 30, false),
      d: mit("p_monika", "geburt", 1950, 12),
      e: mit("p_anna", "geburt", 1826, 12, 31),
      f: mit("p_karl", "geburt", 1990, 12, 29),
    },
  } as unknown as typeof baum;
  const tage = gedenktage(stand, 7, new Date(2026, 11, 30, 23, 59));
  expect(tage.map((g) => [g.inTagen, gedenktext(g)])).toEqual([
    [0, "70. Geburtstag"],
    [1, "vor 200 Jahren geboren"],
    [3, "vor 51 Jahren gestorben"],
  ]);
});

test("Hochzeitstage: das Paar, außer nach einer Scheidung", () => {
  const f = Object.values(baum.familien).find((x) => x.partner1Id && x.partner2Id)!;
  const heirat = { id: "h", art: "heirat" as const, datum: { text: "", art: "genau" as const, von: { j: 1886, m: 5, t: 4 } } };
  const nur = (ereignisse: typeof f.ereignisse) => gedenktage({ ...baum, personen: { ...baum.personen }, familien: { x: { ...f, ereignisse } } }, 0, new Date(2026, 4, 4));
  const tag = nur([heirat]).find((g) => g.art === "heirat")!;
  expect(tag.personen).toHaveLength(2);
  expect(gedenktext(tag)).toBe("vor 140 Jahren geheiratet");
  expect(nur([heirat, { id: "s", art: "scheidung" }]).some((g) => g.art === "heirat")).toBe(false);
});

test("Vorlesen: Abkürzungen ausgeschrieben, Datumspunkte trennen keinen Satz", () => {
  expect(inStuecke("Sie wurde am 4. Mai 1901 geb. und lebte dort. Danach zog sie um.\n\nEnde")).toEqual([
    "Sie wurde am 4. Mai 1901 geboren und lebte dort.",
    "Danach zog sie um.",
    "Ende",
  ]);
  expect(inStuecke("wort ".repeat(200)).every((s) => s.length <= 200)).toBe(true);
});

test("„Was heißt das?“ erklärt nur, was man nachzählen muss", () => {
  const b = familie({
    Karl: "Urban + Ursula", Berta: "Urban + Ursula",
    Paul: "Karl + Klara", Rosa: "Berta + Bruno",
    Emma: "Paul + Pia", Otto: "Rosa + Rolf", Lisa: "Emma + Emil",
  });
  const sage = (a: string, z: string) => {
    const v = verwandtschaft(b, b.personen[a]!, b.personen[z]!)!;
    return [v.name, begriff(v, b.personen[a]!, b.personen[z]!)];
  };
  expect(sage("Paul", "Rosa")).toEqual(["Cousine", "Beide haben dieselben Großeltern."]);
  expect(sage("Emma", "Otto")).toEqual(["Cousin 2. Grades", "Beide haben dieselben Urgroßeltern."]);
  expect(sage("Emma", "Rosa")).toEqual(["Tante 2. Grades", "Rosa ist eine Cousine von Paul, und Paul ist der Vater von Emma."]);
  expect(sage("Rosa", "Emma")).toEqual(["Nichte 2. Grades", "Paul ist ein Cousin von Rosa, und Emma ist die Tochter von Paul."]);
  expect(sage("Emma", "Berta")).toEqual(["Großtante", "Berta ist eine Schwester von Karl, und Karl ist der Großvater von Emma."]);
  expect(sage("Lisa", "Karl")).toEqual(["Urgroßvater", "Karl steht 3 Generationen über Lisa."]);
  expect(sage("Karl", "Lisa")).toEqual(["Urenkelin", "Lisa steht 3 Generationen unter Karl."]);
  for (const [a, z] of [["Paul", "Karl"], ["Paul", "Urban"], ["Karl", "Berta"], ["Paul", "Berta"], ["Berta", "Paul"], ["Karl", "Klara"], ["Klara", "Berta"]] as const) expect(sage(a, z)[1], `${a} ${z}`).toBeUndefined();
});
