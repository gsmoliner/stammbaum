import { describe, expect, test } from "vitest";
import { alterText, elternVon, familienVon, geschwisterVon, lebensjahre } from "@/model/abfragen";
import { abstaende, berechneBaum, KASTEN } from "@/model/baumlayout";
import type { Richtung } from "@/model/richtung";
import { fehlendeEltern, loeschePerson, moeglicheVerwandte, neuePerson, verknuepfe } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { suchePersonen } from "@/model/suche";
import { NEUER_TITEL, STANDARDTITEL, titelVon } from "@/model/titel";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const person = (id: string) => baum.personen[id]!;

test("Musterdaten sind in sich stimmig", () => {
  expect(verknuepfungsfehler(baum)).toEqual([]);
});

describe("Anzeige", () => {
  test("Alter", () => {
    const stichtag = leseDatum("23.12.2026")!;
    expect(alterText(person("p_maria"))).toBe("wurde 88 Jahre alt");
    expect(alterText(person("p_theresia"))).toBe("wurde 78 Jahre alt");
    expect(alterText(person("p_walter"))).toBe("wurde etwa 77 Jahre alt");
    expect(alterText(person("p_friedrich"), stichtag)).toBe("88 Jahre alt");
    expect(alterText(person("p_ignaz"), stichtag)).toBeUndefined();
  });
  test("Lebensjahre", () => {
    expect(lebensjahre(person("p_franz"))).toBe("vor 1870 – nach 1935");
    expect(lebensjahre(person("p_ingrid"))).toBe("* 1943");
    expect(lebensjahre(person("p_ignaz"))).toBe("Daten unbekannt");
  });
  test("Halbgeschwister", () => {
    const geschwister = geschwisterVon(baum, person("p_peter"));
    expect(geschwister.map((g) => [g.person.id, g.halb])).toEqual([["p_monika", true], ["p_thomas", true]]);
  });
});

describe("Suche", () => {
  const erste = (text: string) => suchePersonen(baum, text)[0]?.id;
  test.each([
    ["friedrich", "p_friedrich"],
    ["Freidrich Muster", "p_friedrich"],
    ["lindenhofer", "p_johann"],
    ["mizzi", "p_maria"],
    ["Beispiel 1922", "p_hermine"],
    ["Vorlage", "p_anna"],
  ])("%s", (text, id) => expect(erste(text)).toBe(id));

  test("alte Schreibweisen", () => {
    const p = neuePerson({ vorname: "Jürgen", nachname: "Weißmüller", geschlecht: "m" }, urheber);
    const mit = { ...baum, personen: { ...baum.personen, [p.id]: p } };
    for (const text of ["Weissmueller", "weißmüller", "Juergen"]) expect(suchePersonen(mit, text)[0]?.id).toBe(p.id);
  });
  test("Jahreszahlen gelten genau, halb getippte auch", () => {
    const jahre = (text: string) => suchePersonen(baum, text, Infinity).map((p) => p.ereignisse.filter((e) => e.art === "geburt" || e.art === "tod").map((e) => String(e.datum?.von?.j)));
    expect(jahre("1935").length).toBeGreaterThan(1);
    for (const j of jahre("1935")) expect(j).toContain("1935");
    for (const j of jahre("193")) expect(j.some((x) => x.startsWith("193"))).toBe(true);
    expect(erste("Hermine 1923")).toBeUndefined();
  });
  test("Unsinn findet nichts", () => expect(erste("xyzqw")).toBeUndefined());
});

