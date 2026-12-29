import { describe, expect, test } from "vitest";
import { exportiereGedcom } from "@/gedcom/export";
import { importiereGedcom } from "@/gedcom/import";
import { auszug } from "@/model/auszug";
import { speicherePerson } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { fragenAn } from "@/model/ergaenzung";
import { bitteLesen } from "@/model/lesevorsicht";
import { migriere } from "@/model/migration";
import { andereNamen, namenszusatz, beinamen, geburtsname, mitHeiratsnamen, nameMitGeburtsname, namensfolge, spaetererName, wahlNachHeirat } from "@/model/namen";
import { suchePersonen } from "@/model/suche";
import type { Ereignis, Namensaenderung, NamensAnlass, Person, Stammbaum } from "@/model/typen";
import { protokolliere, zurueckZu } from "@/model/verlauf";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import { pruefeStammbaum } from "@/speicher/ablage";
import { baum, urheber } from "./muster";

const person = (mehr: Partial<Person> = {}): Person => ({
  id: "p", rev: 1, geaendert: "", geaendertVon: "", vorname: "Anna", nachname: "Muster", geschlecht: "w", ereignisse: [], medienIds: [], familienIds: [], ...mehr,
});
const n = (name: string, anlass?: NamensAnlass, datum?: string): Namensaenderung => ({ id: `n_${name}`, name, ...(anlass && { anlass }), ...(datum && { datum: leseDatum(datum)! }) });
const mit = (id: string, felder: Partial<Person>, b: Stammbaum = baum) => speicherePerson(b, { ...b.personen[id]!, ...felder }, urheber);

describe("Anzeige", () => {
  test("ohne Namensänderung bleibt alles wie bisher", () => {
    for (const p of Object.values(baum.personen)) {
      expect(p.namen).toBeUndefined();
      expect(nameMitGeburtsname(p)).toBe([p.titel, p.vorname, p.nachname].filter(Boolean).join(" ") || "Ohne Namen");
      expect(beinamen(p)).toEqual([...(p.rufname ? [`genannt ${p.rufname}`] : []), ...(p.weitereNamen ?? [])]);
      expect([andereNamen(p), namensfolge(p)]).toEqual([p.weitereNamen ?? [], []]);
    }
  });

  test("der letzte Name gilt, bei bekannten Daten nach dem Datum, sonst der Reihe nach", () => {
    expect(nameMitGeburtsname(person({ namen: [n("Beispiel", "heirat", "1848")] }))).toBe("Anna Beispiel, geb.\u00A0Muster");
    const zwei = person({ titel: "Dr.", namen: [n("Probst", "heirat", "1860"), n("Beispiel", "heirat", "um 1848")] });
    expect(nameMitGeburtsname(zwei)).toBe("Dr. Anna Probst, geb.\u00A0Muster");
    expect(spaetererName(person({ namen: [n("Probst", "heirat", "1860"), n("Beispiel")] }))).toBe("Beispiel");
    expect(namensfolge(zwei).map((x) => [x.name, x.dazu])).toEqual([["Muster", "Geburtsname"], ["Probst", "Hochzeit · 1860"], ["Beispiel", "Hochzeit · um 1848"]]);
    expect(nameMitGeburtsname(person({ nachname: "", namen: [n("Beispiel", "heirat")] }))).toBe("Anna Beispiel");
  });

  test("eine andere Schreibweise ist kein neuer Name; nach der Scheidung wieder der alte", () => {
    const p = person({ namen: [n("Musterer", "schreibweise")] });
    expect([nameMitGeburtsname(p), beinamen(p), andereNamen(p), geburtsname(p)]).toEqual(["Anna Muster", ["auch Musterer"], ["auch Musterer"], undefined]);
    const wieder = person({ namen: [n("Beispiel", "heirat", "1950"), n("Muster", "scheidung", "1960")] });
    expect(nameMitGeburtsname(wieder)).toBe("Anna Muster");
    expect(andereNamen(wieder)).toEqual([]);
    expect(namenszusatz({ ...p, rufname: "Nannerl" })).toBe("genannt Nannerl · auch Musterer");
    expect(namenszusatz({ ...wieder, rufname: "Anna" })).toBeUndefined();
  });

  test("steht im Stammbaum schon der Ehename, wird kein falscher Geburtsname behauptet", () => {
    const p = person({ nachname: "Beispiel", namen: [n("Beispiel", "heirat", "1848")] });
    expect([nameMitGeburtsname(p), geburtsname(p)]).toEqual(["Anna Beispiel", undefined]);
    const genannt = { ...p, weitereNamen: ["geb. Muster", "vulgo Linde"] };
    expect([nameMitGeburtsname(genannt), beinamen(genannt)]).toEqual(["Anna Beispiel, geb.\u00A0Muster", ["vulgo Linde"]]);
    expect(namensfolge({ ...genannt, nachname: "Probst" }).map((x) => x.name)).toEqual(["Muster", "Probst", "Beispiel"]);
  });
});

