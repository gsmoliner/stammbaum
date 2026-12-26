import { expect, test } from "vitest";
import { jahresblaetter } from "@/model/kalendersatz";
import { eintragstext, istRund, jahrestext, jahresuebersicht, kalenderblaetter, kalenderdatei, kalendername, kalendertage, naechste, naheVerwandte, ohneGeburtstag, type Kalenderart } from "@/model/geburtstage";
import type { Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const JETZT = new Date(2026, 11, 26, 12);
const geburt = new Set<Kalenderart>(["geburt"]);
const ids = (arten: Kalenderart[], stand = baum) => kalendertage(stand, new Set(arten)).map((t) => t.id);
const nurEdith = kalendertage(baum, geburt, new Set(["p_edith"]));

test("Nur Lebende mit vollständigem Geburtstag, Hochzeits- und Todestage nur auf Wunsch", () => {
  const nur = ids(["geburt"]);
  expect(nur).toContain("p_peter-geburt");
  expect(nur).not.toContain("p_maria-geburt");
  expect(nur).not.toContain("p_andreas-geburt");
  expect(ohneGeburtstag(baum).map((p) => p.id)).toEqual(expect.arrayContaining(["p_andreas", "p_helga", "p_rudolf"]));
  // Bei der ersten Ehe ist die Frau verstorben, bei Rudolf und Edith steht nur das Jahr.
  expect(ids(["heirat"])).toEqual(["f_friedrich2-heirat"]);
  expect(ids(["tod"])).toContain("p_maria-tod");
  expect(ids(["tod"])).not.toContain("p_theresia-tod");
  const f = baum.familien.f_friedrich2!;
  const geschieden = { ...f, ereignisse: [...f.ereignisse, { id: "x", art: "scheidung" as const }] };
  expect(ids(["heirat"], { ...baum, familien: { ...baum.familien, f_friedrich2: geschieden } })).toEqual([]);
});

test("Name wie heute, bei Paaren zusammengefasst", () => {
  const ingrid = { ...baum.personen.p_ingrid!, nachname: "Beispiel vlg. Lindenhofer" };
  const paar = (p: typeof ingrid) => kalendername({ personen: [baum.personen.p_friedrich!, p] });
  expect(paar(ingrid)).toBe("Friedrich Muster und Ingrid Beispiel");
  expect(paar({ ...ingrid, namen: [{ id: "n", name: "Muster", anlass: "heirat" }] })).toBe("Friedrich und Ingrid Muster");
});

test("Nahe Verwandte: bis zu Cousins samt Partnern und die Eltern des Partners, nicht weiter", () => {
  const p = (id: string, eltern?: string, familien: string[] = []) => ({ ...baum.personen.p_peter!, id, elternFamilieId: eltern, familienIds: familien });
  const f = (id: string, a: string, b: string | undefined, kinder: string[]) => ({ ...baum.familien.f_walter!, id, partner1Id: a, partner2Id: b, kinderIds: kinder, ereignisse: [] });
  const alle = [
    p("opa", undefined, ["f1"]), p("vater", "f1", ["f2"]), p("onkel", "f1", ["f3"]), p("ich", "f2", ["f4"]), p("cousin", "f3", ["f5"]),
    p("cousinfrau", undefined, ["f5"]), p("cousinkind", "f5"), p("frau", "f6", ["f4"]), p("schwiegervater", "f6x", ["f6"]), p("schwager", "f6"),
    p("schwiegeronkel", "f6x"), p("schwiegeropa", undefined, ["f6x"]), p("schwiegeruropa"), p("fremd"),
  ];
  const familien = [f("f1", "opa", undefined, ["vater", "onkel"]), f("f2", "vater", undefined, ["ich"]), f("f3", "onkel", undefined, ["cousin"]), f("f4", "ich", "frau", []),
    f("f5", "cousin", "cousinfrau", ["cousinkind"]), f("f6", "schwiegervater", undefined, ["frau", "schwager"]), f("f6x", "schwiegeropa", undefined, ["schwiegervater", "schwiegeronkel"])];
  const stand: Stammbaum = { ...baum, personen: Object.fromEntries(alle.map((x) => [x.id, x])), familien: Object.fromEntries(familien.map((x) => [x.id, x])) };
  const nahe = naheVerwandte(stand, stand.personen.ich!);
  for (const id of ["ich", "opa", "onkel", "cousin", "cousinfrau", "frau", "schwiegervater", "schwager"]) expect(nahe.has(id), id).toBe(true);
  for (const id of ["cousinkind", "schwiegeronkel", "fremd"]) expect(nahe.has(id), id).toBe(false);
});

test("Kalenderdatei: jährlich, ganztägig, mit Erinnerung nur auf Wunsch, Zeilen höchstens 75 Bytes", () => {
  const tage = kalendertage(baum, new Set<Kalenderart>(["geburt", "heirat", "tod"]));
  const lang = { ...tage[0]!, personen: [{ ...baum.personen.p_peter!, vorname: "Jörg, Übermäßig; langer ".repeat(5), namen: [] }] };
  const datei = kalenderdatei([...tage, lang], true, JETZT);
  expect(datei.endsWith("END:VCALENDAR\r\n")).toBe(true);
  expect(datei.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
  for (const zeile of datei.split("\r\n")) expect(new TextEncoder().encode(zeile).length).toBeLessThanOrEqual(75);
  expect(datei.replaceAll("\r\n ", "")).toContain("Jörg\\, Übermäßig\\; langer");
  const peter = kalenderdatei(kalendertage(baum, geburt, new Set(["p_peter"])), false, JETZT);
  for (const zeile of ["DTSTART;VALUE=DATE:20260628", "DTEND;VALUE=DATE:20260629", "RRULE:FREQ=YEARLY", "SUMMARY:Geburtstag Peter Muster (1960)", "DESCRIPTION:Geboren am 28. Juni 1960"]) expect(peter.split("\r\n")).toContain(zeile);
  expect(peter).not.toContain("VALARM");
  expect(datei).toContain("TRIGGER:-PT15H");
});

test("29. Februar: in jedem Jahr genau ein Eintrag, ohne Schalttag am 1. März", () => {
  const datei = kalenderdatei(nurEdith, false, JETZT);
  expect([...datei.matchAll(/DTSTART;VALUE=DATE:(\d+)/g)].map((t) => t[1])).toEqual(["20260301", "20270301", "20280229", "20290301"]);
  expect(datei.match(/RRULE:FREQ=YEARLY;INTERVAL=4/g)).toHaveLength(4);
  expect(new Set(datei.match(/UID:.*/g)).size).toBe(4);
  // Im nächsten Jahr neu erzeugt, bleiben die Kennungen gleich.
  expect(new Set(kalenderdatei(nurEdith, false, new Date(2027, 5, 1)).match(/UID:.*/g))).toEqual(new Set(datei.match(/UID:.*/g)));
  const amTag = (jahr: number, monat: number) => kalenderblaetter(nurEdith, jahr)[monat - 1]!.wochen.flat().flatMap((t) => (t?.tage.length ? [`${t.t}: ${t.tage.map((x) => eintragstext(x, jahr)).join()}`] : []));
  expect(amTag(2027, 2)).toEqual([]);
  expect(amTag(2027, 3)).toEqual(["1: Edith Beispiel wird 91"]);
  expect(amTag(2028, 2)).toEqual(["29: Edith Beispiel wird 92"]);
});

test("Kalenderblätter: Wochen beginnen am Montag, alle Tage sind da", () => {
  const blaetter = kalenderblaetter([], 2027);
  expect(blaetter.map((b) => b.wochen.flat().filter(Boolean).length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
  // 1. Jänner 2027 ist ein Freitag, 1. Februar ein Montag.
  expect(blaetter[0]!.wochen[0]!.findIndex(Boolean)).toBe(4);
  expect(blaetter[1]!.wochen).toHaveLength(4);
  const [hochzeit] = kalendertage(baum, new Set<Kalenderart>(["heirat"]));
  expect(eintragstext(hochzeit!, 2027)).toBe("62. Hochzeitstag Friedrich und Ingrid Muster");
});

test("Als Nächstes: heute zuerst, über den Jahreswechsel, auch am Schalttag", () => {
  const tage = kalendertage(baum, geburt);
  const liste = naechste(tage, new Date(2026, 10, 11, 23, 59));
  expect(liste).toHaveLength(tage.length);
  expect(liste.slice(0, 2).map((x) => [x.tag.id, x.inTagen, x.wann.toISOString().slice(0, 10)])).toEqual([["p_monika-geburt", 0, "2026-11-11"], ["p_thomas-geburt", 57, "2027-01-07"]]);
  expect(naechste(nurEdith, new Date(2027, 1, 28))[0]).toMatchObject({ inTagen: 1 });
  expect(naechste(nurEdith, new Date(2027, 2, 2))[0]!.wann.toISOString().slice(0, 10)).toBe("2028-02-29");
  // Heuer geboren: Der erste Geburtstag ist nächstes Jahr.
  expect(naechste([{ ...tage[0]!, j: 2026, m: 12, t: 20 }], new Date(2026, 11, 1))[0]!.wann.getUTCFullYear()).toBe(2027);
});

test("Rund sind Zehner, 25 und ab 75 die halben, Todestage nie", () => {
  const tag = { ...nurEdith[0]!, j: 2000 };
  expect([5, 10, 25, 35, 65, 70, 75, 84, 85, 100].filter((n) => istRund(tag, 2000 + n))).toEqual([10, 25, 70, 75, 85, 100]);
  expect(istRund({ ...tag, art: "tod" }, 2010)).toBe(false);
  expect(istRund(tag, 2000)).toBe(false);
});

test("Jahresansicht: je Monat eine Liste nach Tagen, der 29. Februar rückt mit", () => {
  const tage = kalendertage(baum, new Set<Kalenderart>(["geburt", "heirat"]));
  const zeilen = (jahr: number, monat: number) => jahresuebersicht(tage, jahr)[monat - 1]!.eintraege.map(({ t, tag }) => `${t}. ${jahrestext(tag, jahr)}`);
  expect(jahresuebersicht(tage, 2027)).toHaveLength(12);
  expect(zeilen(2027, 3)).toEqual(["1. Edith Beispiel (91)", "2. Brigitte Modell (72)"]);
  expect(zeilen(2028, 2)).toEqual(["29. Edith Beispiel (92)"]);
  expect(zeilen(2027, 6)).toEqual(["5. Friedrich und Ingrid Muster (62.\u00A0Hochzeitstag)", "28. Peter Muster (67)"]);
  expect(zeilen(2027, 8)).toEqual([]);
});

test("Druck des Jahres: ein Blatt, bei vielen Einträgen zwei statt winziger Schrift", () => {
  const tage = kalendertage(baum, geburt);
  expect(jahresblaetter(tage, 2027)).toMatchObject([{ spalten: 4, punkt: 11 }]);
  const viele = Array.from({ length: 220 }, (_, i) => ({ ...tage[0]!, id: `t${i}`, m: (i % 12) + 1, t: (i % 28) + 1 }));
  const zwei = jahresblaetter(viele, 2027);
  expect(zwei.map((b) => b.monate.map((m) => m.monat))).toEqual([[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]]);
  expect(zwei[0]!.punkt).toBe(zwei[1]!.punkt);
  expect(zwei[0]!.punkt).toBeGreaterThanOrEqual(8);
  expect(jahresblaetter([...viele, ...viele], 2027).flatMap((b) => b.monate)).toHaveLength(12);
});
