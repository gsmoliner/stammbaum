import { describe, expect, it } from "vitest";
import type { Stammbaum } from "@/model/typen";
import { berechneWanderung, jahrBei, szenen, type Stelle } from "@/model/wanderung";
import { baum as muster } from "./muster";

const lage = (lat: number, lon: number) => ({ lat, lon });
const baum: Stammbaum = {
  ...muster,
  orte: { musterdorf: lage(47, 14), beispielbach: lage(47.05, 14.1), "neustadt an der probe": lage(48.5, 16) } as unknown as Stammbaum["orte"],
};
const peter = baum.personen.p_peter!;

describe("Wanderung", () => {
  it("bringt Geburten der Reihe nach und nennt den Weg von den Eltern", () => {
    const w = berechneWanderung(baum, peter, "vorfahren");
    const jahre = w.ankuenfte.map((a) => a.jahr);
    expect(jahre).toEqual([...jahre].sort((a, b) => a - b));
    expect(w.ankuenfte.at(-1)).toMatchObject({ person: { id: "p_peter" }, ahn: 0 });
    const friedrich = w.ankuenfte.find((a) => a.person.id === "p_friedrich")!;
    expect(friedrich.ahn).toBe(1);
    expect(friedrich.wege.map((x) => [x.seite, x.elternteil.id, Math.round(x.km)])).toEqual([["vater", "p_karl", 0], ["mutter", "p_maria", 9]]);
    expect(w.weiteste?.ankunft.person.id).toBe("p_peter");
  });

  it("zählt, wer fehlt, und trennt Unbekanntes von Orten ohne Lage", () => {
    const w = berechneWanderung(baum, peter, "alle");
    // Hinterskizz und Oberprob (zweimal) haben noch keine Lage.
    expect(w.ohneLage).toBe(3);
    expect(w.ankuenfte.length + w.fehlen + w.ohneLage).toBe(Object.keys(baum.personen).length);
    expect(berechneWanderung(muster, peter, "vorfahren").ankuenfte).toEqual([]);
  });

  it("kennzeichnet ein Land als ungefähr", () => {
    const [geburt] = peter.ereignisse.filter((e) => e.art === "geburt");
    const nurLand = { ...peter, ereignisse: [{ ...geburt!, ort: "Kärnten, Österreich" }] };
    const w = berechneWanderung({ ...baum, personen: { ...baum.personen, p_peter: nurLand }, orte: { ...baum.orte, "kärnten, österreich": lage(46.7, 14) as Stammbaum["orte"][string] } }, nurLand, "vorfahren");
    expect(w.ankuenfte.at(-1)!.ort.ungefaehr).toBe(true);
    expect(w.ankuenfte[0]!.ort.ungefaehr).toBe(false);
  });

  it("wechselt den Ausschnitt nur, wenn es nötig ist, und zeigt am Schluss alles", () => {
    const w = berechneWanderung(baum, peter, "vorfahren");
    // Je größer die Fläche, desto weiter weg.
    const zoom = (s: Stelle[]) => 12 - Math.round(3 * (Math.max(...s.map((o) => o.lat)) - Math.min(...s.map((o) => o.lat))));
    const liste = szenen(w, zoom);
    expect(liste.map((s) => s.ab)).toEqual([...liste.map((s) => s.ab)].sort((a, b) => a - b));
    expect(liste.length).toBe(3);
    expect(liste[0]!.ab).toBe(0);
    for (const s of liste.slice(1)) expect(s.ab).toBeGreaterThanOrEqual(4);
    expect(new Set(liste.at(-1)!.stellen.map((s) => s.name))).toEqual(new Set(["Musterdorf", "Beispielbach", "Neustadt an der Probe"]));
    expect(szenen(w, () => 10)).toHaveLength(1);
  });

  it("läuft vom ersten bis zum letzten Jahr", () => {
    const w = berechneWanderung(baum, peter, "vorfahren");
    expect(jahrBei(w, 0)).toBe(1868);
    expect(jahrBei(w, w.dauer)).toBe(1960);
  });
});
