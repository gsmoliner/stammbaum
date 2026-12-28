import { expect, test } from "vitest";
import { BRIEFE_AM_TAG, GROESSTER_BRIEF, MENGE_AM_TAG, onRequest } from "../../functions/api/briefkasten/[[weg]]";
import { CODE, FalscherSpeicher } from "../kasten";
import { entpackeAntwort, packeAntwort } from "@/lib/ergaenzungspaket";
import { entsiegle, istGeheimnis, kennungAus, neuesGeheimnis, neuesPaar, oeffneBitte, UmschlagDefekt, verschliesseBitte, versiegle } from "@/lib/umschlag";
import { hashMitPruefliste, liesPruefliste } from "@/lib/umzug";
import { ereignis, kinderVon, partnerIn } from "@/model/abfragen";
import { leseDatum } from "@/model/datum";
import { AndereFassung, fragenAn, jetzigerWert, liesAntwort, mitAusfuellbare, NAME_BLIEB, uebernimm, vorschlaege, type Antwort, type Auswahl, type Personenantwort } from "@/model/ergaenzung";
import type { Ereignis, Familie, Person, Stammbaum } from "@/model/typen";
import { baum as muster } from "./muster";

const bytes = (t: string) => new TextEncoder().encode(t);
const wer = { von: "test", zeit: "2026-12-23T12:00:00.000Z" };
const basis = { rev: 1, geaendert: "", geaendertVon: "" };
const wann = (art: Ereignis["art"], datum: string, ort?: string): Ereignis => ({ id: `${art}${datum}`, art, datum: leseDatum(datum), ...(ort && { ort }) });
const person = (id: string, mehr: Partial<Person> = {}): Person => ({ ...basis, id, vorname: id, nachname: "Muster", geschlecht: "u", ereignisse: [], medienIds: [], familienIds: [], ...mehr });
const familie = (id: string, mehr: Partial<Familie>): Familie => ({ ...basis, id, kinderIds: [], ereignisse: [], ...mehr });
const leer: Personenantwort = { felder: {}, ehen: [], kinder: [], nochJemand: [], fotos: [] };
const zeile = (mehr: object) => ({ vorname: "", nachname: "", geschlecht: "u" as const, datum: "", ort: "", ...mehr });

const stand: Stammbaum = {
  ...muster,
  personen: {
    Karl: person("Karl", { geschlecht: "m", familienIds: ["f1"], ereignisse: [wann("geburt", "1920"), wann("tod", "1990")] }),
    Anna: person("Anna", { geschlecht: "w", familienIds: ["f1"], ereignisse: [wann("geburt", "1955", "Musterdorf")] }),
    Eva: person("Eva", { geschlecht: "w", elternFamilieId: "f1", familienIds: ["f2"], beruf: "Lehrerin", ereignisse: [wann("geburt", "1980")] }),
    Tom: person("Tom", { geschlecht: "m", familienIds: ["f2"] }),
    Lea: person("Lea", { elternFamilieId: "f2" }),
  },
  familien: {
    f1: familie("f1", { partner1Id: "Karl", partner2Id: "Anna", kinderIds: ["Eva"] }),
    f2: familie("f2", { partner1Id: "Tom", partner2Id: "Eva", kinderIds: ["Lea"], notiz: "bleibt" }),
  },
};
const eva = stand.personen.Eva!;

test("Umschlag: Bitte nur mit dem Link lesbar, Antwort nur mit dem privaten Schlüssel", async () => {
  const [geheim, anderes] = [neuesGeheimnis(), neuesGeheimnis()];
  expect(istGeheimnis(geheim)).toBe(true);
  expect(await kennungAus(geheim)).toMatch(/^[\w-]{22}$/);
  expect(await kennungAus(geheim)).not.toBe(geheim);
  const bitte = await verschliesseBitte(bytes("Fragen"), geheim);
  expect(new TextDecoder().decode(await oeffneBitte(bitte, geheim))).toBe("Fragen");
  await expect(oeffneBitte(bitte, anderes)).rejects.toThrow(UmschlagDefekt);

  const [paar, fremd] = [await neuesPaar(), await neuesPaar()];
  const antwort = await versiegle(bytes("Antwort"), paar.oeffentlich, "a");
  expect(new TextDecoder().decode(await entsiegle(antwort, paar.privat, "a"))).toBe("Antwort");
  await expect(entsiegle(antwort, fremd.privat, "a")).rejects.toThrow(UmschlagDefekt);
  // Eine Antwort lässt sich nicht einer anderen Bitte unterschieben.
  await expect(entsiegle(antwort, paar.privat, "b")).rejects.toThrow(UmschlagDefekt);
});

