import { describe, expect, test } from "vitest";
import { berechneBaum, KASTEN, type Baumbild } from "@/model/baumlayout";
import { neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { punkteAus } from "@/model/richtung";
import { staple } from "@/model/stapel";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber } from "./muster";

/** Aus „vater+mutter: kind kind“ je Familie; „?“ für einen unbekannten Elternteil. */
function familien(...zeilen: string[]): Stammbaum {
  let stand: Stammbaum = { ...baum, personen: {}, familien: {} };
  const person = (id: string) => stand.personen[id] ?? { ...neuePerson({ vorname: id, geschlecht: id[0] as "m" | "w" }, urheber), id };
  for (const zeile of zeilen) {
    const [paar, kinder] = zeile.split(": ") as [string, string?];
    const [a, b] = paar.split("+") as [string, string?];
    stand = speicherePerson(stand, person(a), urheber);
    if (b) stand = verknuepfe(stand, a, person(b), "partner", urheber);
    const familieId = b ? stand.personen[a]!.familienIds.at(-1)! : undefined;
    for (const kind of kinder?.split(" ") ?? []) stand = verknuepfe(stand, a, person(kind), "kind", urheber, familieId);
  }
  return stand;
}

/** Was in keinem Bild vorkommen darf: Kästchen übereinander, oder eine Linie zu Kindern läuft durch ein fremdes Kästchen. */
function fehler({ kaesten, linien }: Baumbild, { breite, hoehe }: { breite: number; hoehe: number }): string[] {
  const alle: string[] = [];
  kaesten.forEach((a, i) => kaesten.slice(i + 1).forEach((b) => {
    if (Math.abs(a.x - b.x) < breite - 1 && Math.abs(a.y - b.y) < hoehe - 1) alle.push(`${a.schluessel} auf ${b.schluessel}`);
  }));
  for (const l of linien.filter((k) => k.art === "kind" || k.art === "offen")) {
    const punkte = punkteAus(l.pfad);
    // Die äußersten Stücke beginnen und enden in Kästchen, die dazugehören.
    punkte.slice(1).forEach((p, i) => {
      const q = punkte[i]!;
      for (const k of kaesten) {
        const drin = Math.max(p.x, q.x) > k.x - breite / 2 + 1 && Math.min(p.x, q.x) < k.x + breite / 2 - 1 && Math.max(p.y, q.y) > k.y - hoehe / 2 + 1 && Math.min(p.y, q.y) < k.y + hoehe / 2 - 1;
        const eigenes = [punkte[0]!, punkte.at(-1)!].some((e) => Math.abs(e.x - k.x) < breite / 2 && Math.abs(e.y - k.y) <= hoehe / 2 + 1);
        if (drin && !eigenes) alle.push(`${l.schluessel} durch ${k.schluessel}`);
      }
    });
  }
  return alle;
}

const ort = (bild: Baumbild, id: string) => bild.kaesten.find((k) => k.personId === id)!;
const linie = (bild: Baumbild, anfang: string) => punkteAus(bild.linien.find((l) => l.schluessel.startsWith(anfang))!.pfad);
const gesamt = (stand: Stammbaum, getrennt = false, richtung: "runter" | "hoch" = "runter") => berechneGesamtbild(stand, undefined, false, richtung, getrennt, true);

const dreiEhen = familien("mA+wA: m1", "m1+w1: m2 m3", "m1+w2: w4", "m1+w3: m5", "m1: m6", "mB+wB: w1");
const beideMitEltern = familien("mA+wA: m1 m2", "mB+wB: w1 w2", "m1+w1: m3 w3");

