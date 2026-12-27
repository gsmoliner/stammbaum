/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { datumAusGedcom, datumNachGedcom } from "@/gedcom/datum";
import { exportiereGedcom } from "@/gedcom/export";
import { GRUPPEN, importiereGedcom, KeinGedcom } from "@/gedcom/import";
import { dekodiere, leseZeilen, schreibeZeile } from "@/gedcom/zeilen";
import type { Basis, Ereignis, Person, Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const datei = readFileSync("tests/fixtures/familie-muster.ged");

/** Inhalt ohne IDs und Änderungsdaten; Verweise werden über die Kennungen der Datei vergleichbar. */
function inhalt(b: Stammbaum, kennung: (id: string) => string | undefined) {
  const VERWALTUNG = ["id", "rev", "geaendert", "geaendertVon", "gedcomId"];
  const ohne = (datensatz: object) =>
    Object.fromEntries(Object.entries(datensatz).filter(([feld]) => !VERWALTUNG.includes(feld)));
  const ereignisse = (liste: Ereignis[]) => liste.map(ohne);
  const bild = (id?: string) => id && ohne(b.medien[id]!);
  return {
    personen: Object.values(b.personen).map((p) => ({
      ...ohne(p),
      ereignisse: ereignisse(p.ereignisse),
      kirchenbuch: p.kirchenbuch?.map(ohne),
      medienIds: p.medienIds.map(bild),
      hauptfotoId: bild(p.hauptfotoId),
      elternFamilieId: p.elternFamilieId && kennung(p.elternFamilieId),
      familienIds: p.familienIds.map(kennung),
    })),
    familien: Object.values(b.familien).map((f) => ({
      ...ohne(f),
      partner1Id: f.partner1Id && kennung(f.partner1Id),
      partner2Id: f.partner2Id && kennung(f.partner2Id),
      kinderIds: f.kinderIds.map(kennung),
      ereignisse: ereignisse(f.ereignisse),
    })),
  };
}

const nachGedcomId = (b: Stammbaum) => (id: string) => (b.personen[id] ?? b.familien[id])?.gedcomId;
const lies = (text: string) => importiereGedcom(text, urheber);
const einePerson = (zeilen: string) => {
  const ergebnis = lies(`0 HEAD\n0 @I1@ INDI\n1 NAME Anna /Muster/\n${zeilen}\n0 TRLR`);
  return { ...ergebnis, person: Object.values(ergebnis.baum.personen)[0]! };
};

describe("Rundlauf mit Familie Muster", () => {
  test("Ausgabe entspricht der Musterdatei", () => {
    expect(exportiereGedcom(baum, "0")).toBe(dekodiere(datei));
  });

  test("einlesen ergibt denselben Inhalt wie die Musterdaten", () => {
    const { baum: gelesen, hinweise } = lies(dekodiere(datei));
    // Die Musterdaten haben keine Kennungen; der Export vergibt sie der Reihe nach.
    const nummern = new Map([
      ...Object.keys(baum.personen).map((id, i) => [id, `@I${i + 1}@`] as const),
      ...Object.keys(baum.familien).map((id, i) => [id, `@F${i + 1}@`] as const),
    ]);
    expect(inhalt(gelesen, nachGedcomId(gelesen))).toEqual(inhalt(baum, (id) => nummern.get(id)));
    expect(verknuepfungsfehler(gelesen)).toEqual([]);
    expect(hinweise.filter((h) => h.gruppe !== GRUPPEN.allein)).toEqual([]);
  });

  test("einlesen, ausgeben, wieder einlesen ergibt dasselbe, auch mit allen Feldern und Sonderfällen", () => {
    const { baum: erster } = lies(dekodiere(datei));
    const person = Object.values(erster.personen)[0]!;
    const medium = { ...urhebend("m_1"), dateiname: "Hans.jpg", altPfad: "C:\\Eigene Dateien\\Ahnenfotos\\Hans.jpg", titel: "Vor dem Hof", datum: { text: "um 1900", art: "um" as const, von: { j: 1900 } } };
    const voll: Person = {
      ...person,
      vorname: "Johann",
      titel: "Ök.-Rat",
      ausbildung: "Volksschule\n3 Klassen Ackerbauschule\n\n1884 Lehre",
      medienIds: ["m_1"],
      hauptfotoId: "m_1",
      verborgen: true,
      kirchenbuch: [{ id: "k1", link: "https://data.matricula-online.eu/de/beispiel/1/?pg=7", titel: "Taufe 1887, Musterdorf" }, { id: "k2", link: "https://example.org/buch@2" }],
      vertraulich: "Nur für uns\n\nWoher: Erzählung",
      notiz: `${"Sehr lange Lebensgeschichte mit @ und Leerzeichen  ".repeat(30)}Ende\n1 NOTE sieht nur so aus\n  eingerückt`,
      ereignisse: [
        { id: "e1", art: "geburt", zeit: "04:30", ort: "Musterdorf" },
        { id: "e2", art: "tod" },
        { id: "e3", art: "wohnort", adresse: "Lindenhof 7\n1234 Musterdorf", telefon: "01 234", notiz: "bei Karl" },
        { id: "e4", art: "taufe", datum: { text: "Taufe zu Lichtmess", art: "freitext" }, paten: "Karl Muster\nResi Muster", notiz: "Nottaufe" },
        { id: "e5", art: "sonstiges", datum: { text: "14. März 1901", art: "genau", von: { t: 14, m: 3, j: 1901 } }, notiz: "Auswanderung\nüber Hamburg" },
        { id: "e6", art: "sonstiges", datum: { text: "zwischen 1901 und 1905", art: "zwischen", von: { j: 1901 }, bis: { j: 1905 } } },
      ],
    };
    const quelle: Stammbaum = { ...erster, personen: { ...erster.personen, [person.id]: voll }, medien: { m_1: medium } };
    const { baum: zweiter, hinweise } = lies(exportiereGedcom(quelle, "0"));
    expect(inhalt(zweiter, nachGedcomId(zweiter))).toEqual(inhalt(quelle, nachGedcomId(quelle)));
    expect(hinweise.filter((h) => h.gruppe !== GRUPPEN.allein)).toEqual([]);
  });
});

function urhebend(id: string): Basis {
  return { id, rev: 1, geaendert: urheber.zeit, geaendertVon: urheber.von };
}

describe("Zeilen", () => {
  test("erkennt Kodierungen", () => {
    expect(dekodiere(new Uint8Array([0x4d, 0xfc, 0x80]))).toBe("Mü€");
    expect(dekodiere(new TextEncoder().encode("Mü€"))).toBe("Mü€");
    expect(leseZeilen("\uFEFF0 HEAD").eintraege[0]?.tag).toBe("HEAD");
  });

  test.each(["\r\n", "\n", "\r"])("Zeilenende %j", (ende) => {
    const { eintraege } = leseZeilen(["0 HEAD", "0 @I1@ INDI", "1 NOTE a", "2 CONT", "2 CONT b", "2 CONC c"].join(ende));
    expect(eintraege[1]?.kinder[0]?.wert).toBe("a\n\nbc");
  });

  test("Zeilen ohne Format gehen nicht verloren, auch wenn sie mit einer Zahl beginnen", () => {
    const { eintraege, fortgesetzt } = leseZeilen("0 @I1@ INDI\n1 OCCU Bauer\n1945 Heimkehr\n3 KINDER\n1 SEX M");
    expect(eintraege[0]?.kinder.map((k) => k.wert)).toEqual(["Bauer\n1945 Heimkehr\n3 KINDER", "M"]);
    expect(fortgesetzt).toEqual([3, 4]);
  });

  test("lange Zeilen werden mitten im Wort getrennt", () => {
    const zeilen = schreibeZeile(1, "NOTE", "Wort und ".repeat(100));
    expect(zeilen.length).toBeGreaterThan(4);
    for (const z of zeilen.slice(0, -1)) expect(z).toMatch(/\S$/);
    for (const z of zeilen) expect(z.length).toBeLessThanOrEqual(255);
  });
});

describe("Daten", () => {
  test.each([
    ["14 MAR 1868", "14. März 1868", "genau"],
    ["MAR 1868", "März 1868", "genau"],
    ["1868", "1868", "genau"],
    ["ABT 1900", "um 1900", "um"],
    ["BEF 1750", "vor 1750", "vor"],
    ["AFT 2 JAN 1935", undefined, "nach"],
    ["BET 1901 AND 1905", undefined, "zwischen"],
    ["(1. Wk)", "1. Wk", "freitext"],
    ["31 FEB 1900", "31 FEB 1900", "freitext"],
    ["1 1852", "1 1852", "freitext"],
  ])("%s", (roh, text, art) => {
    const datum = datumAusGedcom(roh)!.datum;
    expect(datum.art).toBe(art);
    if (text) expect(datum.text).toBe(text);
    if (art !== "freitext") expect(datumNachGedcom(datum)).toBe(roh);
  });

  test("Zeiträume bleiben als Text erhalten", () => {
    expect(datumAusGedcom("FROM 1920 TO 1935")?.datum).toEqual({ text: "von 1920 bis 1935", art: "freitext" });
  });

  test("Unklares kommt auf die Prüfliste", () => {
    const { hinweise, person } = einePerson("1 DEAT\n2 DATE 31 FEB 1900");
    expect(person.ereignisse[0]?.datum?.text).toBe("31 FEB 1900");
    expect(hinweise).toContainEqual({ gruppe: GRUPPEN.datum, text: "Tod: „31 FEB 1900“", personId: person.id });
  });
});

describe("Unbekanntes und Unstimmiges", () => {
  test("Angaben ohne eigenes Feld landen in der Notiz und auf der Prüfliste", () => {
    const { person, hinweise } = einePerson("1 NOTE Text\n1 _HAUSTIER Zither\n1 BIRT\n2 SOUR @S1@\n3 PAGE 12\n0 @S1@ SOUR\n1 TITL Pfarrbuch");
    expect(person.notiz).toBe("Text\n\nWeitere Angaben aus dem Import:\n_HAUSTIER Zither\nGeburt, SOUR (TITL Pfarrbuch, PAGE 12)");
    expect(hinweise.some((h) => h.gruppe === GRUPPEN.unbekannt && h.personId === person.id)).toBe(true);
    expect(hinweise.some((h) => h.gruppe === GRUPPEN.nichtZugeordnet)).toBe(false);
  });

  test("Notizen als eigener Datensatz, Rufname und Anschrift an der Person", () => {
    const { person } = einePerson("2 _RUFNAME Anni\n1 NOTE @N1@\n1 ADDR Hauptplatz 1\n2 CONT 1234 Musterdorf\n0 @N1@ NOTE Lebens\n1 CONC lauf");
    expect(person).toMatchObject({ rufname: "Anni", notiz: "Lebenslauf" });
    expect(person.ereignisse).toMatchObject([{ art: "wohnort", adresse: "Hauptplatz 1\n1234 Musterdorf" }]);
  });

  test("einseitige, fehlende und doppelte Verknüpfungen", () => {
    const { baum: b, hinweise } = lies(
      [
        "0 HEAD",
        "0 @I1@ INDI", "1 NAME A /M/", "1 SEX F", "1 FAMS @F1@",
        "0 @I2@ INDI", "1 NAME B /M/", "1 FAMC @F1@", "1 FAMC @F9@",
        "0 @I3@ INDI", "1 NAME C /M/",
        "0 @F1@ FAM", "1 CHIL @I3@", "1 CHIL @I8@",
        "0 @F2@ FAM", "1 HUSB @I1@", "1 CHIL @I3@",
        "0 @F3@ FAM",
        "0 TRLR",
      ].join("\n"),
    );
    expect(verknuepfungsfehler(b)).toEqual([]);
    expect(Object.keys(b.familien)).toHaveLength(2);
    expect(Object.values(b.familien)[0]!.kinderIds).toHaveLength(2);
    expect(hinweise.filter((h) => h.gruppe === GRUPPEN.verknuepfung)).toHaveLength(6);
  });

  test("andere Dateien werden abgelehnt", () => {
    expect(() => lies("AHNX irgendwas")).toThrow(KeinGedcom);
    expect(() => lies("")).toThrow(KeinGedcom);
  });
});