describe("Verknüpfen und Löschen", () => {
  const neu = (geschlecht: "m" | "w", geburt?: string) =>
    neuePerson(
      { vorname: "Neu", nachname: "Muster", geschlecht, ereignisse: geburt ? [{ id: "e1", art: "geburt", datum: leseDatum(geburt) }] : [] },
      urheber,
    );

  test("Eltern einzeln ergänzen ergibt eine gemeinsame Familie", () => {
    const vater = neu("m");
    const mutter = neu("w");
    let stand = verknuepfe(baum, "p_johann", mutter, "mutter", urheber);
    expect(fehlendeEltern(stand, stand.personen.p_johann!)).toEqual(["vater"]);
    stand = verknuepfe(stand, "p_johann", vater, "vater", urheber);
    const familie = stand.familien[stand.personen.p_johann!.elternFamilieId!]!;
    expect([familie.partner1Id, familie.partner2Id]).toEqual([vater.id, mutter.id]);
    expect(verknuepfungsfehler(stand)).toEqual([]);
    expect(() => verknuepfe(stand, "p_johann", neu("m"), "vater", urheber)).toThrow();
  });

  test("Kind wird nach Geburtsdatum eingereiht", () => {
    const kind = neu("w", "1967");
    const stand = verknuepfe(baum, "p_ingrid", kind, "kind", urheber, "f_friedrich2");
    expect(stand.familien.f_friedrich2!.kinderIds).toEqual(["p_monika", kind.id, "p_thomas"]);
    expect(verknuepfungsfehler(stand)).toEqual([]);
  });

  test("zwei Kinder ohne bekannten zweiten Elternteil landen in derselben Familie", () => {
    let stand = verknuepfe(baum, "p_rosa", neu("m"), "kind", urheber);
    stand = verknuepfe(stand, "p_rosa", neu("w"), "kind", urheber);
    expect(stand.personen.p_rosa!.familienIds).toHaveLength(1);
    expect(verknuepfungsfehler(stand)).toEqual([]);
  });

  test("Partner ergänzen", () => {
    const stand = verknuepfe(baum, "p_monika", neu("m"), "partner", urheber);
    expect(stand.familien[stand.personen.p_monika!.familienIds[0]!]!.partner2Id).toBe("p_monika");
    expect(verknuepfungsfehler(stand)).toEqual([]);
  });

  test("Kreise werden nicht angeboten", () => {
    const ids = (art: "vater" | "kind") => moeglicheVerwandte(baum, person("p_johann"), art).map((p) => p.id);
    expect(ids("vater")).not.toContain("p_friedrich");
    expect(ids("vater")).not.toContain("p_theresia");
    expect(ids("vater")).toContain("p_ignaz");
    expect(ids("kind")).not.toContain("p_maria");
  });

  test.each(Object.keys(baum.personen))("Löschen von %s lässt keine losen Enden und den alten Stand unberührt", (id) => {
    const vorher = JSON.stringify(baum);
    const stand = loeschePerson(baum, id, urheber);
    expect(stand.personen[id]).toBeUndefined();
    expect(stand.papierkorb).toHaveLength(1);
    expect(verknuepfungsfehler(stand)).toEqual([]);
    expect(JSON.stringify(baum)).toBe(vorher);
  });
});

