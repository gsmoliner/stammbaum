import { describe, expect, test } from "vitest";
import { berechneBaum } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { lebtVielleicht } from "@/model/abfragen";
import { neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { trageHeiratEin } from "@/model/heirat";
import type { Stammbaum } from "@/model/typen";
import { hiessAuch, nachAnfangsbuchstaben, nachnamen, startpersonId, vorschlaegeStammperson } from "@/model/uebersicht";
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
  // Wer durch Hochzeit anders heißt, zählt bei beiden Namen.
  const verheiratet = { ...personen[1]!, namen: [{ id: "n", name: "Ober", anlass: "heirat" as const }] };
  expect(nachnamen([verheiratet, personen[3]!])).toEqual([{ name: "Ober", anzahl: 2 }, { name: "Ziegler", anzahl: 1 }]);
  expect([hiessAuch(verheiratet, "Ober"), hiessAuch(verheiratet, "Ziegler"), hiessAuch(verheiratet, "Öller")]).toEqual([true, true, false]);
});

test("jedes Paar trägt in beiden Ansichten das passende Zeichen; Gäste sehen bei Lebenden ohne Heirat eine neutrale Linie", () => {
  const ohne = (id: string): Stammbaum => ({ ...baum, familien: { ...baum.familien, [id]: { ...baum.familien[id]!, ereignisse: [] } } });
  const art = (stand: Stammbaum, id: string, gast = false) => berechneGesamtbild(stand, undefined, gast).linien.find((l) => l.schluessel === `paar_${id}`)!;
  const geschieden = Object.values(baum.familien).filter((f) => f.ereignisse.some((e) => e.art === "scheidung"));
  expect(geschieden).toHaveLength(1);
  expect(art(baum, geschieden[0]!.id)).toMatchObject({ art: "getrennt", zeichen: { familieId: geschieden[0]!.id } });
  // Auch ohne Eintrag zur Heirat bleibt eine Scheidung eine Scheidung.
  const nurScheidung = { ...geschieden[0]!, ereignisse: geschieden[0]!.ereignisse.filter((e) => e.art !== "heirat") };
  expect(art({ ...baum, familien: { ...baum.familien, [nurScheidung.id]: nurScheidung } }, nurScheidung.id).art).toBe("getrennt");

  const f = Object.values(baum.familien).find((x) => x.id !== geschieden[0]!.id && x.partner1Id && x.partner2Id && lebtVielleicht(baum.personen[x.partner1Id]!, 2026))!;
  expect(art(baum, f.id).art).toBe("ehe");
  expect(art(ohne(f.id), f.id).art).toBe("partner");
  expect(art(ohne(f.id), f.id, true)).not.toHaveProperty("zeichen");
  const imBaum = (stand: Stammbaum, nurLesen: boolean) =>
    berechneBaum(stand, f.partner1Id!, { mitPartnern: true, nurLesen }).linien.filter((l) => l.zeichen?.familieId === f.id).map((l) => l.art);
  expect(imBaum(baum, false)).toEqual(["ehe"]);
  expect(imBaum(ohne(f.id), false)).toEqual(["partner"]);
  expect(imBaum(ohne(f.id), true)).toEqual([]);

  const danach = trageHeiratEin(ohne(f.id), f.id, urheber);
  expect(art(danach, f.id).art).toBe("ehe");
  expect(trageHeiratEin(danach, f.id, urheber)).toBe(danach);
});
