import { describe, expect, test } from "vitest";
import { elternVon } from "@/model/abfragen";
import { berechneBaum, KASTEN, type Baumbild } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { istLiegend, mitRundenEcken, punkteAus, RICHTUNGEN, type Richtung } from "@/model/richtung";
import { baum } from "./muster";

const imBaum = (richtung: Richtung) => berechneBaum(baum, "p_friedrich", { mitPartnern: true, richtung });
const imGesamtbild = (richtung: Richtung) => berechneGesamtbild(baum, "p_friedrich", false, richtung);
const getrennt = (richtung: Richtung) => berechneGesamtbild(baum, "p_friedrich", false, richtung, true);

/** Wie weit unten im Sinn der Richtung etwas steht: bei Nachkommen immer mehr als bei ihren Eltern. */
const tiefe = (r: Richtung, { x, y }: { x: number; y: number }) => ({ runter: y, hoch: -y, rechts: x, links: -x })[r];

describe.each(RICHTUNGEN.map((r) => r.wert))("Richtung %s", (richtung) => {
  test.each([["Baum", imBaum, KASTEN], ["Gesamtbild", imGesamtbild, KLEINER_KASTEN], ["Getrennt", getrennt, KLEINER_KASTEN]] as const)("%s", (_, rechne, mass) => {
    const bild: Baumbild = rechne(richtung);
    for (const [i, a] of bild.kaesten.entries()) {
      for (const b of bild.kaesten.slice(i + 1)) {
        const frei = Math.abs(a.x - b.x) > mass.breite - 0.01 || Math.abs(a.y - b.y) > mass.hoehe - 0.01;
        expect(frei, `${a.schluessel} / ${b.schluessel}`).toBe(true);
      }
    }
    // Alle Kästchen liegen im Rahmen.
    const { x, y, breite, hoehe } = bild.rahmen;
    for (const k of bild.kaesten) {
      expect(k.x - mass.breite / 2).toBeGreaterThanOrEqual(x - 0.01);
      expect(k.x + mass.breite / 2).toBeLessThanOrEqual(x + breite + 0.01);
      expect(k.y - mass.hoehe / 2).toBeGreaterThanOrEqual(y - 0.01);
      expect(k.y + mass.hoehe / 2).toBeLessThanOrEqual(y + hoehe + 0.01);
    }
    const lage = new Map(bild.kaesten.filter((k) => !k.fehlt && !k.doppelt).map((k) => [k.personId, k]));
    for (const [id, k] of lage) {
      for (const e of elternVon(baum, baum.personen[id]!)) {
        const oben = lage.get(e.id);
        if (oben) expect(tiefe(richtung, k)).toBeGreaterThan(tiefe(richtung, oben));
      }
    }
    // Jede Linie zu einem Kind endet genau bei einem Kästchen und verläuft nur waagrecht und senkrecht.
    for (const l of bild.linien) {
      const punkte = punkteAus(l.pfad);
      punkte.slice(1).forEach((p, i) => expect(Math.abs(p.x - punkte[i]!.x) < 0.01 || Math.abs(p.y - punkte[i]!.y) < 0.01, l.schluessel).toBe(true));
      const ende = punkte.at(-1)!;
      expect(bild.kaesten.some((k) => Math.hypot(k.x - ende.x, k.y - ende.y) < 0.01), l.schluessel).toBe(true);
    }
    // Das Paarzeichen steht in der Lücke, nicht auf einem Kästchen.
    for (const { zeichen: z } of bild.linien) {
      if (!z) continue;
      const halb = istLiegend(richtung) ? { x: 0, y: 14 } : { x: 18, y: 0 };
      expect(bild.kaesten.some((k) => Math.abs(k.x - z.x) < mass.breite / 2 + halb.x && Math.abs(k.y - z.y) < mass.hoehe / 2 + halb.y)).toBe(false);
    }
  });
});

describe("Runde Ecken", () => {
  test("Anfang und Ende bleiben, die Ecke wird zum Bogen", () => {
    expect(mitRundenEcken("M0,0L0,100L200,100")).toBe("M0,0L0,82Q0,100 18,100L200,100");
  });
  test("Auf kurzen Stücken ist der Radius kleiner, geradeaus und bei doppelten Punkten gibt es keinen", () => {
    expect(mitRundenEcken("M0,0L0,100L10,100L10,200")).toBe("M0,0L0,95Q0,100 5,100L5,100Q10,100 10,105L10,200");
    expect(mitRundenEcken("M0,0L0,50L0,50L0,100")).toBe("M0,0L0,50L0,100");
  });
  test("Der Bogen über eine fremde Linie bleibt", () => {
    expect(mitRundenEcken("M0,0L0,50L91,50Q100,32 109,50L200,50L200,90")).toBe("M0,0L0,32Q0,50 18,50L91,50Q100,32 109,50L182,50Q200,50 200,68L200,90");
  });
  test("In allen Bildern gültig", () => {
    for (const { wert } of RICHTUNGEN) for (const { pfad } of [...imBaum(wert).linien, ...imGesamtbild(wert).linien]) expect(mitRundenEcken(pfad)).not.toContain("NaN");
  });
});
