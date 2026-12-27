import { describe, expect, it } from "vitest";
import { berechneGesichter, bestesFoto, eigenesGesicht, lageImRahmen, SEITEN, type Fotogesichter } from "@/model/gesichter";
import { baum } from "./muster";

const friedrich = baum.personen.p_friedrich!;
const auf = (...kinn: number[]): Fotogesichter => ({ breite: 800, hoehe: 1000, gesichter: kinn.map((k, i) => ({ x: 200 + 300 * i, y: 400, kinn: k })) });

describe("Gesichter", () => {
  it("zeigt je Generation die Vorfahren und nur Geschwister mit Foto", () => {
    const mitFoto = new Set(["p_friedrich", "p_rosa", "p_johann"]);
    const reihen = berechneGesichter(baum, friedrich, "beide", (p) => mitFoto.has(p.id));
    expect(reihen.map((r) => r.map((g) => g.person.id))).toEqual([["p_friedrich"], ["p_karl", "p_maria"], ["p_johann", "p_theresia", "p_franz", "p_anna"]]);
    expect(reihen[0]![0]!.geschwister.map((p) => p.id)).toEqual(["p_rosa"]);
  });

  it("endet eine Generation nach dem ältesten Foto", () => {
    const reihen = berechneGesichter(baum, friedrich, "vater", (p) => p.id === "p_friedrich");
    expect(reihen.map((r) => r[0]!.person.id)).toEqual(["p_friedrich", "p_karl"]);
    expect(berechneGesichter(baum, friedrich, "mutter", () => true).map((r) => r[0]!.person.id)).toEqual(["p_friedrich", "p_maria", "p_anna"]);
  });

  it("rät nicht, wer auf einem Foto mit mehreren gleich großen Gesichtern gemeint ist", () => {
    expect(eigenesGesicht(auf(200, 190))).toBeUndefined();
    expect(eigenesGesicht(auf(200, 100))?.kinn).toBe(200);
    expect(eigenesGesicht(auf())).toBeUndefined();
    const [paar, allein] = [{ id: "paar", daten: auf(200, 190) }, { id: "allein", daten: auf(90) }];
    expect(bestesFoto([paar, allein])).toBe(allein);
    expect(bestesFoto([paar])).toBe(paar);
  });

  it("stellt Augen und Kinn bei jedem Foto auf dieselbe Höhe, ohne es zu verzerren", () => {
    const stellen = [{ breite: 800, hoehe: 1000, g: { x: 300, y: 350, kinn: 200 } }, { breite: 1600, hoehe: 1100, g: { x: 1200, y: 500, kinn: 60 } }].map(({ g, ...masse }) => {
      const l = lageImRahmen(masse, g);
      expect((l.width * SEITEN) / l.height).toBeCloseTo(masse.breite / masse.hoehe);
      const y = (wert: number) => l.top + (wert / masse.hoehe) * l.height;
      return [l.left + (g.x / masse.breite) * l.width, y(g.y), y(g.y + g.kinn)].map(Math.round);
    });
    expect(stellen).toEqual([[50, 42, 74], [50, 42, 74]]);
  });
});