test("Nach der Heirat: alle Möglichkeiten, ohne Hofnamen, ohne Vorauswahl, nichts doppelt", () => {
  const er = person({ id: "q", nachname: "Beispiel vlg. Hofer", geschlecht: "m" });
  expect(wahlNachHeirat(person(), er).map((w) => [w.text, w.name])).toEqual([
    ["Wie bisher: Muster", undefined], ["Beispiel", "Beispiel"], ["Muster-Beispiel", "Muster-Beispiel"], ["Beispiel-Muster", "Beispiel-Muster"], ["Nicht bekannt", undefined],
  ]);
  expect(wahlNachHeirat(person(), person({ id: "q" })).map((w) => w.text)).toEqual(["Wie bisher: Muster", "Nicht bekannt"]);
  expect(wahlNachHeirat(person({ nachname: "" }), er).map((w) => w.text)).toEqual(["Beispiel", "Nicht bekannt"]);
  // Bei der zweiten Heirat ist „wie bisher“ der Name aus der ersten.
  expect(wahlNachHeirat(person({ namen: [n("Probst", "heirat")] }), er)[0]!.text).toBe("Wie bisher: Probst");
  const neu = mitHeiratsnamen(person(), n("Beispiel", "heirat"));
  expect(neu.namen).toHaveLength(1);
  expect(mitHeiratsnamen(neu, n("Beispiel", "heirat", "1848"))).toBe(neu);
});

test("Ältere Bestände und Sicherungen (1 bis 4) bleiben vollständig, „Weitere Namen“ unverändert", () => {
  for (const schemaVersion of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
    const alt = JSON.parse(JSON.stringify({ ...baum, schemaVersion })) as unknown;
    expect(pruefeStammbaum(alt)).toEqual({ ...baum, schemaVersion: 12 });
  }
  const v1 = migriere({ ...baum, schemaVersion: 1, verlauf: [] } as Parameters<typeof migriere>[0]);
  expect(v1).toEqual({ ...baum, schemaVersion: 12, verlauf: [] });
  expect(Object.values(v1.personen).filter((p) => p.weitereNamen).length).toBeGreaterThan(5);
});

test("GED-Datei: hin und zurück mit Anlass, Datum und Reihenfolge; fremde Dateien wie bisher", () => {
  const namen = [n("Beispiel", "heirat", "1.5.1848"), n("Muster-Probst", "amtlich", "nach dem Krieg"), n("von Linde", "adoption", "um 1860"), n("Müsterer", "schreibweise"), n("Hof/Berg"), n("Muster", "scheidung", "zwischen 1870 und 1872")];
  const stand: Stammbaum = { ...baum, familien: {}, medien: {}, personen: { p: person({ namen, weitereNamen: ["geb. Alt", "vulgo Linde"] }) } };
  const text = exportiereGedcom(stand, "0");
  expect(text).toContain("1 NAME Anna /Beispiel/\r\n2 TYPE married\r\n2 SURN Beispiel\r\n2 _ANLASS heirat\r\n2 _DATE 1 MAY 1848");
  const { baum: neu, hinweise } = importiereGedcom(text, urheber);
  const [p] = Object.values(neu.personen);
  const ohneId = (liste: Namensaenderung[]) => liste.map((x) => ({ ...x, id: "" }));
  expect(ohneId(p!.namen!)).toEqual(ohneId(namen));
  expect([p!.vorname, p!.nachname, p!.weitereNamen, p!.notiz]).toEqual(["Anna", "Muster", ["geb. Alt", "vulgo Linde"], undefined]);
  expect(hinweise.filter((h) => h.gruppe.startsWith("Angaben"))).toEqual([]);

  const fremd = importiereGedcom("0 HEAD\n0 @I1@ INDI\n1 NAME Anna /Muster/\n1 NAME Anna /Beispiel/\n2 TYPE married\n0 TRLR", urheber);
  expect(Object.values(fremd.baum.personen)[0]).toMatchObject({ nachname: "Muster", weitereNamen: ["verh. Anna Beispiel"] });
  expect(Object.values(fremd.baum.personen)[0]!.namen).toBeUndefined();
});

