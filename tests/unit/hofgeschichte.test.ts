import { describe, expect, test } from "vitest";
import { schlageHofgeschichteVor } from "@/model/hofgeschichte";
import { leererStammbaum } from "@/model/leer";
import type { Ereignis, EreignisArt, Person, Stammbaum } from "@/model/typen";

const e = (art: EreignisArt, j: number): Ereignis => ({ id: `${art}${j}`, art, datum: { text: String(j), art: "genau", von: { j } } });
const basis = { rev: 1, geaendert: "", geaendertVon: "" };

/** Personen als [Kennung, Geschlecht, Geburt, Tod, Vulgoname?], Paare als [Mann, Frau, Heirat, Kinder]. */
function baue(leute: [string, "m" | "w", number, number | undefined, boolean][], paare: [string, string, number, string[]][]): Stammbaum {
  const baum = leererStammbaum("Probe", "");
  for (const [id, geschlecht, von, bis, hof] of leute) {
    const person: Person = { ...basis, id, vorname: id, nachname: "Muster", geschlecht, ereignisse: [e("geburt", von), ...(bis ? [e("tod", bis)] : [])], medienIds: [], familienIds: [] };
    baum.personen[id] = hof ? { ...person, vulgoname: "Lindenhofer" } : person;
  }
  paare.forEach(([mann, frau, heirat, kinderIds], i) => {
    const id = `f${i}`;
    baum.familien[id] = { ...basis, id, partner1Id: mann, partner2Id: frau, kinderIds, ereignisse: [e("heirat", heirat)] };
    [mann, frau].forEach((p) => baum.personen[p]!.familienIds.push(id));
    kinderIds.forEach((k) => (baum.personen[k]!.elternFamilieId = id));
  });
  return baum;
}
const kurz = (b: Stammbaum) => schlageHofgeschichteVor(b, "Lindenhofer").map((v) => [v.person?.id, v.von, v.bis, v.wie]);

describe("Hofgeschichte vorschlagen", () => {
  test("vom Vater an den Sohn mit dessen Tod", () => {
    const b = baue([["Anton", "m", 1780, 1840, true], ["Eva", "w", 1785, 1850, false], ["Josef", "m", 1810, 1870, true]], [["Anton", "Eva", 1805, ["Josef"]]]);
    expect(kurz(b)).toEqual([["Anton", 1805, 1840, "anfang"], ["Josef", 1840, 1870, "sohn"]]);
  });

  test("ist der Sohn noch ein Kind, führt die Witwe den Hof; danach bleibt offen, was niemand weiß", () => {
    const b = baue([["Anton", "m", 1840, 1880, true], ["Eva", "w", 1850, 1890, false], ["Josef", "m", 1878, undefined, true], ["Rosa", "w", 1880, 1950, false]], [["Anton", "Eva", 1875, ["Josef"]], ["Josef", "Rosa", 1903, []]]);
    expect(kurz(b)).toEqual([["Anton", 1875, 1880, "anfang"], ["Eva", 1880, 1890, "witwe"], [undefined, 1890, 1903, "offen"], ["Josef", 1903, undefined, "sohn"]]);
  });

  test("über die Tochter an den Schwiegersohn", () => {
    const b = baue([["Anton", "m", 1810, 1888, true], ["Eva", "w", 1815, 1880, false], ["Katharina", "w", 1853, 1886, true], ["Martin", "m", 1843, 1911, true]], [["Anton", "Eva", 1840, ["Katharina"]], ["Martin", "Katharina", 1884, []]]);
    expect(kurz(b)).toEqual([["Anton", 1840, 1888, "anfang"], ["Martin", 1888, 1911, "schwiegerkind"]]);
  });

  test("stirbt der Sohn vor dem Vater, gilt die Hochzeit als Übergabe", () => {
    const b = baue([["Anton", "m", 1810, 1890, true], ["Eva", "w", 1815, 1880, false], ["Josef", "m", 1845, 1886, true], ["Rosa", "w", 1850, 1920, false]], [["Anton", "Eva", 1835, ["Josef"]], ["Josef", "Rosa", 1875, []]]);
    expect(kurz(b)).toEqual([["Anton", 1835, 1875, "anfang"], ["Josef", 1875, 1886, "sohn"]]);
  });

  test("von Geschwistern ohne bekannte Eltern am Hof nur jemand", () => {
    const b = baue([["Vater", "m", 1790, 1850, false], ["Mutter", "w", 1795, 1850, false], ["Franz", "m", 1829, 1907, true], ["Maria", "w", 1825, 1916, true]], [["Vater", "Mutter", 1820, ["Maria", "Franz"]]]);
    expect(kurz(b)).toEqual([["Franz", 1853, 1907, "anfang"]]);
  });

  test("ohne passenden Vulgonamen nichts", () => {
    expect(schlageHofgeschichteVor(leererStammbaum("Probe", ""), "Lindenhofer")).toEqual([]);
  });
});