describe("Partner übereinander im ganzen Stammbaum", () => {
  test("Ein Paar steht Kante an Kante, Kinder beginnen auf einer Höhe", () => {
    const bild = gesamt(beideMitEltern);
    const [m, w] = [ort(bild, "m1"), ort(bild, "w1")];
    expect(m.x).toBe(w.x);
    expect(Math.abs(m.y - w.y)).toBe(KLEINER_KASTEN.hoehe);
    expect(Math.min(m.y, w.y)).toBe(ort(bild, "m2").y);
    expect(ort(bild, "m3").y).toBe(ort(bild, "w3").y);
  });

  test("Wer Eltern im Stammbaum hat, steht auf deren Seite, auch von unten nach oben", () => {
    const stand = familien("mA+wA: w1", "m1+w1: m2");
    expect(ort(gesamt(stand), "w1").y).toBeLessThan(ort(gesamt(stand), "m1").y);
    expect(ort(gesamt(stand, false, "hoch"), "w1").y).toBeGreaterThan(ort(gesamt(stand, false, "hoch"), "m1").y);
  });

  test("Haben beide Eltern, führt die zweite Linie seitlich vorbei bis zum richtigen Kästchen", () => {
    const bild = gesamt(beideMitEltern);
    const unten = ort(bild, "m1").y > ort(bild, "w1").y ? "m1" : "w1";
    const punkte = punkteAus(bild.linien.find((l) => l.kindId === unten)!.pfad);
    const k = ort(bild, unten);
    expect(punkte.at(-1)).toEqual({ x: k.x, y: k.y });
    expect(Math.abs(punkte.at(-2)!.x - k.x)).toBeGreaterThan(KLEINER_KASTEN.breite / 2);
  });

  test.each([["Muster", baum], ["drei Ehen", dreiEhen], ["beide mit Eltern", beideMitEltern]] as const)("%s: niemand fehlt, nichts verdeckt etwas", (_, stand) => {
    for (const getrennt of [false, true]) {
      for (const richtung of ["runter", "hoch"] as const) {
        const bild = gesamt(stand, getrennt, richtung);
        expect(fehler(bild, KLEINER_KASTEN)).toEqual([]);
        expect(new Set(bild.kaesten.map((k) => k.personId)).size).toBe(Object.keys(stand.personen).length);
      }
    }
  });

  test("Bei mehreren Ehen geht jede Linie zu den Kindern von einer eigenen Stelle aus, und die Zeichen liegen auseinander", () => {
    const bild = gesamt(dreiEhen);
    const ende = (kind: string) => {
      const punkte = punkteAus(bild.linien.find((l) => l.kindId === kind)!.pfad);
      const fuss = Math.max(...["m1", "w1", "w2", "w3"].map((id) => ort(bild, id).y)) + KLEINER_KASTEN.hoehe / 2;
      return punkte.filter((p, i) => p.y <= fuss || punkte[i - 1]!.y <= fuss).at(-1)!.x;
    };
    expect(new Set(["m2", "w4", "m5", "m6"].map(ende)).size).toBe(4);
    const zeichen = bild.linien.flatMap((l) => (l.zeichen && [ort(bild, "m1").x - l.zeichen.x > -200] ? [l.zeichen] : []));
    zeichen.forEach((a, i) => zeichen.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(36)));
  });

  test("Mehrere Partner stehen nach der Zeit, die Person nach dem ersten", () => {
    const heirat = (stand: Stammbaum, partner: string, jahr: number): Stammbaum => {
      const f = stand.familien[stand.personen[partner]!.familienIds[0]!]!;
      return { ...stand, familien: { ...stand.familien, [f.id]: { ...f, ereignisse: [{ id: `h${jahr}`, art: "heirat", datum: leseDatum(String(jahr))! }] } } };
    };
    const stand = heirat(heirat(heirat(familien("m1+w1: m2", "m1+w2: m3", "m1+w3: m4"), "w1", 1930), "w2", 1910), "w3", 1920);
    const nachHoehe = (bild: Baumbild) => ["m1", "w1", "w2", "w3"].sort((a, b) => ort(bild, a).y - ort(bild, b).y);
    expect(nachHoehe(gesamt(stand))).toEqual(["w2", "m1", "w3", "w1"]);
    expect(nachHoehe(berechneBaum(stand, "m1", { mitPartnern: true, uebereinander: true }))).toEqual(["w2", "m1", "w3", "w1"]);
  });

  test("Liegend ändert sich nichts, dort stehen Partner ohnehin übereinander", () => {
    expect(berechneGesamtbild(baum, undefined, false, "rechts", false, true)).toEqual(berechneGesamtbild(baum, undefined, false, "rechts"));
  });
});

describe("Partner übereinander im Baum", () => {
  const zeige = (stand: Stammbaum, mitte: string, richtung: "runter" | "hoch" = "runter") => berechneBaum(stand, mitte, { mitPartnern: true, richtung, uebereinander: true });

  test("Zu sehen sind dieselben Kästchen und Linien wie nebeneinander", () => {
    for (const id of Object.keys(baum.personen)) {
      const [a, b] = [berechneBaum(baum, id, { mitPartnern: true }), zeige(baum, id)];
      expect(b.kaesten.map((k) => k.schluessel)).toEqual(a.kaesten.map((k) => k.schluessel));
      expect(b.linien.length).toBe(a.linien.length);
      expect(b.linien.map((l) => l.art).sort()).toEqual(a.linien.map((l) => l.art).sort());
    }
  });

  test.each([["Muster", baum], ["drei Ehen", dreiEhen], ["beide mit Eltern", beideMitEltern]] as const)("%s: von jeder Person aus verdeckt nichts etwas", (_, stand) => {
    for (const id of Object.keys(stand.personen)) for (const richtung of ["runter", "hoch"] as const) expect(fehler(zeige(stand, id, richtung), KASTEN)).toEqual([]);
  });

  test("Vater und Mutter in einer Spalte, die Großeltern beider darüber nebeneinander", () => {
    const bild = zeige(beideMitEltern, "m3");
    expect(ort(bild, "m1").x).toBe(ort(bild, "w1").x);
    expect(ort(bild, "mA").y).toBe(ort(bild, "mB").y);
    expect(ort(bild, "mA").x).toBeLessThan(ort(bild, "mB").x);
    const zuMutter = linie(bild, `kind_${ort(bild, "w1").schluessel}`);
    expect(zuMutter.at(-1)).toEqual({ x: ort(bild, "w1").x, y: ort(bild, "w1").y });
  });

  test("Mit zwei Elternpaaren führen zwei Linien zum Kind", () => {
    let stand = familien("m1+w1: m2", "m3+w3");
    const paar = stand.personen.m3!.familienIds[0]!;
    stand = { ...stand, personen: { ...stand.personen, m2: { ...stand.personen.m2!, weitereElternFamilieId: paar } } };
    const bild = zeige(stand, "m2");
    expect(fehler(bild, KASTEN)).toEqual([]);
    const enden = bild.linien.filter((l) => l.schluessel.startsWith(`kind_${ort(bild, "m2").schluessel}`)).map((l) => punkteAus(l.pfad).at(-1)!.x);
    expect(new Set(enden).size).toBe(2);
  });
});

test("Zwei in einer Spalte, die kein Paar sind, berühren sich nicht", () => {
  const { lagen } = staple(["a", "x", "b", "c"], new Map(), [
    { schluessel: "1", wer: ["x", "a"], kinder: true },
    { schluessel: "2", wer: ["x", "b"], kinder: true },
    { schluessel: "3", wer: ["x", "c"], kinder: true },
  ], 100);
  expect([...lagen.values()]).toEqual([0, 1, 2, 3.25]);
});
