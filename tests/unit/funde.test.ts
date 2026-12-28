import { expect, test } from "vitest";
import datei from "../fixtures/funde-muster.json";
import { elternVon, ereignis, familienVon, kinderVon } from "@/model/abfragen";
import { loeschePerson, neuePerson, speicherePerson } from "@/model/bearbeiten";
import {
  artVon, eintraegeVon, entscheide, findeBekannten, gruppiere, KeineFunde, lageVon, LEERER_FUNDSTAND, liesFunde, mitTexten, nimmAuf, ordneZu, personNach, personZu, reineLinks, skizze,
  uebernimmFund, uebernimmLinks, vorschlaegeAnLuecken, zaehltext, zeilenZu, zieleVon, type Fundstand,
} from "@/model/funde";
import type { Person, Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

/** Wie frisch aus der Datei eingelesen: Dort hat jede Person ihre Kennung. */
const muster: Stammbaum = { ...baum, personen: Object.fromEntries(Object.entries(baum.personen).map(([k, p], i) => [k, { ...p, gedcomId: `@I${i + 1}@` }])) };
const einlesen = (roh: unknown = datei, alt = LEERER_FUNDSTAND) => nimmAuf(alt, liesFunde(roh)).stand;
const id = (kurz: string) => `2026-12:${kurz}`;
const fund = (s: Fundstand, kurz: string) => s.funde.find((f) => f.id === id(kurz))!;
const wer = (b: Stammbaum, gedcomId: string) => Object.values(b.personen).find((p) => p.gedcomId === gedcomId)!;
const zeit = urheber.zeit;

/** Wie ein Klick auf „Übernehmen“ mit allem, was angeboten wird. */
function nimm(b: Stammbaum, s: Fundstand, kurz: string, { ziel, zeilen }: { ziel?: string; zeilen?: string[] } = {}): [Stammbaum, Fundstand, string] {
  const f = fund(s, kurz);
  const wahl = { ziel: ziel ?? zieleVon(b, s, f).ziele[0]!.wert, neueId: `p_${kurz}` , zeilen: new Set<string>() };
  wahl.zeilen = new Set(zeilen ?? zeilenZu(b, s, f, wahl.ziel).map((z) => z.id));
  const neu = uebernimmFund(b, s, f, wahl, urheber);
  expect(verknuepfungsfehler(neu)).toEqual([]);
  return [neu, entscheide(s, f.id, { art: "uebernommen", zeit, personId: personNach(wahl) }), personNach(wahl)];
}
const mit = (funde: object[], bekannte: object = datei.bekannte) => ({ ...datei, eintraege: undefined, bekannte, funde });
const vater = (mehr: object = {}) => ({ ...datei.funde[0], ...mehr });

test("Einlesen: Beispiel vollständig, WikiTree nur als Link", () => {
  const gelesen = liesFunde(datei);
  expect(gelesen.ausgelassen).toEqual([]);
  expect(gelesen.funde.map((f) => f.id)).toEqual(datei.funde.map((f) => id(f.id)));
  // Aus der Taufe geschätzt, damit im Baum ein Jahr steht.
  expect(gelesen.funde[1]!.angaben.geburt).toEqual({ datum: "um 1840" });
  const heimlich = liesFunde(mit([vater({ quellen: [{ titel: "Seite", link: "https://www.wikitree.com/wiki/Muster-1", text: "Daten" }] })])).funde[0]!;
  expect(heimlich).toMatchObject({ nurHinweis: true, vorname: "", angaben: {}, passt: [], person: id("johann") });
  expect(JSON.stringify(heimlich)).not.toMatch(/Lorenz|1835|Daten/);
});

test("Einlesen: Unbrauchbares wird genannt, nicht geraten", () => {
  for (const roh of [null, [], "x", {}, { ...datei, format: "x" }]) expect(() => liesFunde(roh)).toThrow(KeineFunde);
  expect(() => liesFunde({ ...datei, schemaVersion: 2 })).toThrow(/neuere Fassung/);
  const { funde, ausgelassen } = liesFunde(mit([
    vater({ id: "a b" }), vater({ id: "o1", quellen: [] }), vater({ id: "o2", sicherheit: "ja" }), vater({ id: "o3", rolle: "onkel" }),
    vater({ id: "o4", vorname: "", nachname: "" }), vater({ id: "o5", person: "johann" }), vater({ id: "o6", zu: "niemand" }),
    // Zwei, die nur aneinander hängen.
    vater({ id: "k1", zu: "k2" }), vater({ id: "k2", zu: "k1" }),
    vater({ id: "gut", quellen: [{ titel: "Buch", link: "javascript:alert(1)" }] }), vater({ id: "gut" }),
  ]));
  expect(funde.map((f) => f.id)).toEqual([id("gut")]);
  expect(funde[0]!.quellen).toEqual([{ titel: "Buch" }]);
  expect(ausgelassen).toHaveLength(10);
});

test("Einlesen: Wer noch leben könnte, bleibt draußen", () => {
  const ohne = { angaben: {} };
  const bekannte = { ...datei.bekannte, jung: { vorname: "Eva", nachname: "Muster", geburt: "1950", tod: "2001" }, offen: { vorname: "Max", nachname: "Muster" } };
  const { funde, ausgelassen } = liesFunde(mit([
    // Der Vater von jemandem aus 1868 ist sicher tot, auch ohne Daten.
    vater({ id: "alt", ...ohne }), vater({ id: "uralt", zu: "alt", ...ohne }),
    vater({ id: "vaterjung", zu: "jung", ...ohne }), vater({ id: "unklar", zu: "offen", ...ohne }),
    vater({ id: "bruder", zu: "jung", rolle: "bruder", angaben: { geburt: { datum: "1948" } } }),
    vater({ id: "toter", zu: "jung", rolle: "bruder", angaben: { geburt: { datum: "1948" }, tod: { datum: "1999" } } }),
    vater({ id: "nach", zu: "offen", angaben: { geburt: { datum: "nach 1800" } } }),
  ], bekannte));
  expect(funde.map((f) => f.id)).toEqual(["alt", "uralt", "toter"].map(id));
  expect(ausgelassen.map((a) => a.id)).toEqual(["vaterjung", "unklar", "bruder", "nach"]);
});

test("Zuordnen: auch bei anderen Kennungen, im Zweifel fragen", () => {
  const s = einlesen();
  const johann = s.bekannte[id("johann")]!;
  expect(findeBekannten(muster, johann).person).toBe(wer(muster, "@I1@"));
  expect(findeBekannten(muster, s.bekannte[id("theresia")]!).person).toBe(wer(muster, "@I2@"));
  // Neu eingelesen: dieselbe Kennung gehört jemand anderem.
  const vertauscht: Stammbaum = { ...muster, personen: Object.fromEntries(Object.entries(muster.personen).map(([k, p], i) => [k, { ...p, gedcomId: `@I${i + 5}@` }])) };
  expect(findeBekannten(vertauscht, johann).person?.vorname).toBe("Johann");
  // Dieselbe Kennung, aber ein anderes Geburtsjahr.
  expect(findeBekannten(muster, { ...johann, geburt: "1801" }).person).toBeUndefined();
  // Zwei Gleichnamige mit denselben Daten: nicht raten.
  const doppelt = speicherePerson(vertauscht, { ...neuePerson(wer(muster, "@I1@"), urheber), elternFamilieId: undefined, familienIds: [], gedcomId: undefined }, urheber);
  const zweifel = findeBekannten(doppelt, johann);
  expect(zweifel.person).toBeUndefined();
  expect(zweifel.kandidaten).toHaveLength(2);
  const gewaehlt = ordneZu(s, id("johann"), zweifel.kandidaten[1]!.id);
  expect(personZu(doppelt, gewaehlt, id("johann")).person).toBe(zweifel.kandidaten[1]);
});

test("Kette: Eltern, dann deren Eltern, mit Hochzeit und Quelle", () => {
  let s = einlesen();
  let b: Stammbaum = muster;
  const lagen = () => Object.fromEntries(s.funde.map((f) => [f.id.split(":")[1], lageVon(b, s, f)]));
  expect(lagen()).toEqual({ "johann-vater": "offen", "johann-mutter": "offen", "lorenz-vater": "wartet", "theresia-taufe": "offen", "theresia-wikitree": "offen" });
  const erste = gruppiere(b, s).find((g) => g.bekannt.vorname === "Johann");
  expect(erste!.funde.map((f) => [f.fund.id, f.stufe])).toEqual([[id("johann-vater"), 0], [id("lorenz-vater"), 1], [id("johann-mutter"), 0]]);
  expect(skizze(b, s, fund(s, "johann-mutter"))!.oben.map((k) => k.art)).toEqual(["fund", "neu"]);

  [b, s] = nimm(b, s, "johann-vater");
  expect(lagen()["lorenz-vater"]).toBe("offen");
  [b, s] = nimm(b, s, "johann-mutter");
  [b, s] = nimm(b, s, "lorenz-vater");
  const [lorenz, agnes] = elternVon(b, wer(b, "@I1@"));
  expect(lorenz).toMatchObject({ vorname: "Lorenz", geschlecht: "m", beruf: "Keuschler", weitereNamen: ["vulgo Lindenhofer"] });
  expect(lorenz!.vertraulich).toBe("Quelle (Recherche, sicher): Taufbuch Beispielbach 1860–1875, Seite 41, Nr. 7, https://data.matricula-online.eu/de/beispiel/taufbuch-41");
  expect(lorenz!.kirchenbuch).toMatchObject([{ link: "https://data.matricula-online.eu/de/beispiel/taufbuch-41", titel: "Taufbuch Beispielbach 1860–1875, Seite 41, Nr. 7" }]);
  expect(agnes).toMatchObject({ vorname: "Agnes", nachname: "Vorlage", namen: [{ name: "Muster", anlass: "heirat" }] });
  expect(ereignis(agnes!, "taufe")).toMatchObject({ ort: "Beispielbach", datum: { von: { j: 1840, m: 2, t: 2 } } });
  // Beide in einer Familie, dort steht auch die Hochzeit.
  expect(lorenz!.familienIds).toEqual(agnes!.familienIds);
  expect(ereignis(familienVon(b, agnes!)[0]!, "heirat")).toMatchObject({ ort: "Beispielbach", datum: { von: { j: 1862 } } });
  expect(elternVon(b, lorenz!).map((p) => p.vorname)).toEqual(["Matthias"]);

  // „Rückgängig“ bringt den Fund wieder, Löschen von Hand nicht.
  expect(lageVon(muster, s, fund(s, "johann-vater"))).toBe("offen");
  expect(lageVon(loeschePerson(b, lorenz!.id, urheber), s, fund(s, "johann-vater"))).toBe("verworfen");
});

test("Verworfen: Was daran hängt, entfällt; später wartet", () => {
  const s = einlesen();
  const e = (art: "verworfen" | "spaeter") => entscheide(s, id("johann-vater"), { art, zeit });
  const lage = (x: Fundstand) => ["johann-vater", "lorenz-vater"].map((k) => lageVon(muster, x, fund(x, k)));
  expect(lage(e("verworfen"))).toEqual(["verworfen", "entfallen"]);
  expect(lage(e("spaeter"))).toEqual(["spaeter", "wartet"]);
  expect(lage(entscheide(e("verworfen"), id("johann-vater"), undefined))).toEqual(["offen", "wartet"]);
});

test("Ergänzung: nur Gewähltes, Bisheriges ist zu sehen, Gleiches fehlt", () => {
  const s = einlesen();
  const f = fund(s, "theresia-taufe");
  const { wert } = zieleVon(muster, s, f).ziele[0]!;
  const zeilen = zeilenZu(muster, s, f, wert);
  expect(zeilen.find((z) => z.id === "geburt.datum")).toEqual({ id: "geburt.datum", titel: "Geburtsdatum", neu: "3. Oktober 1871", bisher: "um 1872" });
  const [b, danach] = nimm(muster, s, "theresia-taufe", { zeilen: ["taufe.datum", "taufe.paten"] });
  const t = wer(b, "@I2@");
  expect(ereignis(t, "geburt")).toEqual(ereignis(wer(muster, "@I2@"), "geburt"));
  expect(ereignis(t, "taufe")).toMatchObject({ paten: "Anna Entwurf", datum: { text: "4.10.1871" } });
  expect(zeilenZu(b, danach, f, wert).map((z) => z.id)).not.toContain("taufe.datum");
  // Zweimal übernommen steht die Quelle nur einmal da.
  const [nochmal] = nimm(b, danach, "theresia-taufe");
  expect(wer(nochmal, "@I2@").vertraulich!.match(/Quelle/g)).toHaveLength(1);
  expect(wer(nochmal, "@I2@").kirchenbuch).toHaveLength(1);
  const [link] = nimm(muster, s, "theresia-wikitree");
  expect(wer(link, "@I2@").kirchenbuch).toBeUndefined();
  expect(wer(link, "@I2@")).toMatchObject({ vertraulich: expect.stringContaining("noch zu prüfen: Mögliche Seite bei WikiTree, https://www.wikitree.com/wiki/Probst-0") });
});

test("Doppelte: schon eingetragene Eltern werden erkannt und nie verdoppelt", () => {
  // Karl (I7) hat Johann und Theresia als Eltern.
  const karl = { karl: { gedcomId: "@I7@", vorname: "Karl", nachname: "Muster", geschlecht: "m", geburt: "21.6.1897", tod: "1978" } };
  const s = einlesen(mit([vater({ id: "da", zu: "karl", vorname: "Johann", angaben: { geburt: { datum: "1868" } } }), vater({ id: "falsch", zu: "karl", vorname: "Xaver", nachname: "Anders" })], karl));
  const vorher = Object.keys(muster.personen).length;
  expect(zieleVon(muster, s, fund(s, "da")).ziele.map((z) => z.wert)).toEqual([`da:${wer(muster, "@I1@").id}`]);
  const [b, danach, personId] = nimm(muster, s, "da", { zeilen: [] });
  expect(personId).toBe(wer(muster, "@I1@").id);
  expect(Object.keys(b.personen)).toHaveLength(vorher);
  expect(lageVon(b, danach, fund(s, "da"))).toBe("uebernommen");
  // Gleicher Name, aber jünger als das Kind: kommt als Vater nicht in Frage.
  const jung = speicherePerson(muster, { ...wer(muster, "@I7@"), id: "p_x", vorname: "Lorenz", elternFamilieId: undefined, familienIds: [] }, urheber);
  expect(zieleVon(jung, einlesen(), fund(einlesen(), "johann-vater"))).toEqual({ ziele: [{ wert: "neu", name: "Neu eintragen" }], aehnliche: [] });
  expect(zieleVon(muster, s, fund(s, "falsch"))).toEqual({ ziele: [], aehnliche: [], besetzt: wer(muster, "@I1@") });
});

test("Gefundene Eltern sind schon ein Paar: Das Kind kommt in deren Familie", () => {
  const anna = { ...neuePerson({ vorname: "Anna", nachname: "Muster", geschlecht: "w" }, urheber), id: "p_neu", gedcomId: "@X@" };
  const b = speicherePerson(muster, anna, urheber);
  const s = einlesen(mit([vater({ id: "v", zu: "anna", vorname: "Johann", angaben: { geburt: { datum: "14.3.1868" } } })], { anna: { gedcomId: "@X@", vorname: "Anna", nachname: "Muster", geschlecht: "w", geburt: "1899" } }));
  const johann = wer(b, "@I1@");
  const ziel = zieleVon(b, s, fund(s, "v")).ziele.map((z) => z.wert).find((w) => w.split(":").length === 3)!;
  expect(ziel).toBe(`da:${johann.id}:${johann.familienIds[0]}`);
  const [neu] = nimm(b, s, "v", { ziel, zeilen: [] });
  expect(elternVon(neu, neu.personen.p_neu!).map((p) => p.vorname)).toEqual(["Johann", "Theresia"]);
  expect(Object.keys(neu.familien)).toHaveLength(Object.keys(muster.familien).length);
});

test("Geschwister, Kind und Partnerin samt Hochzeit", () => {
  const s = einlesen(mit([
    vater({ id: "schwester", rolle: "schwester", vorname: "Cäcilia" }),
    vater({ id: "sohn", rolle: "sohn", vorname: "Vinzenz", angaben: { geburt: { datum: "1899" }, tod: { datum: "1900" } } }),
    vater({ id: "frau", rolle: "partnerin", vorname: "Barbara", nachname: "Entwurf", heirat: { datum: "1920" } }),
  ]));
  let [b, t] = [muster as Stammbaum, s];
  for (const k of ["schwester", "sohn", "frau"]) [b, t] = nimm(b, t, k);
  const johann = wer(b, "@I1@");
  expect(b.personen.p_schwester!.elternFamilieId).toBe(johann.elternFamilieId);
  expect(kinderVon(b, familienVon(b, johann)[0]!).map((k) => k.vorname)).toContain("Vinzenz");
  expect(ereignis(familienVon(b, b.personen.p_frau!)[0]!, "heirat")?.datum?.text).toBe("1920");
  expect(johann.familienIds).toHaveLength(2);
});

test("Spätere Fassung und andere Recherche: Entschiedenes bleibt entschieden", () => {
  const s = entscheide(einlesen(), id("johann-vater"), { art: "verworfen", zeit });
  const zweite = nimmAuf(s, liesFunde({ ...datei, funde: [{ ...datei.funde[1], anmerkung: "Neu gelesen" }, vater({ id: "mehr", rolle: "bruder", vorname: "Alois" })] }));
  expect([zweite.neu.length, zweite.entfernt]).toEqual([1, 3]);
  expect(zweite.stand.funde.map((f) => f.id)).toEqual(["johann-vater", "johann-mutter", "mehr"].map(id));
  expect(fund(zweite.stand, "johann-mutter").anmerkung).toBe("Neu gelesen");
  expect(lageVon(muster, zweite.stand, fund(zweite.stand, "johann-vater"))).toBe("verworfen");
  const andere = nimmAuf(s, liesFunde({ ...datei, recherche: "2027", funde: [vater({ id: "x" }), vater({ id: "y", vorname: "Lukas" })] })).stand;
  expect(andere.entscheidungen["2027:x"]?.art).toBe("verworfen");
  expect(andere.entscheidungen["2027:y"]).toBeUndefined();
  // Beide Recherchen führen zu derselben Person, also gibt es nur eine Gruppe.
  expect(gruppiere(muster, andere).filter((g) => g.bekannt.vorname === "Johann")).toHaveLength(1);
});

test("Übersicht: verständlich gezählt, Widersprüche zuerst", () => {
  expect(zaehltext(einlesen().funde)).toBe("3 neue Vorfahren und 2 Angaben");
  expect(zaehltext([fund(einlesen(), "johann-vater")])).toBe("1 neuer Vorfahre");
  expect(zaehltext([{ ...fund(einlesen(), "johann-vater"), rolle: "bruder" }])).toBe("1 neue Person");

  const [vater, mutter, , ergaenzung, hinweis] = datei.funde;
  const lies = (...funde: object[]) => einlesen({ ...datei, funde });
  const markiert = (s: Fundstand) => gruppiere(muster, s).map((g) => [g.bekannt.vorname, g.abweichung]);
  // Im Stammbaum steht ein anderer Geburtsort. Bei Johann betrifft „abweichend“ nur den Fund selbst.
  expect(markiert(einlesen())).toEqual([["Theresia", true], ["Johann", false]]);
  // „um 1872“ und 1871 vertragen sich.
  expect(markiert(lies({ ...ergaenzung, angaben: { geburt: { datum: "3.10.1871" } } }))).toEqual([["Theresia", false]]);
  const falsch = { ...ergaenzung, angaben: { tod: { datum: "3.3.1951" } } };
  const s = lies(vater!, mutter!, falsch);
  expect(markiert(s)).toEqual([["Theresia", true], ["Johann", false]]);
  // Genauer ist nicht anders.
  expect(markiert(lies({ ...ergaenzung, angaben: { tod: { datum: "7.2.1950" } } }))).toEqual([["Theresia", false]]);
  expect(markiert(entscheide(s, id("theresia-taufe"), { art: "spaeter", zeit: "" }))).toEqual([["Johann", false], ["Theresia", true]]);
  expect(markiert(entscheide(s, id("theresia-taufe"), { art: "verworfen", zeit: "" }))).toEqual([["Johann", false], ["Theresia", false]]);

  const nenntEs = { ...vater, abweichend: ["Im Buch steht 1866, im Stammbaum steht 1868."] };
  expect(markiert(lies(nenntEs, { ...ergaenzung, angaben: { beruf: "Müllerin" } }))).toEqual([["Johann", true], ["Theresia", false]]);
  expect(markiert(lies({ ...vater, abweichend: ["Im Buch 1866, im Stammbaum der 14.3.1868."] }))).toEqual([["Johann", true]]);
  expect(markiert(lies({ ...vater, abweichend: ["Steht nur im Stammbaum, nicht im Buch."] }))).toEqual([["Johann", false]]);
  // Gibt es eine eigene Korrektur, zählt nur sie.
  expect(markiert(lies(nenntEs, { ...ergaenzung, person: "johann", angaben: { beruf: "Müller" } }))).toEqual([["Johann", false]]);
  expect(markiert(lies({ ...hinweis, anmerkung: "Vielleicht eine andere Theresia.", quellen: vater!.quellen }))).toEqual([["Theresia", true]]);
});

test("Art eines Funds: neue Person, Ergänzung, Abweichung, Hinweis", () => {
  const s = einlesen();
  const art = (kurz: string, b = muster, stand = s) => artVon(b, stand, fund(stand, kurz));
  expect(["johann-vater", "lorenz-vater", "theresia-taufe", "theresia-wikitree"].map((k) => art(k))).toEqual(["neu", "neu", "abweichung", "hinweis"]);
  const nurLuecke = einlesen({ ...datei, funde: [{ ...datei.funde[3], angaben: { taufe: { datum: "4.10.1871" } } }] });
  expect(art("theresia-taufe", muster, nurLuecke)).toBe("ergaenzung");
  // Der Vater steht inzwischen selbst im Stammbaum.
  const [mitVater] = nimm(muster, s, "johann-vater");
  expect(art("johann-vater", mitVater)).toBe("ergaenzung");
});

test("An der Lücke: nur, was jetzt zu entscheiden ist, und nur bei fehlenden Eltern", () => {
  const johann = wer(muster, "@I1@").id;
  const dort = (b: Stammbaum, s: Fundstand, wo = johann) => Object.entries(vorschlaegeAnLuecken(b, s).get(wo) ?? {}).map(([rolle, liste]) => `${rolle}: ${liste.map((v) => `${v.fund.vorname} +${v.dahinter}`).join(", ")}`);
  const s = einlesen();
  expect(dort(muster, s)).toEqual(["vater: Lorenz +1", "mutter: Agnes +0"]);
  expect([...vorschlaegeAnLuecken(muster, s).keys()]).toEqual([johann]);
  for (const art of ["spaeter", "verworfen"] as const) expect(dort(muster, entscheide(s, id("johann-vater"), { art, zeit }))).toEqual(["mutter: Agnes +0"]);

  // Der übernommene Vater bringt seinen eigenen Vorschlag mit.
  const [b, danach, lorenz] = nimm(muster, s, "johann-vater");
  expect(dort(b, danach)).toEqual(["mutter: Agnes +0"]);
  expect(dort(b, danach, lorenz)).toEqual(["vater: Matthias +0"]);

  // Zwei Kandidaten für dieselbe Stelle: der bessere zuerst. Wer schon eingetragene Eltern hat, bekommt keine vorgeschlagen.
  const zwei = einlesen(mit([vater(), vater({ id: "zweiter", vorname: "Lukas" })]));
  expect(dort(muster, zwei)).toEqual(["vater: Lorenz +0, Lukas +0"]);
  expect(vorschlaegeAnLuecken(b, zwei).size).toBe(0);
});

test("Bilder mit Abschrift: nur geprüft, einzeln abgelegt, Verweis nur auf Vorhandenes", () => {
  const gut = datei.eintraege["johann-taufe"];
  const quelle = (eintrag: string) => ({ ...datei.funde[0]!.quellen[0], eintrag });
  const { eintraege, funde, ausgelassen } = liesFunde({
    ...mit([vater({ quellen: ["gut", "svg", "ohne-text", "gibt-es-nicht", "constructor"].map(quelle) })]),
    eintraege: {
      gut: { ...gut, fremd: "x" },
      svg: { ...gut, bild: "data:image/svg+xml;base64,AAAA" },
      "ohne-text": { ...gut, lesung: { v: 1, lesbar: true } },
      schmutzig: { ...gut, bild: 'data:image/jpeg;base64,AA"onerror=' },
      riesig: { ...gut, bild: `data:image/jpeg;base64,${"A".repeat(3_000_000)}` },
      "nicht erlaubt": gut,
    },
  });
  expect(Object.keys(eintraege)).toEqual([id("gut")]);
  expect(eintraege[id("gut")]).toEqual({ bild: gut.bild, widerspruch: gut.widerspruch, lesung: gut.lesung });
  expect(funde[0]!.quellen.map((q) => q.eintrag)).toEqual([id("gut"), undefined, undefined, undefined, undefined]);
  expect(ausgelassen.map((a) => a.id)).toEqual(["svg", "ohne-text", "schmutzig", "riesig", "nicht erlaubt"]);
  // Auch an bloßen Hinweisen; nicht in der Liste der Funde selbst.
  const hinweis = einlesen({ ...mit([{ id: "h", person: "johann", nurHinweis: true, sicherheit: "sicher", quellen: [quelle("johann-taufe")] }]), eintraege: datei.eintraege });
  expect(fund(hinweis, "h").quellen[0]!.eintrag).toBe(id("johann-taufe"));
  expect(JSON.stringify(hinweis)).not.toContain("base64");
  // Zu viele Bilder: Was wegbleibt, wird genannt.
  const viele = liesFunde({ ...mit([vater()]), eintraege: Object.fromEntries(Array.from({ length: 402 }, (_, i) => [`b${i}`, gut])) });
  expect(Object.keys(viele.eintraege)).toHaveLength(400);
  expect(viele.ausgelassen.map((a) => a.id)).toEqual(["b400", "b401"]);
  // Dateien ohne Bilder gelten weiter.
  expect(liesFunde(mit([vater()])).eintraege).toEqual({});
});

test("Reine Links: gesammelt übernehmen, Zweifelhaftes bleibt einzeln, Rückgängig legt sie wieder vor", () => {
  const quelle = (n: number) => ({ titel: `Taufbuch Musterdorf, Bild ${n}`, link: `https://data.matricula-online.eu/de/beispiel/?pg=${n}` });
  const link = (kennung: string, person: string, mehr: object = {}) => ({ id: kennung, person, sicherheit: "sicher", passt: ["Tag und Name"], abweichend: [], quellen: [quelle(1)], ...mehr });
  const fremd = { vorname: "Franzl", nachname: "Beispil", geschlecht: "m", geburt: "1800" };
  const s = einlesen(mit([
    link("l1", "johann", { quellen: [quelle(1), quelle(2)] }), link("l2", "theresia"),
    link("angabe", "johann", { angaben: { beruf: "Bauer" } }), link("hochzeit", "johann", { heirat: { datum: "1890", mit: "theresia" } }),
    link("widerspruch", "johann", { abweichend: ["Alter passt nicht"] }), link("wohl", "johann", { sicherheit: "wahrscheinlich" }),
    link("hinweis", "johann", { nurHinweis: true }), link("woanders", "johann", { quellen: [quelle(1), { titel: "Eine Seite", link: "https://example.org/" }] }),
    link("ohne", "johann", { quellen: [{ titel: "Taufbuch" }] }), link("unklar", "fremd"),
  ], { ...datei.bekannte, fremd }));
  const links = reineLinks(gruppiere(muster, s));
  expect(links.map((l) => l.fund.id).sort()).toEqual([id("l1"), id("l2")]);

  const neu = uebernimmLinks(muster, s, links, urheber);
  const johann = wer(neu, "@I1@");
  expect(johann.kirchenbuch?.map((k) => k.link)).toEqual([quelle(1).link, quelle(2).link]);
  expect(johann.vertraulich).toContain("Quelle (Recherche, sicher): Taufbuch Musterdorf, Bild 1");
  const ohneLink = (p: Person) => ({ ...p, kirchenbuch: 0, vertraulich: 0, geaendert: 0, geaendertVon: 0, rev: 0 });
  expect(ohneLink(johann)).toEqual(ohneLink(wer(muster, "@I1@")));

  const danach = links.reduce((x, { fund: f, person }) => entscheide(x, f.id, { art: "uebernommen", zeit, personId: person.id }), s);
  expect(reineLinks(gruppiere(neu, danach))).toEqual([]);
  expect(lageVon(neu, danach, fund(danach, "l1"))).toBe("uebernommen");
  // Wer den Link später bei der Person löscht, bekommt ihn nicht noch einmal vorgelegt.
  expect(lageVon({ ...neu, personen: { ...neu.personen, [johann.id]: { ...johann, kirchenbuch: [] } } }, danach, fund(danach, "l1"))).toBe("uebernommen");
  expect(reineLinks(gruppiere(muster, danach))).toHaveLength(2);
});

test("Text in heutigem Deutsch: kommt zu dem, von dem er handelt, und nur einmal", () => {
  const eintrag = "johann-taufe";
  const quelle = (textZu?: string) => [{ titel: "Buch Nr. 7", eintrag, ...(textZu && { textZu }) }];
  const s = einlesen({ ...datei, funde: [
    vater({ quellen: quelle("bezug") }), { ...datei.funde[1], quellen: quelle("bezug") },
    { ...datei.funde[3], quellen: quelle("fund") }, vater({ id: "paar", quellen: quelle("fund") }), vater({ id: "schwester", quellen: quelle() }), vater({ id: "falsch", quellen: quelle("oma") }),
  ] });
  expect(["johann-vater", "schwester", "falsch"].map((k) => eintraegeVon(fund(s, k)))).toEqual([[id(eintrag)], [], []]);
  const text = "Johann wurde getauft. Pate war Franz [?].";
  const absatz = `Buch Nr. 7, in heutigem Deutsch ([?] ist nicht sicher zu lesen):\n${text}`;
  const voll = { ...s, funde: s.funde.map((f) => mitTexten(f, { [id(eintrag)]: text })) };
  const johann = wer(muster, "@I1@");
  const zeilen = (b: Stammbaum, kurz: string) => zeilenZu(b, voll, fund(voll, kurz), zieleVon(b, voll, fund(voll, kurz)).ziele[0]!.wert).filter((z) => z.vorgewaehlt);
  expect(zeilen(muster, "johann-vater")).toMatchObject([{ titel: `Lebensgeschichte von ${johann.vorname} ${johann.nachname}`, neu: absatz }]);
  expect(zeilen(muster, "paar")).toMatchObject([{ titel: "Lebensgeschichte von Lorenz Muster" }]);
  expect(zeilen(muster, "schwester")).toEqual([]);

  // Aus der Taufe des Sohnes: Der Text gehört zu ihm, nicht zum neu gefundenen Vater.
  const [mitVater, , vaterId] = nimm(muster, voll, "johann-vater");
  expect(mitVater.personen[johann.id]!.notiz).toBe([johann.notiz, absatz].filter(Boolean).join("\n\n"));
  expect(mitVater.personen[johann.id]!.elternFamilieId).toBeTruthy();
  expect(mitVater.personen[vaterId]!.notiz ?? "").not.toContain(text);
  // Die Mutter steht im selben Eintrag, der Text ist aber schon da.
  expect(zeilen(mitVater, "johann-mutter")).toEqual([]);
  // Von der Hochzeit handelt er vom Gefundenen selbst.
  const [mitPaar, , paarId] = nimm(muster, voll, "paar");
  expect(mitPaar.personen[paarId]!.notiz).toBe(absatz);
  expect(mitPaar.personen[johann.id]!.notiz).toBe(johann.notiz);
  // Abgewählt kommt nichts dazu, und ohne geladenen Text gibt es keine Zeile.
  expect(nimm(muster, voll, "johann-vater", { zeilen: [] })[0].personen[johann.id]!.notiz).toBe(johann.notiz);
  expect(zeilenZu(muster, s, fund(s, "johann-vater"), "neu").some((z) => z.vorgewaehlt)).toBe(false);
  // Gesammelt mit den Links.
  const theresia = Object.values(muster.personen).find((p) => p.id === personZu(muster, voll, id("theresia")).person!.id)!;
  const gesammelt = uebernimmLinks(muster, voll, [{ fund: fund(voll, "theresia-taufe"), person: theresia }], urheber);
  expect(gesammelt.personen[theresia.id]!.notiz).toBe([theresia.notiz, absatz].filter(Boolean).join("\n\n"));
});

test("Übersicht: Ein bloßer Link verdeckt keinen Widerspruch bei den Eltern", () => {
  const link = { id: "l", person: "johann", sicherheit: "sicher", quellen: [{ titel: "Taufbuch", link: "https://data.matricula-online.eu/x" }] };
  const eltern = vater({ abweichend: ["Im Stammbaum steht 1869"] });
  expect(gruppiere(muster, einlesen(mit([eltern, link])))[0]!.abweichung).toBe(true);
});
