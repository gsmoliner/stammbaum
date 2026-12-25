import { expect, test } from "vitest";
import { leseDatum } from "@/model/datum";
import { berechneFilm, kamerafahrt, leuchtetAb } from "@/model/film";
import { leererStammbaum } from "@/model/leer";
import type { Person, Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const film = berechneFilm(baum, "p_peter", 2026);
const punkt = (f: typeof film, id: string) => f.punkte.find((p) => p.person.id === id)!;

test("Film: alle kommen vor, der Reihe nach, innerhalb des Bildes", () => {
  expect(film.punkte).toHaveLength(Object.keys(baum.personen).length);
  expect(film.punkte.map((p) => p.zeit)).toEqual(film.punkte.map((p) => p.zeit).sort((a, b) => a - b));
  for (const p of film.punkte) {
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeLessThanOrEqual(1);
    expect(p.y).toBeGreaterThanOrEqual(0);
    expect(p.y).toBeLessThanOrEqual(1);
    expect(p.zeit).toBeLessThan(film.weg);
  }
  for (const l of film.linien) expect(l.zeit[1]).toBeGreaterThan(l.zeit[0]);
  expect(film.held.person.id).toBe("p_peter");
});

test("Film: Jahr und Zeit passen zusammen", () => {
  const [von, bis] = film.jahre;
  for (let j = von; j < bis; j += 7) expect(film.jahrBei(film.zeitVon(j + 0.5))).toBe(j);
  expect(film.jahrBei(0)).toBe(von);
  expect(film.jahrBei(film.dauer)).toBe(bis);
});

test("Film: Der Weg der Vorfahren endet bei der Person, bevor sie groß gezeigt wird", () => {
  expect(leuchtetAb(film, film.generationen)).toBeLessThan(leuchtetAb(film, 0));
  expect(leuchtetAb(film, 0)).toBeLessThan(film.portraet);
  expect(film.portraet).toBeLessThan(film.schluss);
});

test("Film: Die Kamera bleibt im Bild und zeigt am Ende alles", () => {
  const kamera = kamerafahrt(film, 5);
  for (let t = 0; t <= film.dauer; t += 0.5) {
    const { x, y, zoom } = kamera(t);
    expect(zoom).toBeGreaterThanOrEqual(1);
    expect(Math.min(x, 1 - x, y, 1 - y)).toBeGreaterThanOrEqual(0.5 / zoom - 0.01);
  }
  expect(kamera(film.dauer).zoom).toBeCloseTo(1, 1);
});

const basis = { rev: 1, geaendert: "", geaendertVon: "" };
const person = (id: string, geburt?: string, mehr: Partial<Person> = {}): Person => ({
  ...basis, id, vorname: id, nachname: "Muster", geschlecht: "u", medienIds: [], familienIds: [],
  ereignisse: geburt ? [{ id: "g", art: "geburt", datum: leseDatum(geburt) }] : [], ...mehr,
});

test("Film: Ohne Geburtsjahr wird bei der Generation eingereiht und als ungefähr markiert", () => {
  const personen = [
    person("vater", undefined, { familienIds: ["f"] }),
    person("kind", "1880", { elternFamilieId: "f" }),
    person("geschwister", undefined, { elternFamilieId: "f" }),
    person("fremd"),
  ];
  const b: Stammbaum = {
    ...leererStammbaum("x", ""),
    personen: Object.fromEntries(personen.map((p) => [p.id, p])),
    familien: { f: { ...basis, id: "f", partner1Id: "vater", kinderIds: ["kind", "geschwister"], ereignisse: [] } },
  };
  const f = berechneFilm(b, "kind", 2026);
  expect(f.punkte.filter((p) => p.ungefaehr).map((p) => p.person.id).sort()).toEqual(["fremd", "geschwister", "vater"]);
  expect(punkt(f, "vater").zeit).toBeLessThan(punkt(f, "kind").zeit);
  expect(punkt(f, "geschwister").zeit).toBeCloseTo(punkt(f, "kind").zeit);
});

test("Film: Auch ein einzelner Mensch ohne Angaben ergibt einen Film", () => {
  const f = berechneFilm({ ...leererStammbaum("x", ""), personen: { a: person("a") } }, "a", 2026);
  expect(f.punkte).toHaveLength(1);
  expect([f.dauer, f.held.x, f.held.y, kamerafahrt(f, 3)(f.dauer).x].every(Number.isFinite)).toBe(true);
});