const ID = "abcdefghijklmnopqrstuv";
function kasten(env: object = {}) {
  const speicher = new FalscherSpeicher();
  const rufe = async (methode: string, weg: string, { code, inhalt }: { code?: string; inhalt?: string } = {}) => {
    const headers = { ...(code && { "X-Code": code }), ...(inhalt && { "Content-Length": String(bytes(inhalt).length) }) };
    return onRequest({ request: new Request(`https://x.example/api/briefkasten${weg}`, { method: methode, headers, body: inhalt }), env: { BRIEFKASTEN: speicher, BRIEFKASTEN_CODE: CODE, ...env } });
  };
  return { speicher, rufe };
}

test("Briefkasten: nur der Eigentümer legt Bitten an, holt ab und löscht", async () => {
  const { speicher, rufe } = kasten();
  const status = async (...a: Parameters<typeof rufe>) => (await rufe(...a)).status;
  expect([await status("GET", "", { code: CODE }), await status("GET", "", { code: "falsch" }), await status("GET", "")]).toEqual([204, 401, 401]);
  expect(await status("PUT", `/bitte/${ID}`, { inhalt: "x" })).toBe(401);
  // Ohne offene Bitte lässt sich nichts einwerfen.
  expect(await status("PUT", `/antwort/${ID}`, { inhalt: "x" })).toBe(404);
  expect(await status("PUT", `/bitte/${ID}`, { inhalt: "Fragen", code: CODE })).toBe(204);
  expect(await (await rufe("GET", `/bitte/${ID}`)).text()).toBe("Fragen");
  expect(await status("PUT", `/antwort/${ID}`, { inhalt: "erste" })).toBe(204);
  expect(await status("PUT", `/antwort/${ID}`, { inhalt: "zweite" })).toBe(204);
  expect(await status("GET", `/antwort/${ID}`)).toBe(401);
  expect(await (await rufe("GET", `/antwort/${ID}`, { code: CODE })).text()).toBe("zweite");
  expect([...speicher.daten.values()].map((d) => d.ttl)).toEqual([2592000, 2592000]);
  expect(await status("DELETE", `/bitte/${ID}`)).toBe(401);
  expect(await status("DELETE", `/bitte/${ID}`, { code: CODE })).toBe(204);
  expect(speicher.daten.size).toBe(0);
  expect(await status("GET", "/bitte/..%2f")).toBe(404);
});

test("Briefkasten: Grenzen für Größe und Anzahl, nicht eingerichtet", async () => {
  const { rufe } = kasten();
  await rufe("PUT", `/bitte/${ID}`, { inhalt: "x", code: CODE });
  expect((await rufe("PUT", `/bitte/${ID}`, { inhalt: "x".repeat(50_001), code: CODE })).status).toBe(413);
  expect((await rufe("PUT", `/antwort/${ID}`)).status).toBe(413);
  expect((await rufe("PUT", `/antwort/${ID}`, { inhalt: "x".repeat(8_000_001) })).status).toBe(413);
  const mal = [];
  for (let i = 0; i < 21; i++) mal.push((await rufe("PUT", `/antwort/${ID}`, { inhalt: "x" })).status);
  expect(mal.filter((s) => s === 204)).toHaveLength(20);
  expect(mal.at(-1)).toBe(429);
  for (const [env, fehlt] of [
    [{ BRIEFKASTEN: undefined }, "speicher"],
    [{ BRIEFKASTEN: "Text statt Speicher" }, "speicher"],
    [{ BRIEFKASTEN_CODE: undefined }, "code"],
    [{ BRIEFKASTEN_CODE: "x".repeat(19) }, "code-zu-kurz"],
    [{ BRIEFKASTEN: undefined, BRIEFKASTEN_CODE: undefined }, "speicher,code"],
  ] as const) {
    const antwort = await kasten(env).rufe("GET", "", { code: "kurz" });
    expect([antwort.status, antwort.headers.get("X-Briefkasten"), antwort.headers.get("X-Briefkasten-Fehlt")]).toEqual([503, "1", fehlt]);
  }
  const genau = "x".repeat(20);
  expect((await kasten({ BRIEFKASTEN_CODE: genau }).rufe("GET", "", { code: genau })).status).toBe(204);
});

