import { describe, expect, test } from "vitest";
import { alleKinderVon, familienVon, geschwisterVon, partnerIn } from "@/model/abfragen";
import { berechneBaum, KASTEN, type Baumbild } from "@/model/baumlayout";
import { klappschluessel } from "@/model/geschwister";
import { punkteAus, type Richtung } from "@/model/richtung";
import type { Stammbaum } from "@/model/typen";
import { familien, fehler } from "./bilder";
import { baum } from "./muster";

const alleOffen = (stand: Stammbaum) => new Set(Object.keys(stand.personen).flatMap((id) => [klappschluessel("geschwister", id), klappschluessel("familie", id)]));
const zeige = (stand: Stammbaum, mitte: string, offen: ReadonlySet<string> = new Set(), uebereinander = false, richtung: Richtung = "runter", mitPartnern = true) =>
  berechneBaum(stand, mitte, { mitPartnern, geschwister: offen, uebereinander, richtung });
const kaesten = (bild: Baumbild, id: string) => bild.kaesten.filter((k) => k.personId === id && !k.fehlt);
const ort = (bild: Baumbild, id: string) => kaesten(bild, id)[0]!;

// m1 hat einen älteren Bruder, zwei jüngere Schwestern und je ein Halbgeschwister von Vater und Mutter; alle vier Großeltern haben Geschwister.
const gross = familien(
  "mU+wU: mF mG1", "mV+wV: wF wG2", "mW+wW: mM mG3", "mX+wX: wM wG4 mG5",
  "mF+wF: mA mOnkel wTante", "mM+wM: wA mOheim wMuhme",
  "mA+wA: mAlt m1 wJung wKlein", "mA+wB: mHalbV", "mB+wA: wHalbM",
  "m1+w1: m2 w2 m3 w3 m4", "mAlt+w4: m5 w5 m6", "wJung+m7: w6 w7", "wJung+m8: w8",
);
const ohneEltern = (() => {
  const stand = familien("mA+wA: m1 w1 m2", "w1+m3: m4 m5");
  return { ...stand, personen: Object.fromEntries(Object.entries(stand.personen).filter(([id]) => id !== "mA" && id !== "wA")) } as Stammbaum;
})();

