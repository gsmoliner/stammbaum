import { expect, test } from "vitest";
import { inStuecke } from "@/lib/vorlesen";
import { gedenktage, gedenktext } from "@/model/gedenktage";
import { blutsname, verwandtschaft } from "@/model/verwandtschaft";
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