test("Schlitz eines Familien-Links: viele werfen ein, nur der Eigentümer holt ab", async () => {
  const { speicher, rufe } = kasten();
  const status = async (...a: Parameters<typeof rufe>) => (await rufe(...a)).status;
  const brief = (nr: number) => String(nr).padStart(22, "0");
  const schlitz = `/familie/${ID}`;
  expect(await status("PUT", schlitz)).toBe(401);
  expect(await status("PUT", `${schlitz}/${brief(1)}`, { inhalt: "x" })).toBe(404);
  expect(await status("PUT", schlitz, { code: CODE })).toBe(204);
  expect(await status("PUT", `${schlitz}/${brief(1)}`, { inhalt: "eins" })).toBe(204);
  expect(await status("PUT", `${schlitz}/${brief(2)}`, { inhalt: "zwei" })).toBe(204);
  expect(await status("PUT", `${schlitz}/${brief(3)}`, { inhalt: "x".repeat(GROESSTER_BRIEF + 1) })).toBe(413);
  for (const weg of [schlitz, `${schlitz}/${brief(1)}`]) for (const methode of ["GET", "DELETE"]) expect(await status(methode, weg)).toBe(401);
  expect(await (await rufe("GET", schlitz, { code: CODE })).json()).toEqual([brief(1), brief(2)]);
  expect(await (await rufe("GET", `${schlitz}/${brief(1)}`, { code: CODE })).text()).toBe("eins");
  expect(speicher.daten.get(`brief:${ID}:${brief(1)}`)?.ttl).toBe(2592000);
  expect(await status("DELETE", `${schlitz}/${brief(1)}`, { code: CODE })).toBe(204);
  // Abgeholtes zählt für die Tagesgrenze weiter.
  const mal = [];
  for (let i = 3; i <= BRIEFE_AM_TAG + 1; i++) mal.push(await status("PUT", `${schlitz}/${brief(i)}`, { inhalt: "x" }));
  expect([mal.filter((s) => s === 204).length, mal.at(-1)]).toEqual([BRIEFE_AM_TAG - 2, 429]);
  // Abgeschaltet: Neues geht nicht mehr, Wartendes lässt sich noch holen.
  expect(await status("DELETE", schlitz, { code: CODE })).toBe(204);
  expect(await status("PUT", `${schlitz}/${brief(99)}`, { inhalt: "x" })).toBe(404);
  expect(await status("GET", `${schlitz}/${brief(2)}`, { code: CODE })).toBe(200);
});

test("Vorschläge mit Fotos: je Link und Tag nur eine begrenzte Menge", async () => {
  const { rufe } = kasten();
  const schlitz = `/familie/${ID}`;
  await rufe("PUT", schlitz, { code: CODE });
  const gross = "x".repeat(GROESSTER_BRIEF);
  const status = [];
  for (let i = 0; i <= Math.floor(MENGE_AM_TAG / GROESSTER_BRIEF); i++) status.push((await rufe("PUT", `${schlitz}/${String(i).padStart(22, "0")}`, { inhalt: gross })).status);
  expect(status.at(-1)).toBe(429);
  expect(status.slice(0, -1).every((s) => s === 204)).toBe(true);
});