describe("Geschwister in „Verwandte“", () => {
  test.each([["Muster", baum], ["große Familie", gross], ["Eltern unbekannt", ohneEltern]] as const)("%s: niemand fehlt, nichts verdeckt etwas", (_, stand) => {
    for (const id of Object.keys(stand.personen)) {
      const geschwister = geschwisterVon(stand, stand.personen[id]!).map((g) => g.person.id);
      for (const uebereinander of [false, true]) {
        for (const richtung of ["runter", "hoch", "rechts", "links"] as const) {
          for (const offen of [new Set<string>(), alleOffen(stand)]) {
            for (const mitPartnern of [true, false]) {
              const bild = zeige(stand, id, offen, uebereinander, richtung, mitPartnern);
              expect(fehler(bild, KASTEN), `${id} ${uebereinander} ${richtung} ${offen.size} ${mitPartnern}`).toEqual([]);
              // Die runden Knöpfe am Kästchen überdecken einander nicht.
              for (const k of bild.kaesten) {
                const orte = [...k.mehr, ...(k.klappe ? [k.klappe] : [])].map((m) => [m.x * (KASTEN.breite / 2 + 7), m.y * (KASTEN.hoehe / 2 + 7)] as const);
                orte.forEach((a, i) => orte.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `Knöpfe bei ${k.personId}, ${richtung} ${uebereinander}`).toBeGreaterThan(30)));
              }
              for (const g of geschwister) expect(kaesten(bild, g), `${g} bei ${id}`).not.toHaveLength(0);
              expect(new Set(bild.kaesten.map((k) => k.schluessel)).size).toBe(bild.kaesten.length);
              for (const l of bild.linien) for (const p of punkteAus(l.pfad)) {
                const r = bild.rahmen;
                expect(p.x >= r.x && p.x <= r.x + r.breite && p.y >= r.y && p.y <= r.y + r.hoehe, `Linie im Rahmen bei ${id}`).toBe(true);
              }
            }
          }
        }
      }
    }
    // Rechnet Tausende Bilder; auf einem ausgelasteten Rechner der Prüfung reichen die üblichen 5 Sekunden nicht.
  }, 30_000);

  test.each([false, true])("Ältere links, jüngere rechts, Halbgeschwister außen; übereinander: %s", (uebereinander) => {
    const bild = zeige(gross, "m1", undefined, uebereinander);
    const reihe = ["mHalbV", "mAlt", "m1", "wJung", "wKlein", "wHalbM"].map((id) => ort(bild, id));
    expect(reihe.map((k) => k.x)).toEqual(reihe.map((k) => k.x).sort((a, b) => a - b));
    expect(new Set(reihe.map((k) => k.y)).size).toBe(1);
    // Zu jedem führt eine Linie von den Eltern.
    for (const id of ["mHalbV", "mAlt", "wJung", "wKlein", "wHalbM"]) {
      const k = ort(bild, id);
      expect(bild.linien.some((l) => { const e = punkteAus(l.pfad).at(-1)!; return l.art === "kind" && Math.abs(e.x - k.x) < 1 && Math.abs(e.y - k.y) < 1; }), id).toBe(true);
    }
  });

  test("Partner und Kinder der Geschwister erst aufgeklappt, der Knopf ersetzt die Pfeile", () => {
    const zu = zeige(gross, "m1");
    expect(ort(zu, "mAlt").klappe).toMatchObject({ was: "familie", offen: false });
    expect(ort(zu, "mAlt").mehr.map((m) => m.wer)).not.toContain("kinder");
    expect(ort(zu, "wKlein").klappe).toBeUndefined();
    expect(kaesten(zu, "m5")).toHaveLength(0);
    const auf = zeige(gross, "m1", new Set([klappschluessel("familie", "mAlt")]));
    for (const f of familienVon(gross, gross.personen.mAlt!)) {
      for (const p of [partnerIn(gross, f, gross.personen.mAlt!)!, ...alleKinderVon(gross, f)]) expect(kaesten(auf, p.id)).toHaveLength(1);
    }
    expect(ort(auf, "mAlt").klappe).toMatchObject({ offen: true });
    expect(kaesten(auf, "w8")).toHaveLength(0);
  });

  test("Tanten und Onkel erst aufgeklappt, der Vater mit seinen links, die Mutter mit ihren rechts; die Eltern bleiben beisammen", () => {
    const zu = zeige(gross, "m1");
    expect(kaesten(zu, "mOnkel")).toHaveLength(0);
    expect(ort(zu, "mA").klappe).toMatchObject({ was: "geschwister", offen: false });
    expect(ort(zu, "mF").klappe).toMatchObject({ was: "geschwister" });
    const auf = zeige(gross, "m1", new Set(["mA", "wA"].map((id) => klappschluessel("geschwister", id))));
    const reihe = ["mOnkel", "wTante", "mA", "wA", "mOheim", "wMuhme"].map((id) => ort(auf, id).x);
    expect(reihe).toEqual([...reihe].sort((a, b) => a - b));
    expect(reihe[3]! - reihe[2]!).toBeLessThanOrEqual(ort(zu, "wA").x - ort(zu, "mA").x);
    expect((ort(auf, "mA").x + ort(auf, "wA").x) / 2).toBeCloseTo(ort(auf, "m1").x);
  });

  test("Ohne die Angabe bleibt alles, wie es war, auch die Stelle der anderen", () => {
    const [ohne, mit] = [berechneBaum(gross, "m1", { mitPartnern: true }), zeige(gross, "m1")];
    for (const k of ohne.kaesten) expect(mit.kaesten.find((m) => m.schluessel === k.schluessel)).toMatchObject({ x: k.x, y: k.y });
    expect(ohne.kaesten.some((k) => k.klappe)).toBe(false);
  });
});
