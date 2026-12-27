import { describe, expect, it } from "vitest";
import { ereignis } from "@/model/abfragen";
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