test("Vorschlag aus dem Familien-Link: Namen berichtigen, Absender und Quelle, nichts Fremdes", () => {
  const roh = { schemaVersion: 1, zeit: "z", personId: "Eva", von: " Tom ", quelle: "x".repeat(300), hinweis: "", unbekannt: 1, personen: [{ felder: { vorname: "Ewa", nachname: "Muster" } }] };
  const a = liesAntwort(roh);
  expect(a).toMatchObject({ personId: "Eva", von: "Tom", quelle: "x".repeat(200) });
  expect(a).not.toHaveProperty("unbekannt");
  expect(() => liesAntwort({ ...roh, schemaVersion: 2 })).toThrow(AndereFassung);
  // Der Nachname steht schon so da.
  const liste = vorschlaege(stand, eva, a.personen[0]!);
  expect(liste).toEqual([{ id: "vorname", art: "feld", feld: "vorname", neu: "Ewa" }]);
  expect(jetzigerWert(stand, eva, { vorschlag: liste[0]! })).toBe("Eva");
  expect(uebernimm(stand, "Eva", [{ vorschlag: liste[0]! }], wer).personen.Eva).toMatchObject({ vorname: "Ewa", nachname: "Muster" });
  // Der Ergänzungslink fragt nie nach dem Namen, auch wenn er fehlt.
  expect(fragenAn(stand, person("x", { vorname: "", nachname: "" })).felder).not.toContain("vorname");
});

test("Formular: nur Lücken, nichts Vorhandenes, keine Krankheiten", () => {
  const f = fragenAn(stand, eva);
  expect(f).toEqual({ name: "Eva Muster", nachname: "Muster", verstorben: false, felder: ["geburtsname", "geburtsort", "wohnort", "ausbildung", "geschichte"], ehen: true, kinder: true, nochJemand: true });
  expect(JSON.stringify(f)).not.toMatch(/Tom|Lea|1980|Lehrerin/);
  expect(fragenAn(stand, stand.personen.Karl!, "Vater").felder).not.toContain("geburtsname");
  expect(fragenAn(stand, stand.personen.Karl!, "Vater").felder).toContain("sterbeort");
  // Anna lebt vielleicht noch, sie fragt man selbst.
  expect(mitAusfuellbare(stand, eva).map((m) => [m.person.id, m.wer])).toEqual([["Karl", "Vater"]]);
});

test("Übernehmen: nur Ausgewähltes, Vorhandenes bleibt", () => {
  const antwort: Personenantwort = {
    ...leer,
    felder: { geburtsname: "Beispiel", geburtsdatum: "4.5.1980", geburtsort: "Neustadt", beruf: "Direktorin", geschichte: "Neu" },
    ehen: [zeile({ vorname: "Tom", datum: "2005", ort: "Musterstadt" })],
    kinder: [zeile({ vorname: "Lea", datum: "2010" }), zeile({ vorname: "Max", geschlecht: "m" })],
  };
  const liste = vorschlaege(stand, eva, antwort);
  const alle = liste.map((v): Auswahl => ({ vorschlag: v, ziel: v.art === "feld" ? undefined : v.ziele[0]!.wert }));
  expect(alle.map((a) => a.ziel).filter(Boolean)).toEqual(["f2", "Lea", "neu:f2"]);
  expect(jetzigerWert(stand, eva, alle.find((a) => a.vorschlag.id === "beruf")!)).toBe("Lehrerin");

  const neu = uebernimm(stand, "Eva", alle.filter((a) => a.vorschlag.id !== "beruf"), wer);
  const p = neu.personen.Eva!;
  expect([p.weitereNamen, p.beruf, p.notiz]).toEqual([["geb. Beispiel"], "Lehrerin", "Neu"]);
  expect(p.ereignisse).toHaveLength(1);
  expect(ereignis(p, "geburt")).toMatchObject({ ort: "Neustadt", datum: { text: "4.5.1980" } });
  expect(neu.familien.f2).toMatchObject({ notiz: "bleibt" });
  expect(ereignis(neu.familien.f2!, "heirat")).toMatchObject({ ort: "Musterstadt", datum: { text: "2005" } });
  expect(kinderVon(neu, neu.familien.f2!).map((k) => k.vorname)).toEqual(["Lea", "Max"]);
  expect(ereignis(neu.personen.Lea!, "geburt")?.datum?.text).toBe("2010");
  expect(Object.keys(neu.personen)).toHaveLength(6);
  expect(stand.personen.Eva).toBe(eva);
  expect(uebernimm(stand, "Eva", [], wer)).toBe(stand);
});

