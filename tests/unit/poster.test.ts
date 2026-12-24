import { expect, test } from "vitest";
import { berechneGesamtbild } from "@/model/gesamtlayout";
import { alsEinBlatt, KLEBERAND, posterstelle, teileAuf } from "@/model/poster";
import { RICHTUNGEN } from "@/model/richtung";
import { nurVorfahren } from "@/model/zweig";
import { baum, verknuepfungsfehler } from "./muster";

const bild = berechneGesamtbild(baum);

test("Jede Stelle des Posters liegt auf einem Blatt, Nachbarn zeigen denselben Streifen", () => {
  for (const { wert } of RICHTUNGEN) {
    const b = berechneGesamtbild(baum, undefined, false, wert);
    for (const papier of ["a4", "a3"] as const) {
      const p = teileAuf(b, 16, papier);
      expect(p.blaetter.length).toBeGreaterThan(1);
      for (const k of b.kaesten) {
        const { x, y } = posterstelle(b, p.mm, k.x, k.y);
        const auf = p.blaetter.filter((s) => x >= s.x && x < s.x + p.nutzbar.breite && y >= s.y && y < s.y + p.nutzbar.hoehe);
        expect(auf.length, k.schluessel).toBeGreaterThan(0);
        for (const s of auf) expect(s.kaesten).toContain(k);
      }
      for (const s of p.blaetter) {
        const nachbar = p.blaetter.find((t) => t.reihe === s.reihe && t.spalte === s.spalte - 1);
        expect(s.links).toBe(!!nachbar);
        if (nachbar) expect(nachbar.x + p.nutzbar.breite - s.x).toBeCloseTo(KLEBERAND);
      }
    }
  }
});

test("Leere Blätter fallen weg, die Nummern bleiben an ihrer Stelle", () => {
  const weit = { ...bild, kaesten: [bild.kaesten[0]!, { ...bild.kaesten[0]!, x: bild.kaesten[0]!.x + 9000 }], linien: [], rahmen: { ...bild.rahmen, breite: 12000 } };
  const p = teileAuf(weit, 8, "a4");
  expect(p.blaetter.length).toBe(2);
  expect(p.spalten).toBeGreaterThan(4);
  expect(p.blaetter[1]!.spalte).toBeGreaterThan(2);
  expect(p.blaetter[1]!.links).toBe(false);
});

test("Ein großes Blatt: Schrift und Größe hängen zusammen", () => {
  const klein = alsEinBlatt(bild, 6);
  expect(klein.blaetter).toHaveLength(1);
  expect(alsEinBlatt(bild, 12).breite - 12).toBeCloseTo((klein.breite - 12) * 2);
});

test("Nur die Vorfahren: ohne Geschwister und Kinder, Verknüpfungen stimmen", () => {
  const zweig = nurVorfahren(baum, "p_friedrich");
  expect(Object.keys(zweig.personen)).toContain("p_johann");
  expect(Object.keys(zweig.personen)).not.toContain("p_peter");
  expect(Object.keys(zweig.personen)).not.toContain("p_ingrid");
  expect(Object.keys(zweig.personen)).not.toContain("p_elisabeth");
  expect(verknuepfungsfehler(zweig)).toEqual([]);
});
