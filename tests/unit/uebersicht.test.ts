import { describe, expect, test } from "vitest";
import { berechneBaum } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import type { Stammbaum } from "@/model/typen";
import { nachAnfangsbuchstaben, nachnamen, startpersonId, vorschlaegeStammperson } from "@/model/uebersicht";
import { baum, urheber } from "./muster";

const ohneStammperson = { ...baum, meta: { ...baum.meta, stammpersonId: undefined } };

function pruefeBild(stand: Stammbaum) {
  const { kaesten } = berechneGesamtbild(stand);
  expect(kaesten.map((k) => k.personId).sort()).toEqual(Object.keys(stand.personen).sort());
  for (const [i, a] of kaesten.entries()) {
    for (const b of kaesten.slice(i + 1)) {
      // Kleiner Spielraum für Rundung beim Ausrichten.
      const frei = Math.abs(a.x - b.x) > KLEINER_KASTEN.breite - 0.01 || Math.abs(a.y - b.y) >= KLEINER_KASTEN.hoehe;
      expect(frei, `${a.personId} / ${b.personId}`).toBe(true);
    }
  }
  return new Map(kaesten.map((k) => [k.personId, k]));
}

describe("Gesamtbild", () => {
  test("zeigt jede Person genau einmal, Paare nebeneinander, Kinder unter den Eltern", () => {
    const lage = pruefeBild(baum);
    for (const f of Object.values(baum.familien)) {
      const [a, b] = [f.partner1Id, f.partner2Id].flatMap((id) => (id ? [lage.get(id)!] : []));
      if (a && b) expect(a.y).toBe(b.y);
      for (const kind of f.kinderIds) if (a) expect(lage.get(kind)!.y).toBeGreaterThan(a.y);
    }
  });

  test("kommt mit Einzelnen, leerem Baum und der Heirat eines Stiefkinds zurecht", () => {
    expect(berechneGesamtbild({ ...baum, personen: {}, familien: {} }).kaesten).toEqual([]);
    const [a, b, c] = ["m", "w", "w"].map((g) => neuePerson({ vorname: "X", geschlecht: g as "m" | "w" }, urheber));
    let stand: Stammbaum = speicherePerson({ ...baum, personen: {}, familien: {} }, a!, urheber);
    pruefeBild(stand);
    stand = verknuepfe(stand, a!.id, b!, "partner", urheber);
    stand = verknuepfe(stand, b!.id, c!, "kind", urheber);
    stand = verknuepfe(stand, a!.id, c!, "partner", urheber);
    pruefeBild(stand);
  });
});

describe("Startperson", () => {
  test("die gewählte Stammperson gilt, sonst jemand mit vielen Angehörigen", () => {
    expect(startpersonId(baum)).toBe(baum.meta.stammpersonId);
    const [erster, ...weitere] = vorschlaegeStammperson(ohneStammperson);
    expect(startpersonId(ohneStammperson)).toBe(erster!.person.id);
    expect(weitere.every((v) => v.angehoerige <= erster!.angehoerige)).toBe(true);
    expect(startpersonId({ ...ohneStammperson, personen: {} })).toBeUndefined();
  });

  test("von einem Paar wird nur eine Person vorgeschlagen", () => {
    const ids = vorschlaegeStammperson(baum, 6).map((v) => v.person.id);
    for (const f of Object.values(baum.familien)) {
      expect(ids.includes(f.partner1Id ?? "") && ids.includes(f.partner2Id ?? "")).toBe(false);
    }
  });
});

test("Liste: nach Nachname geordnet, Umlaute beim Grundbuchstaben, ohne Nachnamen zuletzt", () => {
  const p = (vorname: string, nachname: string) => neuePerson({ vorname, nachname, geschlecht: "u" }, urheber);
  const personen = [p("Ida", ""), p("Berta", "Ziegler"), p("Otto", "Öller"), p("Emil", "Ober"), p("Anna", "Öller")];
  expect(nachAnfangsbuchstaben(personen).map((a) => [a.buchstabe, a.personen.map((x) => x.vorname)])).toEqual([
    ["O", ["Emil", "Anna", "Otto"]],
    ["Z", ["Berta"]],
    ["?", ["Ida"]],
  ]);
  expect(nachnamen(personen)).toEqual([
    { name: "Ober", anzahl: 1 },
    { name: "Öller", anzahl: 2 },
    { name: "Ziegler", anzahl: 1 },
  ]);
});

test("geschiedene Paare tragen in beiden Ansichten ein Zeichen, andere nicht", () => {
  const geschieden = Object.values(baum.familien).filter((f) => f.ereignisse.some((e) => e.art === "scheidung"));
  const mitZeichen = (linien: { zeichen?: unknown }[]) => linien.filter((l) => l.zeichen).length;
  expect(geschieden).toHaveLength(1);
  expect(mitZeichen(berechneGesamtbild(baum).linien)).toBe(1);
  expect(mitZeichen(berechneBaum(baum, "p_rudolf", { mitPartnern: true }).linien)).toBe(1);
});