test("Neue Ehe mit Kind bei jemandem ohne Familie landet in derselben Familie", () => {
  const allein = { ...stand, personen: { ...stand.personen, Uli: person("Uli") } };
  const liste = vorschlaege(allein, allein.personen.Uli!, { ...leer, ehen: [zeile({ vorname: "Rosa", geschlecht: "w" })], kinder: [zeile({ vorname: "Ida" })] });
  const neu = uebernimm(allein, "Uli", liste.map((v) => ({ vorschlag: v, ziel: "neu" })), wer);
  const uli = neu.personen.Uli!;
  expect(uli.familienIds).toHaveLength(1);
  const f = neu.familien[uli.familienIds[0]!]!;
  expect([partnerIn(neu, f, uli)?.vorname, kinderVon(neu, f).map((k) => k.vorname)]).toEqual(["Rosa", ["Ida"]]);
});

const verheiratet = (mehr: Partial<Person> = {}): Stammbaum => ({
  ...stand,
  personen: { ...stand.personen, Eva: { ...eva, ...mehr } },
  familien: { ...stand.familien, f2: { ...stand.familien.f2!, ereignisse: [wann("heirat", "3.6.2005", "Musterstadt")] } },
});
const wie = (liste: ReturnType<typeof vorschlaege>, ziel?: string) => liste.map((v): Auswahl => ({ vorschlag: v, ziel: ziel ?? (v.art === "feld" ? undefined : v.ziele[0]?.wert) }));

test("Name nach der Heirat: eigens gefragt nur, wenn die Hochzeit dasteht und der Name fehlt", () => {
  const fragt = (b: Stammbaum, id = "Eva") => fragenAn(b, b.personen[id]!).nameDanach;
  expect(fragt(verheiratet())).toBe(true);
  expect(fragenAn(verheiratet(), eva).ehen).toBe(false);
  expect(fragt(stand)).toBeUndefined();
  expect(fragt(verheiratet(), "Tom")).toBeUndefined();
  expect(fragt(verheiratet({ namen: [{ id: "n1", name: "Beispiel", anlass: "heirat" }] }))).toBeUndefined();
  // „Muster, geb. Vorlage“: Muster ist schon der spätere Name.
  expect(fragt(verheiratet({ weitereNamen: ["geb. Vorlage"] }))).toBeUndefined();
  expect(fragt(verheiratet({ weitereNamen: ["geb. Muster"] }))).toBe(true);
  expect(JSON.stringify(fragenAn(verheiratet(), eva))).not.toMatch(/Tom|2005|Musterstadt/);
});