describe("Zusammenführen", () => {
  const wer = { von: "x", zeit: "2026-12-24T12:00:00.000Z" };

  test("verschiedene Einträge kommen beide hinein, derselbe nur einmal", () => {
    const h = mit("p_maria", { namen: [n("Beispiel", "heirat"), n("Hier", "amtlich")] });
    const d = mit("p_maria", { beruf: "Wirtin", namen: [{ ...n("Beispiel", "heirat"), id: "anders" }, n("Dort", "adoption")] });
    const { baum: b, streit } = fuehreZusammen(baum, h, d, wer);
    expect(streit).toEqual([]);
    expect(b.personen.p_maria!.namen!.map((x) => x.name).sort()).toEqual(["Beispiel", "Dort", "Hier"]);
    expect(b.personen.p_maria!.beruf).toBe("Wirtin");
  });

  test("derselbe Eintrag verschieden geändert: fragen; auf einer Seite entfernt: weg, ohne Rest", () => {
    const basis = mit("p_maria", { namen: [n("Beispiel", "heirat", "1950")] });
    const fall = (name: string) => mit("p_maria", { namen: [{ ...n(name, "heirat", "1950"), id: "n_Beispiel" }] }, basis);
    const { streit } = fuehreZusammen(basis, fall("Beispl"), fall("Beispiehl"), wer);
    expect(streit).toMatchObject([{ was: "Namensänderung", hier: "Beispl (Hochzeit · 1950)", dort: "Beispiehl (Hochzeit · 1950)" }]);
    expect(fuehreZusammen(basis, fall("Beispl"), fall("Beispiehl"), wer, { [streit[0]!.schluessel]: "hier" }).baum.personen.p_maria!.namen![0]!.name).toBe("Beispl");
    const weg = fuehreZusammen(basis, mit("p_maria", { namen: undefined }, basis), mit("p_maria", { beruf: "Wirtin" }, basis), wer);
    expect(weg.streit).toEqual([]);
    expect(weg.baum.personen.p_maria).not.toHaveProperty("namen");
  });
});

test("Änderungsverlauf nennt den Namen und führt zurück", () => {
  const neu = protokolliere(baum, mit("p_maria", { namen: [n("Beispiel", "heirat", "1950")] }), urheber, "Gespeichert");
  expect(neu.verlauf.at(-1)!.details).toEqual(["Namensänderung: leer → Beispiel (Hochzeit · 1950)"]);
  expect(zurueckZu(neu, neu.verlauf.length - 2, urheber).personen.p_maria).not.toHaveProperty("namen");
});

test("Suche und „Bitte erst lesen“ kennen auch die späteren Namen; nach dem Geburtsnamen wird nicht mehr gefragt", () => {
  const stand = mit("p_maria", { namen: [n("Zwetschkenbaum", "heirat")], weitereNamen: undefined });
  expect(suchePersonen(stand, "Maria Zwetschkenbaum")[0]?.id).toBe("p_maria");
  expect(fragenAn(mit("p_maria", { weitereNamen: undefined }), person({ geschlecht: "w" })).felder).toContain("geburtsname");
  expect(fragenAn(stand, stand.personen.p_maria!).felder).not.toContain("geburtsname");
  const fremde = person({ id: "z", vorname: "Rosalinde", namen: [n("Zwetschkenbaum", "heirat")] });
  const erzaehler = person({ id: "e", notiz: "Damals kam Rosalinde Zwetschkenbaum zu Besuch." });
  expect([...bitteLesen({ ...baum, familien: {}, personen: { z: fremde, e: erzaehler } }, [erzaehler], (p) => p.id === "z").keys()]).toEqual(["e"]);
});

test("Familien-Link: von Lebenden nur der heutige Name, auf keiner Stufe Anlass oder Datum", () => {
  const e = (art: Ereignis["art"], jahr: string): Ereignis => ({ id: art, art, datum: leseDatum(jahr)! });
  const namen = [n("Beispiel", "heirat", "1985"), n("Probst", "scheidung", "1990"), n("Mustr", "schreibweise")];
  const stand: Stammbaum = {
    ...baum, medien: {},
    familien: { f: { id: "f", rev: 1, geaendert: "", geaendertVon: "", partner1Id: "tot", partner2Id: "lebt", kinderIds: [], ereignisse: [] } },
    personen: {
      lebt: person({ id: "lebt", namen, familienIds: ["f"], ereignisse: [e("geburt", "1960")] }),
      nurSchreibweise: person({ id: "nurSchreibweise", namen: [n("Mustr", "schreibweise")] }),
      tot: person({ id: "tot", namen, familienIds: ["f"], ereignisse: [e("tod", "2001")] }),
      lange: person({ id: "lange", namen, ereignisse: [e("tod", "1801")] }),
    },
  };
  for (const lebende of ["name", "daten", "alles"] as const) {
    const { personen } = auszug(stand, new Set(), 2026, { lebende });
    expect(personen.lebt!.namen).toEqual([{ id: "heute", name: "Probst" }]);
    expect(nameMitGeburtsname(personen.lebt!)).toBe("Anna Probst, geb.\u00A0Muster");
    expect(personen.nurSchreibweise).not.toHaveProperty("namen");
    // Mit jemandem Lebenden verheiratet: Datum und Anlass verrieten auch über den anderen etwas.
    expect(personen.tot!.namen).toEqual([{ id: "n_Beispiel", name: "Beispiel" }, { id: "n_Probst", name: "Probst" }, n("Mustr", "schreibweise")]);
    expect(personen.lange!.namen).toEqual(namen);
  }
});