describe("Baum", () => {
  test.each(Object.keys(baum.personen))("um %s überdecken sich keine Kästchen", (id) => {
    for (const mitPartnern of [true, false]) {
      const { kaesten } = berechneBaum(baum, id, { mitPartnern });
      for (const [i, a] of kaesten.entries()) {
        for (const b of kaesten.slice(i + 1)) {
          const frei = Math.abs(a.x - b.x) >= KASTEN.breite || Math.abs(a.y - b.y) >= KASTEN.hoehe;
          expect(frei, `${a.schluessel} / ${b.schluessel}`).toBe(true);
        }
      }
    }
  });

  test("bei zwei Ehen steht die Person zwischen den Partnerinnen", () => {
    const { kaesten } = berechneBaum(baum, "p_friedrich", { mitPartnern: true });
    const x = (id: string) => kaesten.find((k) => k.personId === id && !k.fehlt)!.x;
    expect(Math.abs(x("p_gertrude") - x("p_friedrich"))).toBe(abstaende("runter").quer);
    expect(Math.abs(x("p_ingrid") - x("p_friedrich"))).toBe(abstaende("runter").quer);
  });

  test("„weitere Vorfahren“ steht genau dort, wo eingetragene Eltern fehlen, und klappt sie auf", () => {
    const eltern = (id: string) => elternVon(baum, baum.personen[id]!).map((e) => e.id);
    for (const id of Object.keys(baum.personen)) {
      const bild = berechneBaum(baum, id, { mitPartnern: true, vorfahren: 1 });
      const da = new Set(bild.kaesten.map((k) => k.personId));
      for (const k of bild.kaesten.filter((k) => k.weiter)) {
        expect(eltern(k.personId).length).toBeGreaterThan(0);
        const danach = berechneBaum(baum, id, { mitPartnern: true, vorfahren: 1, aufgeklappt: [k.personId] });
        const jetzt = new Set(danach.kaesten.map((x) => x.personId));
        expect([...da, ...eltern(k.personId)].filter((p) => !jetzt.has(p))).toEqual([]);
        expect(danach.kaesten.find((x) => x.personId === k.personId)?.weiter).toBeUndefined();
      }
      for (const e of eltern(id)) expect(!!bild.kaesten.find((k) => k.personId === e)?.weiter).toBe(eltern(e).length > 0);
    }
  });

  test("Bei Vorschlägen stehen leere Felder auch weiter oben, am Rand erst nach dem Aufklappen, für Gäste nie", () => {
    const ohne = Object.keys(baum.personen).filter((id) => fehlendeEltern(baum, baum.personen[id]!).length === 2);
    const mitVorschlag = new Set(ohne);
    let geprueft = 0;
    for (const id of Object.keys(baum.personen)) {
      for (const vorfahren of [1, 3]) {
        const optionen = { mitPartnern: true, vorfahren, mitVorschlag };
        const { kaesten } = berechneBaum(baum, id, optionen);
        for (const [i, a] of kaesten.entries()) for (const b of kaesten.slice(i + 1)) expect(Math.abs(a.x - b.x) >= KASTEN.breite || Math.abs(a.y - b.y) >= KASTEN.hoehe).toBe(true);
        for (const k of kaesten.filter((x) => x.weiter && mitVorschlag.has(x.personId))) {
          expect(kaesten.some((x) => x.fehlt && x.personId === k.personId)).toBe(false);
          const danach = berechneBaum(baum, id, { ...optionen, aufgeklappt: [k.personId] }).kaesten;
          expect(new Set(danach.filter((x) => x.fehlt && x.personId === k.personId).map((x) => x.fehlt))).toEqual(new Set(["vater", "mutter"]));
          geprueft++;
        }
        expect(berechneBaum(baum, id, { ...optionen, nurLesen: true }).kaesten.some((k) => k.fehlt)).toBe(false);
      }
    }
    expect(geprueft).toBeGreaterThan(0);
  });

  test("Pfeile zeigen in jeder Richtung dorthin, wo Verwandte fehlen", () => {
    const pfeile = (id: string, richtung: Richtung) => {
      const { kaesten } = berechneBaum(baum, "p_peter", { mitPartnern: true, richtung });
      const da = new Set(kaesten.map((k) => k.personId));
      for (const k of kaesten.filter((k) => !k.fehlt)) {
        const person = baum.personen[k.personId]!;
        const fehlt = (ids: string[]) => ids.some((x) => !da.has(x));
        expect(k.mehr.some((m) => m.wer === "eltern")).toBe(!k.weiter && fehlt(elternVon(baum, person).map((e) => e.id)));
        expect(k.mehr.some((m) => m.wer === "kinder")).toBe(fehlt(familienVon(baum, person).flatMap((f) => f.kinderIds)));
      }
      return kaesten.find((k) => k.personId === id)!.mehr.find((m) => m.wer === "kinder");
    };
    // Karl hat außer Friedrich noch Kinder, die hier nicht zu sehen sind.
    expect((["runter", "hoch", "rechts", "links"] as const).map((r) => pfeile("p_karl", r))).toEqual(
      [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, y]) => ({ wer: "kinder", x, y })),
    );
  });

  test("fehlende Eltern erscheinen als leere Felder", () => {
    const { kaesten } = berechneBaum(baum, "p_johann", { mitPartnern: true });
    expect(kaesten.filter((k) => k.fehlt).map((k) => k.fehlt).sort()).toEqual(["mutter", "vater"]);
  });
});

test("Titel: der bestehende Stammbaum behält seinen, neue heißen anders", () => {
  const mit = (titel: string, erstellt = "2026-12-25T10:00:00Z") => titelVon({ meta: { ...baum.meta, titel, erstellt } });
  expect([mit("Unser Stammbaum"), mit("")]).toEqual([STANDARDTITEL, STANDARDTITEL]);
  expect(mit("Familie Muster")).toBe("Familie Muster");
  expect(mit("Unser Stammbaum", "2026-12-29T10:00:00Z")).toBe("Unser Stammbaum");
  expect(mit("", "2026-12-29T10:00:00Z")).toBe(NEUER_TITEL);
  // Auszug für Gäste, ohne Tag.
  expect(mit("Unser Stammbaum", "")).toBe("Unser Stammbaum");
});