test("Name nach einer eingetragenen Hochzeit: Datum der Hochzeit, Geburtsname bleibt, nichts doppelt", () => {
  const da = verheiratet();
  const p = da.personen.Eva!;
  const liste = vorschlaege(da, p, { ...leer, nameDanach: "Beispiel" });
  expect(liste).toMatchObject([{ id: "nameDanach", art: "name", wessen: "person", ziele: [{ wert: "f2" }] }]);
  expect(jetzigerWert(da, p, wie(liste)[0]!)).toBeUndefined();
  const neu = uebernimm(da, "Eva", wie(liste), wer);
  expect(neu.personen.Eva).toMatchObject({ nachname: "Muster", namen: [{ name: "Beispiel", anlass: "heirat", datum: { text: "3.6.2005" } }] });
  expect(neu.familien).toEqual(da.familien);
  expect(jetzigerWert(neu, neu.personen.Eva!, wie(liste)[0]!)).toMatch(/^Beispiel \(Hochzeit/);
  expect(uebernimm(neu, "Eva", wie(liste), wer)).toBe(neu);
  for (const n of [NAME_BLIEB, "", undefined, "muster"]) expect(vorschlaege(da, p, { ...leer, nameDanach: n })).toEqual([]);
  expect(vorschlaege(neu, neu.personen.Eva!, { ...leer, nameDanach: "Beispiel" })).toEqual([]);
});

test("Name nach mehreren Hochzeiten: der Eigentümer wählt die passende", () => {
  const da = verheiratet({ familienIds: ["f2", "f3"] });
  da.personen.Udo = person("Udo", { familienIds: ["f3"] });
  da.familien.f3 = familie("f3", { partner1Id: "Udo", partner2Id: "Eva", ereignisse: [wann("heirat", "2015")] });
  const liste = vorschlaege(da, da.personen.Eva!, { ...leer, nameDanach: "Beispiel" });
  expect(liste[0]).toMatchObject({ ziele: [{ wert: "f2" }, { wert: "f3" }] });
  expect(uebernimm(da, "Eva", wie(liste, "f3"), wer).personen.Eva!.namen).toMatchObject([{ datum: { text: "2015" } }]);
});

test("Neue Hochzeit mit Namen für beide", () => {
  const allein = { ...stand, personen: { ...stand.personen, Uli: person("Uli") } };
  const antwort = { ...leer, ehen: [zeile({ vorname: "Rosa", nachname: "Beispiel", geschlecht: "w", datum: "1950", nameDanach: NAME_BLIEB, partnerDanach: "Muster" })] };
  const liste = vorschlaege(allein, allein.personen.Uli!, antwort);
  expect(liste.map((v) => v.id)).toEqual(["ehe0", "ehe0-partner"]);
  const neu = uebernimm(allein, "Uli", wie(liste), wer);
  const uli = neu.personen.Uli!;
  const rosa = partnerIn(neu, neu.familien[uli.familienIds[0]!]!, uli)!;
  expect(rosa).toMatchObject({ nachname: "Beispiel", namen: [{ name: "Muster", anlass: "heirat", datum: { text: "1950" } }] });
  expect(uli.namen).toBeUndefined();
  // Ohne die Hochzeit gibt es niemanden, dem der Name gehört.
  expect(uebernimm(allein, "Uli", wie(liste).slice(1), wer)).toBe(allein);

  const beide = vorschlaege(stand, eva, { ...leer, ehen: [zeile({ vorname: "Tom", datum: "2005", nameDanach: "Probe", partnerDanach: "Probe" })] });
  const mit = uebernimm(stand, "Eva", wie(beide), wer);
  expect([mit.personen.Eva!.namen?.[0]?.name, mit.personen.Tom!.namen?.[0]?.name, mit.personen.Eva!.nachname]).toEqual(["Probe", "Probe", "Muster"]);
  expect(Object.keys(mit.personen)).toHaveLength(5);
});

test("Nur der Name ohne weitere Angaben zur Hochzeit geht nicht verloren", () => {
  const roh = { schemaVersion: 1, personen: [{ ehen: [{ nameDanach: " Probe ", partnerDanach: 7 }, { nameDanach: "" }], nameDanach: "y".repeat(999), kinder: [{ nameDanach: "Probe" }] }] };
  const [a] = liesAntwort(roh).personen;
  expect(a!.ehen).toEqual([zeile({ nameDanach: "Probe" })]);
  expect([a!.nameDanach!.length, a!.kinder]).toEqual([200, []]);
  // Antworten aus früheren Fassungen kennen die Frage nicht.
  expect(liesAntwort({ schemaVersion: 1, personen: [{ ehen: [{ vorname: "Tom" }] }] }).personen[0]).toEqual({ ...leer, ehen: [zeile({ vorname: "Tom" })] });
  const liste = vorschlaege(stand, eva, { ...leer, ehen: a!.ehen });
  expect(liste.map((v) => v.id)).toEqual(["ehe0-name"]);
  expect(uebernimm(stand, "Eva", wie(liste), wer).personen.Eva!.namen).toMatchObject([{ name: "Probe", anlass: "heirat" }]);
  const allein = { ...stand, personen: { ...stand.personen, Uli: person("Uli") } };
  expect(uebernimm(allein, "Uli", wie(vorschlaege(allein, allein.personen.Uli!, { ...leer, nameDanach: "Probe" })), wer).personen.Uli!.namen).toMatchObject([{ name: "Probe" }]);
});

test("Gleiche Angaben sind kein Vorschlag, eine Geschichte wird angehängt", () => {
  const mit = { ...eva, notiz: "Alt" };
  const da = { ...stand, personen: { ...stand.personen, Eva: mit } };
  const liste = vorschlaege(da, mit, { ...leer, felder: { beruf: "Lehrerin", geburtsdatum: "1980", geschichte: "Neu" } });
  expect(liste.map((v) => v.id)).toEqual(["geschichte"]);
  expect(uebernimm(da, "Eva", [{ vorschlag: liste[0]! }], wer).personen.Eva!.notiz).toBe("Alt\n\nNeu");
});

test("Antwort von außen: Unbekanntes fällt weg, Längen sind begrenzt", async () => {
  const roh = {
    schemaVersion: 1,
    zeit: "2026-12-23",
    hinweis: 5,
    personen: [{ felder: { beruf: "x".repeat(999), ursache: "geheim", geburtsort: { a: 1 } }, ehen: "nein", kinder: [{}, { vorname: " Max ", geschlecht: "z" }], fotos: Array(9).fill("f") }, null],
  };
  const a = liesAntwort(roh);
  expect(Object.keys(a.personen[0]!.felder)).toEqual(["beruf"]);
  expect(a.personen[0]!.felder.beruf).toHaveLength(200);
  expect(a.personen[0]!.kinder).toEqual([zeile({ vorname: "Max" })]);
  expect([a.hinweis, a.personen[0]!.fotos.length, a.personen[1]]).toEqual(["", 5, leer]);
  expect(() => liesAntwort({ schemaVersion: 2 })).toThrow();

  const antwort: Antwort = { schemaVersion: 1, zeit: "z", hinweis: "Grüße", personen: [{ ...leer, fotos: ["b1", "b2"] }] };
  const paket = entpackeAntwort(await packeAntwort(antwort, new Map([["b1", new Blob(["eins"])], ["b2", new Blob(["zwei!"])]])));
  expect(paket.antwort).toEqual(antwort);
  expect([...paket.fotos].map(([id, b]) => [id, b.size])).toEqual([["b1", 4], ["b2", 5]]);
});

test("Umzug: Prüfliste übersteht den Weg über die Adresse, Fremdes nicht", () => {
  const liste = [{ gruppe: "Gruppe", text: "Übergröße „x“", personId: "p" }, { gruppe: "G", text: "t" }];
  const hash = hashMitPruefliste(liste, "#/");
  expect(liesPruefliste(hash.replace("#/umzug/", ""))).toEqual(liste);
  expect(hashMitPruefliste(liste, "#/baum")).toBe("#/baum");
  expect([liesPruefliste("%%"), liesPruefliste(btoa('{"a":1}')), liesPruefliste(btoa('[null,{"gruppe":1}]'))]).toEqual([[], [], []]);
});

test("Name aus der Antwort füllt nur, was beim Vorhandenen fehlt", () => {
  const ohne: Stammbaum = { ...stand, personen: { ...stand.personen, Tom: { ...stand.personen.Tom!, nachname: "" }, Lea: { ...stand.personen.Lea!, nachname: "" } } };
  const antwort: Personenantwort = { ...leer, ehen: [zeile({ vorname: "Tom", nachname: "Beispiel", datum: "2001" })], kinder: [zeile({ vorname: "Lea", nachname: "Beispiel", geschlecht: "w", datum: "2005" })] };
  const nimm = (baum: Stammbaum) => uebernimm(baum, "Eva", vorschlaege(baum, baum.personen.Eva!, antwort).map((v) => ({ vorschlag: v, ziel: v.art === "feld" ? undefined : v.ziele[0]!.wert })), wer);
  const gefuellt = nimm(ohne);
  expect([gefuellt.personen.Tom!.nachname, gefuellt.personen.Lea!.nachname, gefuellt.personen.Lea!.geschlecht]).toEqual(["Beispiel", "Beispiel", "w"]);
  // Was schon dasteht, bleibt.
  expect(nimm(stand).personen.Tom!.nachname).toBe("Muster");
});
