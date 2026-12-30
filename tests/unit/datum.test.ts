import { describe, expect, test } from "vitest";
import { jahreZwischen, leseDatum, pruefeEingabe, pruefeReihenfolge, zeigeDatum, zeigeJahr, zeigeZeitpunkt } from "@/model/datum";

describe("Datum lesen", () => {
  test.each([
    ["1922", "genau", "1922"],
    ["4.5.1922", "genau", "4. Mai 1922"],
    ["04. 05. 1922", "genau", "4. Mai 1922"],
    ["4. Mai 1922", "genau", "4. Mai 1922"],
    ["4.Mai 1922", "genau", "4. Mai 1922"],
    ["9. Januar 1919", "genau", "9. Jänner 1919"],
    ["Jan. 1919", "genau", "Jänner 1919"],
    ["Feber 1920", "genau", "Februar 1920"],
    ["5.1922", "genau", "Mai 1922"],
    ["um 1900", "um", "um 1900"],
    ["ca. 1900", "um", "um 1900"],
    ["vor 1750", "vor", "vor 1750"],
    ["Nach 4.5.1935", "nach", "nach 4. Mai 1935"],
    ["zwischen 1800 und 1810", "zwischen", "zwischen 1800 und 1810"],
    ["1800-1810", "zwischen", "zwischen 1800 und 1810"],
    ["29.2.1936", "genau", "29. Februar 1936"],
  ])("%s", (eingabe, art, anzeige) => {
    const datum = leseDatum(eingabe)!;
    expect(datum.art).toBe(art);
    expect(datum.text).toBe(eingabe);
    expect(zeigeDatum(datum)).toBe(anzeige);
  });

  test.each(["29.2.1935", "31.4.1900", "56", "1 1852", "Sommer 1916", "4. Maier 1900", "zwischen 1810 und 1800", "um Ostern"])(
    "„%s“ bleibt wortgleich als Freitext erhalten",
    (eingabe) => {
      expect(leseDatum(eingabe)).toEqual({ text: eingabe, art: "freitext" });
      expect(zeigeDatum(leseDatum(eingabe)!)).toBe(eingabe);
    },
  );

  test("leere Eingabe ergibt kein Datum", () => {
    expect(leseDatum("  ")).toBeUndefined();
  });

  test("Kurzform", () => {
    expect(zeigeJahr(leseDatum("zwischen 1880 und 1885")!)).toBe("1880–1885");
    expect(zeigeJahr(leseDatum("um 1872")!)).toBe("um 1872");
    expect(zeigeJahr(leseDatum("56")!)).toBe("?");
  });
});

describe("Jahre zwischen zwei Daten", () => {
  const jahre = (a: string, b: string) => jahreZwischen(leseDatum(a)!, leseDatum(b)!);
  test("Geburtstag im Todesjahr zählt nur, wenn er erreicht wurde", () => {
    expect(jahre("4.5.1901", "3.5.1989")).toEqual({ jahre: 87, ungefaehr: false });
    expect(jahre("4.5.1901", "4.5.1989")).toEqual({ jahre: 88, ungefaehr: false });
  });
  test("fehlender Tag stört nicht, wenn der Monat entscheidet", () => {
    expect(jahre("März 1901", "17.12.1989")).toEqual({ jahre: 88, ungefaehr: false });
  });
  test("unvollständig ist ungefähr, unbestimmt ergibt nichts", () => {
    expect(jahre("1901", "1989")).toEqual({ jahre: 88, ungefaehr: true });
    expect(jahre("vor 1901", "1989")).toBeUndefined();
    expect(jahre("1989", "1901")).toBeUndefined();
  });
});

test("Zeitpunkt: heute, gestern, sonst mit Datum", () => {
  const jetzt = new Date(2026, 0, 1, 9, 30);
  expect(zeigeZeitpunkt(new Date(2026, 0, 1, 8, 5).toISOString(), jetzt)).toBe("heute, 08:05");
  expect(zeigeZeitpunkt(new Date(2025, 11, 31, 22, 40).toISOString(), jetzt)).toBe("gestern, 22:40");
  expect(zeigeZeitpunkt(new Date(2025, 11, 24, 22, 40).toISOString(), jetzt)).toBe("24. Dezember 2025, 22:40");
});

describe("Versehen beim Eintippen", () => {
  const jetzt = new Date(2026, 11, 29);
  test.each([
    ["31.2.1950", "Den 31. Februar 1950 gibt es nicht."],
    ["29.2.1923", "Den 29. Februar 1923 gibt es nicht."],
    ["4.13.1922", "Einen 13. Monat gibt es nicht."],
    ["4.5.22", "Bitte das Jahr mit vier Ziffern schreiben, zum Beispiel 1922."],
    ["2154", "Das liegt in der Zukunft. Stimmt das Jahr?"],
    ["30.12.2026", "Das liegt in der Zukunft. Stimmt das Jahr?"],
  ])("%s", (eingabe, hinweis) => expect(pruefeEingabe(eingabe, jetzt)).toEqual({ hinweis }));
  test.each(["4,5,1922", "4-5-1922", "4 5 1922"])("schlägt bei %s die richtige Schreibweise vor", (eingabe) =>
    expect(pruefeEingabe(eingabe, jetzt)).toEqual({ hinweis: "Meinst du 4.5.1922?", statt: "4.5.1922" }));
  test.each(["", "4.5.1922", "4/5/1922", "29.2.1924", "um 1900", "1852", "vor 1750", "1914-1918", "zwischen 1900 und 1910", "im Krieg", "Mai 1922", "2026", "29.12.2026"])("schweigt bei „%s“", (eingabe) =>
    expect(pruefeEingabe(eingabe, jetzt)).toBeUndefined());
});

describe("Tod vor der Geburt", () => {
  test.each([
    ["1910", { geburt: "1920" }, "Das liegt vor der Geburt (1920). Stimmt das?"],
    ["3.5.1922", { geburt: "4.5.1922" }, "Das liegt vor der Geburt (4. Mai 1922). Stimmt das?"],
    ["1920", { tod: "vor 1910" }, "Das liegt nach dem Tod (vor 1910). Stimmt das?"],
  ])("%s", (wert, andere, satz) => expect(pruefeReihenfolge(wert, andere)).toBe(satz));
  test.each([
    ["1922", { geburt: "4.5.1922" }],
    ["um 1918", { geburt: "1920" }],
    ["nach 1910", { geburt: "1920" }],
    ["192", { geburt: "1920" }],
    ["1920", { tod: "19" }],
    ["im Krieg", { geburt: "1920" }],
    ["1990", { geburt: "" }],
    ["1990", {}],
  ])("schweigt bei „%s“, solange es nicht sicher ist", (wert, andere) => expect(pruefeReihenfolge(wert, andere)).toBeUndefined());
});
