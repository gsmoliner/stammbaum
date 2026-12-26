import { describe, expect, it } from "vitest";
import { ereignis } from "@/model/abfragen";
import { berechneKreis, deckeTafel, stelleTafel } from "@/model/familientisch";
import { berechneGleichesAlter, standMit } from "@/model/gleichesalter";
import type { Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const jahrVon = (p: Stammbaum["personen"][string], art: "geburt" | "tod") => {
  const d = ereignis(p, art)?.datum;
  return d?.art === "genau" ? d.von?.j : undefined;
};

describe("Im gleichen Alter", () => {
  it("zeigt niemanden vor der Geburt oder nach dem Tod als lebend", () => {
    let geprueft = 0;
    for (const person of Object.values(baum.personen)) {
      for (const l of berechneGleichesAlter(baum, person, 4).leben) {
        const tod = jahrVon(l.person, "tod");
        for (let a = 0; a <= 100; a++) {
          const s = standMit(l, a);
          if (s.zustand !== "lebt") continue;
          geprueft++;
          if (tod !== undefined) expect(s.jahr).toBeLessThanOrEqual(tod);
          expect(s.kinder).toBeLessThanOrEqual(l.kinder.length);
        }
      }
    }
    expect(geprueft).toBeGreaterThan(100);
  });
});

describe("Familientisch", () => {
  it("setzt nur, wer in dem Jahr gelebt hat, jede Person einmal und auf einen eigenen Platz", () => {
    for (const person of Object.values(baum.personen).filter((_, i) => i % 3 === 0)) {
      const kreis = berechneKreis(baum, person, 2026);
      for (let jahr = kreis.jahre.von; jahr <= 2026; jahr += 7) {
        const { gaeste } = deckeTafel(baum, kreis, jahr, 24);
        expect(new Set(gaeste.map((g) => g.person.id)).size).toBe(gaeste.length);
        for (const g of gaeste) {
          expect(jahrVon(g.person, "geburt") ?? jahr).toBeLessThanOrEqual(jahr);
          expect(jahrVon(g.person, "tod") ?? jahr).toBeGreaterThanOrEqual(jahr);
        }
      }
    }
  });
  it("hat für jede Zahl von Gästen genug Plätze, ohne dass zwei Stühle einander berühren", () => {
    for (const [breite, hochkant] of [[366, true], [1000, false], [1390, false]] as const) {
      for (let n = 1; n <= 32; n++) {
        const { plaetze } = stelleTafel(n, breite, hochkant);
        expect(plaetze).toHaveLength(n);
        plaetze.forEach((a, i) => plaetze.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(54)));
      }
    }
  });
});
