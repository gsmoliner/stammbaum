import { expect, test } from "vitest";
import { nachkommenIds, vorfahrenIds } from "@/model/abfragen";
import { berechneHerkunft, generationsname, herkunftsort } from "@/model/herkunft";
import { BLATT, berechneJahresringe } from "@/model/jahresringe";
import { berechneLebenslinien, lebensspanne } from "@/model/lebenslinien";
import type { Person, Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const p = (id: string) => baum.personen[id]!;
const summe = (zahlen: number[]) => zahlen.reduce((a, b) => a + b, 0);

test("Lebenslinien: alle Vorfahren und Nachkommen einmal, Eltern beiderseits der Person", () => {
  const { linien, abstammung, jahre } = berechneLebenslinien(baum, p("p_karl"), 6);
  const ids = linien.map((l) => l.person.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of [...vorfahrenIds(baum, "p_karl"), ...nachkommenIds(baum, "p_karl")]) expect(ids).toContain(id);
  const zeile = (id: string) => linien.find((l) => l.person.id === id)!.zeile;
  expect(zeile("p_johann")).toBeLessThan(zeile("p_karl"));
  expect(zeile("p_maria")).toBeGreaterThan(zeile("p_karl"));
  expect(zeile("p_theresia")).toBeGreaterThan(zeile("p_friedrich"));
  expect(abstammung.find((a) => a.schluessel === "p_karl")).toMatchObject({ von: zeile("p_johann"), bis: zeile("p_theresia") });
  for (const l of linien) {
    expect(l.bis).toBeGreaterThanOrEqual(l.von);
    expect(l.von).toBeGreaterThanOrEqual(jahre.von);
    expect(l.bis).toBeLessThanOrEqual(jahre.bis);
  }
  const gemeinsam = (id: string) => linien.find((l) => l.person.id === id)!.gemeinsam;
  expect(gemeinsam("p_johann")).toBe(true);
  expect(gemeinsam("p_peter")).toBe(true);
});

test("Lebensspanne: Unbekanntes bleibt offen und wird nicht geraten", () => {
  // Tod nur als Freitext: gesichert ist das Leben bis zum letzten bekannten Ereignis.
  const vermisst = lebensspanne(baum, p("p_karljun"))!;
  expect(vermisst).toMatchObject({ bisOffen: true, lebt: false, vonOffen: false });
  expect(vermisst.bis).toBeLessThan(1945.2);
  // „zwischen 1880 und 1885“: 1885 war sie sicher schon da.
  expect(lebensspanne(baum, p("p_rosalia"))).toMatchObject({ von: 1885, vonOffen: true });
  expect(lebensspanne(baum, p("p_ignaz"))).toBeUndefined();
  expect(berechneLebenslinien(baum, p("p_ignaz"), 2)).toMatchObject({ linien: [], ohneJahr: 1 });
});

test("Herkunft: die Anteile ergeben zusammen das Ganze, jeder Strom endet bei der Person", () => {
  const { stationen, fluesse, ursprung } = berechneHerkunft(baum, p("p_peter"), 5);
  expect(summe(ursprung.map((u) => u.anteil))).toBeCloseTo(1);
  const selbst = stationen.find((s) => s.generation === 0)!;
  expect(summe(fluesse.filter((f) => f.bis.x === selbst.x).map((f) => f.dicke))).toBeCloseTo(selbst.hoehe);
  // Von Gertrude sind keine Eltern bekannt: Ihre Hälfte entspringt bei ihr. Von Johann, Theresia, Franz und Anna je ein Achtel.
  const anteil = (ort: string) => ursprung.find((u) => u.ort === ort)!.anteil;
  expect([anteil("Neustadt an der Probe"), anteil("Beispielbach"), anteil("Musterdorf"), anteil("Hinterskizz")]).toEqual([0.5, 0.25, 0.125, 0.125]);
  for (const a of stationen) for (const b of stationen) {
    if (a !== b && a.generation === b.generation) expect(a.y + a.hoehe <= b.y || b.y + b.hoehe <= a.y).toBe(true);
  }
});

test("Herkunft: Hausnummer, Land und Vulgoname gehören nicht zum Ort, dieselbe Lage ist ein Ort", () => {
  const mit = (ort: string, art: "geburt" | "tod" = "geburt"): Person => ({ ...p("p_ignaz"), ereignisse: [{ id: "e", art, ort }] });
  expect(herkunftsort(baum, mit("Musterdorf 7 vlg. Probe, Land, Staat")).ort).toBe("Musterdorf");
  expect(herkunftsort(baum, mit("Musterdorf", "tod")).beleg).toBe("Tod");
  expect(herkunftsort(baum, p("p_ignaz"))).toEqual({ ort: "Ort unbekannt" });
  const lage = { lat: 1, lon: 2, quelle: "hand" as const };
  const gleich: Stammbaum = { ...baum, orte: { musterdorf: { name: "Musterdorf", ...lage }, hinterskizz: { name: "Hinterskizz", ...lage } } };
  const orte = berechneHerkunft(gleich, p("p_karl"), 3).stationen.filter((s) => s.generation === 1);
  expect(orte).toHaveLength(1);
  expect(orte[0]!.ahnen).toHaveLength(2);
});

test("Generationen heißen wie im Alltag", () => {
  expect([1, 2, 3, 4, 5].map(generationsname)).toEqual(["Eltern", "Großeltern", "Urgroßeltern", "Ururgroßeltern", "3× Urgroßeltern"]);
});

test("Jahresringe: lückenlos nach außen, mehr Geburten ergeben breitere Ringe", () => {
  const { ringe, punkte, geburten, ohneTag, kriege } = berechneJahresringe(baum, p("p_karl"), 2026);
  ringe.slice(1).forEach((r, i) => {
    expect(r.innen).toBeCloseTo(ringe[i]!.aussen);
    expect(r.jahrzehnt).toBe(ringe[i]!.jahrzehnt + 10);
  });
  expect(ringe.at(-1)!.jahrzehnt).toBe(2020);
  expect(ringe.at(-1)!.aussen).toBeCloseTo(BLATT.holz);
  expect(summe(ringe.map((r) => r.geburten))).toBe(geburten);
  const nachZahl = [...ringe].sort((a, b) => a.geburten - b.geburten);
  expect(nachZahl.at(-1)!.aussen - nachZahl.at(-1)!.innen).toBeGreaterThan(nachZahl[0]!.aussen - nachZahl[0]!.innen);
  expect(punkte.filter((x) => x.art === "geburt")).toHaveLength(geburten - ohneTag);
  // 21. Juni: fast am unteren Ende.
  const karl = punkte.find((x) => x.nah === "selbst")!;
  expect(karl.winkel).toBeCloseTo(Math.PI * (5 / 6 + 20 / 186), 2);
  expect(punkte.filter((x) => x.nah === "kind")).toHaveLength(4);
  expect(kriege.map((k) => k.name)).toEqual(["Erster Weltkrieg", "Zweiter Weltkrieg"]);
});

test("Jahresringe eines leeren Stammbaums stürzen nicht ab", () => {
  const { ringe, punkte } = berechneJahresringe({ ...baum, personen: {}, familien: {} }, undefined, 2026);
  expect(ringe).toHaveLength(1);
  expect(punkte).toEqual([]);
});
