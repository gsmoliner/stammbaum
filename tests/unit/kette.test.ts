import { expect, test } from "vitest";
import { leseDatum } from "@/model/datum";
import { ersterMitJahren, ketten, kettenziele } from "@/model/kette";
import { leererStammbaum } from "@/model/leer";
import type { Ereignis, Familie, Person, Stammbaum } from "@/model/typen";
import { lebenslaeufe } from "@/model/zeitregler";

const basis = { rev: 1, geaendert: "", geaendertVon: "" };
/** Eine gerade Linie: Jede Person ist Kind der vorigen. */
function linie(...leben: [von?: string, bis?: string][]): Stammbaum {
  const personen = leben.map(([von, bis], i): Person => {
    const ereignisse: Ereignis[] = [];
    if (von) ereignisse.push({ id: "g", art: "geburt", datum: leseDatum(von) });
    if (bis) ereignisse.push({ id: "t", art: "tod", datum: leseDatum(bis) });
    return { ...basis, id: `p${i}`, vorname: `P${i}`, nachname: "Muster", geschlecht: "m", medienIds: [], ereignisse, familienIds: [`f${i}`], ...(i && { elternFamilieId: `f${i - 1}` }) };
  });
  const familien = leben.map((_, i): Familie => ({ ...basis, id: `f${i}`, partner1Id: `p${i}`, kinderIds: i + 1 < leben.length ? [`p${i + 1}`] : [], ereignisse: [] }));
  return { ...leererStammbaum("x", ""), personen: Object.fromEntries(personen.map((p) => [p.id, p])), familien: Object.fromEntries(familien.map((f) => [f.id, f])) };
}
const von = (b: Stammbaum, start: string) => ketten(b, lebenslaeufe(b, 2026), b.personen[start]!);
const ids = (g?: { person: Person }[]) => g?.map((x) => x.person.id);

test("Kette: überspringt Generationen, wenn sich die Leben lange genug überschneiden", () => {
  const b = linie(["1770", "1850"], ["1800", "1860"], ["1830", "1910"], ["1870", "1950"], ["1900", "1980"]);
  const alle = von(b, "p4");
  expect(ids(alle.get("p2"))).toEqual(["p4", "p2"]);
  expect(ids(alle.get("p0"))).toEqual(["p4", "p2", "p0"]);
  expect(alle.get("p0")!.map((g) => g.gemeinsam)).toEqual([undefined, [1900, 1910], [1830, 1850]]);
});

test("Kette: Weniger als fünf gemeinsame Jahre oder fehlende Jahre verbinden nicht", () => {
  expect(ids(von(linie(["1800", "1854"], ["1850", "1900"]), "p1").get("p0"))).toBeUndefined();
  expect(ids(von(linie(["1800", "1855"], ["1850", "1900"]), "p1").get("p0"))).toEqual(["p1", "p0"]);
  // Todesjahr unbekannt: Dass der Vater das Kind erlebt hat, ist nicht belegt.
  expect(ids(von(linie(["1800"], ["1830", "1900"]), "p1").get("p0"))).toBeUndefined();
  expect(von(linie([], ["1830", "1900"]), "p0").size).toBe(0);
});

test("Kettenziele: die weiteste zuerst, dann die kürzeste je Jahrhundert", () => {
  const b = linie(["1690", "1770"], ["1760", "1840"], ["1795", "1880"], ["1870", "1950"], ["1940"]);
  const ziele = kettenziele(von(b, "p4"));
  expect(ziele.map((z) => [z.jahrhundert, z.glieder.at(-1)!.person.id, z.glieder.length - 1])).toEqual([
    [undefined, "p0", 4],
    [19, "p3", 1],
    [18, "p2", 2],
    [17, "p0", 4],
  ]);
  expect(kettenziele(new Map())).toEqual([]);
});

test("Kette: beginnt bei der nächsten Person mit bekannten Jahren", () => {
  const b = linie(["1870", "1950"], ["1900", "1980"], []);
  expect(ersterMitJahren(b, lebenslaeufe(b, 2026), b.personen.p2!)?.id).toBe("p1");
  const leer = linie([], []);
  expect(ersterMitJahren(leer, lebenslaeufe(leer, 2026), leer.personen.p0!)).toBeUndefined();
});
