import { describe, expect, test } from "vitest";
import type { Baumbild } from "@/model/baumlayout";
import { neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { berechneGesamtbild } from "@/model/gesamtlayout";
import { punkteAus } from "@/model/richtung";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber } from "./muster";

/** Wo eine waagrechte Linie einer Familie eine senkrechte einer anderen kreuzt. */
function kreuzungen({ linien }: Baumbild): number {
  const strecken = linien
    .filter((l) => l.art === "kind")
    .flatMap(({ pfad, familieId }) => {
      const punkte = punkteAus(pfad);
      return punkte.slice(1).map((p, i) => ({ familieId, von: punkte[i]!, bis: p }));
    });
  const stellen = new Set<string>();
  for (const h of strecken) {
    if (Math.abs(h.von.y - h.bis.y) > 0.01) continue;
    const [links, rechts] = [Math.min(h.von.x, h.bis.x), Math.max(h.von.x, h.bis.x)];
    for (const s of strecken) {
      if (s.familieId === h.familieId || Math.abs(s.von.x - s.bis.x) > 0.01) continue;
      const [oben, unten] = [Math.min(s.von.y, s.bis.y), Math.max(s.von.y, s.bis.y)];
      if (s.von.x > links + 1 && s.von.x < rechts - 1 && h.von.y > oben + 1 && h.von.y < unten - 1) stellen.add(`${h.familieId} ${s.von.x.toFixed()}`);
    }
  }
  return stellen.size;
}

/** Aus „vater+mutter: kind kind“ je Familie; „m“ und „w“ am Anfang sagen das Geschlecht. */
function familien(...zeilen: string[]): Stammbaum {
  let stand: Stammbaum = { ...baum, personen: {}, familien: {} };
  const person = (id: string) => stand.personen[id] ?? { ...neuePerson({ vorname: id, geschlecht: id[0] as "m" | "w" }, urheber), id };
  for (const zeile of zeilen) {
    const [paar, kinder] = zeile.split(": ") as [string, string];
    const [a, b] = paar.split("+") as [string, string];
    stand = speicherePerson(stand, person(a), urheber);
    stand = verknuepfe(stand, a, person(b), "partner", urheber);
    const familieId = stand.personen[a]!.familienIds.at(-1)!;
    for (const kind of kinder.split(" ")) stand = verknuepfe(stand, a, person(kind), "kind", urheber, familieId);
  }
  return stand;
}

/** Zwei Geschwisterpaare heiraten über Kreuz: ohne Kreuzung nicht zu zeichnen. */
const ueberKreuz = familien("mA+wA: m1 w2", "mB+wB: w1 m2", "m1+w1: m3", "m2+w2: m4");

describe("Ganzer Stammbaum ohne Gewirr", () => {
  test("Eingeheiratete mit eigenen Eltern und Geschwistern: keine Kreuzung, wo keine sein muss", () => {
    const stand = familien("mA+wA: m1 m2 m3", "mB+wB: w1 w2", "m1+w1: m4 w4", "m3+w3: m5", "mC+wC: w3 w5");
    expect(kreuzungen(berechneGesamtbild(stand))).toBe(0);
  });

  test("Wo sich Linien kreuzen müssen, springt eine im Bogen über die andere", () => {
    const bild = berechneGesamtbild(ueberKreuz);
    expect(kreuzungen(bild)).toBe(1);
    expect(bild.linien.some((l) => l.pfad.includes("Q"))).toBe(true);
    expect(berechneGesamtbild(baum).linien.every((l) => l.familieId)).toBe(true);
  });

  test("Zwischen Geschwistern stehen nur sie und ihre Partner", () => {
    const { kaesten } = berechneGesamtbild(familien("mA+wA: m1 m2 m3", "m1+w1: m4 m5", "m2+w2: m6", "m3+w3: m7 m8"));
    const reihe = (ids: string[]) => {
      const x = new Map(kaesten.map((k) => [k.personId, k.x]));
      return [...ids].sort((a, b) => x.get(a)! - x.get(b)!);
    };
    expect(reihe(["m8", "m5", "m6", "m4", "m7"])).toEqual(["m4", "m5", "m6", "m7", "m8"]);
    const x = (id: string) => kaesten.find((k) => k.personId === id)!.x;
    // Zwischen Vettern ist deutlich mehr Platz als zwischen Geschwistern.
    expect(x("m6") - x("m5")).toBeGreaterThan(x("m5") - x("m4") + 40);
  });

  test("Neue Angaben zu einer Person ändern die Anordnung nicht, neue Verwandte schon", () => {
    const vorher = berechneGesamtbild(baum);
    const anders = { ...baum, personen: { ...baum.personen, p_peter: { ...baum.personen.p_peter!, vorname: "Paul" } } };
    expect(berechneGesamtbild(anders).kaesten).toEqual(vorher.kaesten);
    const mehr = verknuepfe(baum, "p_peter", neuePerson({ vorname: "Neu", geschlecht: "w" }, urheber), "kind", urheber);
    expect(berechneGesamtbild(mehr).kaesten).toHaveLength(vorher.kaesten.length + 1);
  });
});

describe("Nach Familien getrennt", () => {
  const getrennt = (stand: Stammbaum) => berechneGesamtbild(stand, undefined, false, "runter", true);

  test("nichts kreuzt sich; die Frau steht bei den Eltern und beim Mann, beide Stellen verweisen aufeinander", () => {
    const bild = getrennt(ueberKreuz);
    expect(kreuzungen(bild)).toBe(0);
    expect(new Set(bild.kaesten.map((k) => k.personId)).size).toBe(Object.keys(ueberKreuz.personen).length);
    const zweimal = bild.kaesten.filter((k) => k.doppelt);
    expect(zweimal.map((k) => k.personId).sort()).toEqual(["w1", "w1", "w2", "w2"]);
    const nach = new Map(bild.kaesten.map((k) => [k.schluessel, k]));
    expect(nach.size).toBe(bild.kaesten.length);
    for (const k of zweimal) {
      const andere = nach.get(k.doppelt!.andere)!;
      expect(andere.personId).toBe(k.personId);
      expect(andere.doppelt!.andere).toBe(k.schluessel);
      expect(andere.doppelt!.hier).not.toBe(k.doppelt!.hier);
    }
  });

  test("Hat nur einer der beiden Eltern im Stammbaum, steht niemand zweimal da", () => {
    expect(getrennt(familien("mA+wA: w1", "m1+w1: m2")).kaesten.some((k) => k.doppelt)).toBe(false);
  });

  test("Führt die Verwandtschaft im Kreis, fehlt trotzdem niemand", () => {
    const bild = getrennt(familien("m1+w1: m2", "m3+w3: w2", "m2+w2: m4", "m4+w4: m5 w5", "m5+w1: m6"));
    expect(new Set(bild.kaesten.map((k) => k.personId)).size).toBe(11);
  });
});
