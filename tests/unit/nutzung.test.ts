import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { onRequest } from "../../functions/api/nutzung/[[weg]]";
import { CODE, FalscherSpeicher } from "../kasten";
import { GOOGLE } from "@/config";
import { dieserStammbaum, liesEinstellung, merke, schalteMitschrift, stammbaumkennung, stelleEin, waehleStammbaum } from "@/lib/nutzung";
import { ordneZu } from "@/model/aufzeichnung";
import { KNOEPFE } from "@/model/knoepfe";
import { alsText, bekannt, geraetestand, seitenname, stammbaeume, werteAus, type Ereignis, type Tag, type Vorschlag } from "@/model/nutzung";

const GERAET = "abcdefghijklmnopqrstuv";
const geraet = { art: "Computer", breite: 1440, hoehe: 900, groesse: "mittel", farben: "hell", app: true, version: "0.40.0" } as const;
const bytes = (t: string) => new TextEncoder().encode(t);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => {
    const token = (init.body as URLSearchParams).get("access_token");
    return token === "kaputt" ? new Response("{}", { status: 400 }) : Response.json({ aud: token === "fremd" ? "andere-app" : GOOGLE.clientId });
  }));
});
afterEach(() => {
  void waehleStammbaum(undefined);
  schalteMitschrift(false);
  vi.unstubAllGlobals();
});

function dienst(env: object = {}) {
  const speicher = new FalscherSpeicher();
  const rufe = (methode: string, weg: string, { code, token, inhalt }: { code?: string; token?: string; inhalt?: string } = {}) =>
    onRequest({
      request: new Request(`https://x.example/api/nutzung${weg}`, {
        method: methode,
        headers: { ...(code && { "X-Code": code }), ...(token && { Authorization: `Bearer ${token}` }), ...(inhalt && { "Content-Length": String(bytes(inhalt).length) }) },
        body: inhalt,
      }),
      env: { BRIEFKASTEN: speicher, BRIEFKASTEN_CODE: CODE, ...env },
    });
  return { speicher, rufe, status: async (...a: Parameters<typeof rufe>) => (await rufe(...a)).status };
}

test("Dienst: schreiben nur mit Anmeldung an dieser App, lesen nur mit Code, abgelegt verschlüsselt für 30 Tage", async () => {
  const { speicher, rufe, status } = dienst();
  const weg = `/tag/${GERAET}/2026-12-24`;
  for (const token of [undefined, "kaputt", "fremd"]) expect(await status("PUT", weg, { token, inhalt: "{}" })).toBe(401);
  expect(await status("PUT", weg, { token: "gut", inhalt: '{"v":1,"probe":"geheim"}' })).toBe(204);
  expect(await status("PUT", `/vorschlag/${GERAET}`, { token: "gut", inhalt: '{"text":"Größer bitte"}' })).toBe(204);
  const [eintrag] = speicher.daten.values();
  expect(eintrag!.ttl).toBe(30 * 24 * 60 * 60);
  expect(new TextDecoder().decode(eintrag!.wert)).not.toContain("geheim");

  expect(await status("GET", "", { code: "falsch" })).toBe(401);
  expect(await status("GET", "", { token: "gut" })).toBe(401);
  expect(await (await rufe("GET", "", { code: CODE })).json()).toEqual({
    tage: [{ geraet: GERAET, datum: "2026-12-24", inhalt: { v: 1, probe: "geheim" } }],
    vorschlaege: [{ id: GERAET, inhalt: { text: "Größer bitte" } }],
  });
  expect(await status("DELETE", `/vorschlag/${GERAET}`, { token: "gut" })).toBe(401);
  expect(await status("DELETE", `/vorschlag/${GERAET}`, { code: CODE })).toBe(204);
  expect(await status("DELETE", `/geraet/${GERAET}`)).toBe(401);
  expect(await status("DELETE", `/geraet/${GERAET}`, { token: "gut" })).toBe(204);
  expect(speicher.daten.size).toBe(0);
});

test("Dienst: Grenzen, falsche Wege, neuer Code, Bitten des Briefkastens bleiben unberührt", async () => {
  const { speicher, rufe, status } = dienst();
  await speicher.put(`bitte:${GERAET}`, bytes("x").buffer, { expirationTtl: 1 });
  expect(await status("PUT", `/vorschlag/${GERAET}`, { token: "gut", inhalt: "x".repeat(20_001) })).toBe(413);
  expect(await status("PUT", `/tag/${GERAET}`, { token: "gut", inhalt: "{}" })).toBe(404);
  expect(await status("PUT", "/tag/kurz/2026-12-24", { token: "gut", inhalt: "{}" })).toBe(404);
  expect(await status("GET", `/tag/${GERAET}/2026-12-24`, { code: CODE })).toBe(405);
  await rufe("PUT", `/tag/${GERAET}/2026-12-24`, { token: "gut", inhalt: "{}" });
  const neu = "ein-anderer-code-0123456789";
  const antwort = await onRequest({ request: new Request("https://x.example/api/nutzung", { headers: { "X-Code": neu } }), env: { BRIEFKASTEN: speicher, BRIEFKASTEN_CODE: neu } });
  expect(await antwort.json()).toEqual({ tage: [], vorschlaege: [] });
  await rufe("DELETE", `/geraet/${GERAET}`, { token: "gut" });
  expect([...speicher.daten.keys()]).toEqual([`bitte:${GERAET}`]);
  expect(await dienst({ BRIEFKASTEN: undefined }).status("GET", "", { code: CODE })).toBe(503);
});

test("Dienst: alles löschen nur mit Code, nur Protokoll und Vorschläge, Gelöschtes kommt nicht zurück", async () => {
  const { speicher, rufe, status } = dienst();
  const fremde = ["bitte", "antwort", "familie", "brief", "lesen-auftrag", "lesen-bild", "lesen-antwort"].map((art) => `${art}:${GERAET}`);
  for (const name of fremde) await speicher.put(name, bytes("x").buffer, { expirationTtl: 1 });
  const zweites = GERAET.toUpperCase();
  const jetzt = Date.now();
  const tag = (...zeiten: number[]) => JSON.stringify({ v: 1, geraet, ereignisse: zeiten.map((z) => ({ z, a: "seite", w: "Startseite" })) });
  const weg = `/tag/${GERAET}/2026-12-26`;
  await rufe("PUT", weg, { token: "gut", inhalt: tag(jetzt - 5000) });
  await rufe("PUT", `/tag/${zweites}/2026-12-25`, { token: "gut", inhalt: tag(jetzt - 9000) });
  await rufe("PUT", `/vorschlag/${GERAET}`, { token: "gut", inhalt: "{}" });

  const vorher = speicher.daten.size;
  for (const zugang of [{}, { code: "falsch" }, { token: "gut" }]) expect(await status("DELETE", "", zugang)).toBe(401);
  expect(speicher.daten.size).toBe(vorher);
  expect(await status("DELETE", "", { code: CODE })).toBe(204);
  expect([...speicher.daten.keys()].sort()).toEqual([...fremde, "nutzung-geleert"].sort());

  // Ein anderes Gerät schickt den ganzen Tag noch einmal, zuerst nur Altes, dann mit etwas Neuem.
  const tage = async () => ((await (await rufe("GET", "", { code: CODE })).json()) as { tage: Tag[] }).tage;
  expect(await status("PUT", weg, { token: "gut", inhalt: tag(jetzt - 5000) })).toBe(204);
  expect(await tage()).toEqual([]);
  const neu = Date.now() + 5000;
  expect(await status("PUT", weg, { token: "gut", inhalt: tag(jetzt - 5000, neu) })).toBe(204);
  expect((await tage()).map((t) => t.inhalt.ereignisse.map((e) => e.z))).toEqual([[neu]]);
});

const [A, B] = ["A".repeat(22), "B".repeat(22)] as const;
const [G1, G2, G3] = ["1".repeat(22), "2".repeat(22), "3".repeat(22)] as const;
const sendung = (...zeiten: number[]) => JSON.stringify({ v: 1, geraet, ereignisse: zeiten.map((z) => ({ z, a: "seite", w: "Startseite" })) });

test("Dienst: je Stammbaum getrennt, Früheres nur zugeordnet, wo das Gerät eindeutig ist", async () => {
  const { rufe, status } = dienst();
  const lege = (weg: string, inhalt = sendung(1)) => rufe("PUT", weg, { token: "gut", inhalt });
  await lege(`/tag/${G1}/2026-12-25`);
  await lege(`/tag/${G1}/2026-12-26/${A}`);
  await lege(`/tag/${G2}/2026-12-25`);
  await lege(`/tag/${G2}/2026-12-26/${A}`);
  await lege(`/tag/${G2}/2026-12-26/${B}`);
  await lege(`/tag/${G3}/2026-12-25`);
  await lege(`/vorschlag/${G1}/${B}`, "{}");
  await lege(`/vorschlag/${G2}`, "{}");
  const alles = async () => (await (await rufe("GET", "", { code: CODE })).json()) as { tage: Tag[]; vorschlaege: { id: string; stammbaum?: string }[] };
  const kurz = async () => (await alles()).tage.map((t) => `${t.geraet[0]} ${t.datum.slice(8)} ${t.stammbaum?.[0] ?? "-"}`).sort();
  expect(await kurz()).toEqual(["1 25 A", "1 26 A", "2 25 -", "2 26 A", "2 26 B", "3 25 -"]);
  expect((await alles()).vorschlaege.map((v) => v.stammbaum)).toEqual([B, undefined]);

  // Kommt derselbe Tag später mit Stammbaum, ersetzt er den ohne.
  await lege(`/tag/${G3}/2026-12-25/${B}`);
  expect(await kurz()).toContain("3 25 B");
  expect(await kurz()).toHaveLength(6);

  for (const zugang of [{}, { code: "falsch" }, { token: "gut" }]) expect(await status("DELETE", `/stammbaum/${A}`, zugang)).toBe(401);
  expect(await status("DELETE", `/stammbaum/${A}`, { code: CODE })).toBe(204);
  // Das Alte vom zweiten Gerät war nicht eindeutig und fällt danach nicht dem anderen Stammbaum zu.
  expect(await kurz()).toEqual(["2 25 -", "2 26 B", "3 25 B"]);
  // Gelöschtes kommt nicht zurück, weder mit noch ohne Stammbaum; der andere ist nicht betroffen.
  const spaeter = Date.now() + 5000;
  await lege(`/tag/${G1}/2026-12-26/${A}`, sendung(1, spaeter));
  await lege(`/tag/${G1}/2026-12-25`);
  await lege(`/tag/${G2}/2026-12-26/${B}`, sendung(1, 2));
  expect((await alles()).tage.map((t) => [t.geraet[0], t.inhalt.ereignisse.length]).sort()).toEqual([["1", 1], ["2", 1], ["2", 2], ["3", 1]]);

  expect(await status("DELETE", `/vorschlag/${G1}/${B}`, { code: CODE })).toBe(204);
  expect((await alles()).vorschlaege.map((v) => v.id)).toEqual([G2]);
  expect(await status("DELETE", `/geraet/${G2}`, { token: "gut" })).toBe(204);
  expect(await kurz()).toEqual(["1 26 A", "3 25 B"]);
  expect(await status("DELETE", `/geraet/${G2}/${A}`, { token: "gut" })).toBe(404);
});

test("Zuordnen und Reihenfolge der Stammbäume", () => {
  expect(ordneZu([{ geraet: "g" }, { geraet: "g", stammbaum: "a" }], ["g"])[0]).toEqual({ geraet: "g" });
  const tag = (stammbaum: string, datum: string) => ({ ...TAG, stammbaum, datum });
  expect(stammbaeume([tag("b", "2026-12-26"), tag("a", "2026-12-26"), tag("c", "2026-12-20"), { ...TAG }], [])).toEqual(["c", "a", "b"]);
});

test("Kennung des Stammbaums: überall dieselbe, ohne die Datei zu verraten", async () => {
  const kennung = await stammbaumkennung("datei-1");
  expect(kennung).toMatch(/^[\w-]{22}$/);
  expect(await stammbaumkennung("datei-1")).toBe(kennung);
  expect(await stammbaumkennung("datei-2")).not.toBe(kennung);
});

test("Mitschrift: Tage je Stammbaum, vorher Aufgezeichnetes gehört zum angelegten", async () => {
  const tage = () => Object.entries(JSON.parse(localStorage.getItem("nutzung-tage") ?? "{}") as Record<string, { offen: boolean; ereignisse: { w: string }[] }>).map(([k, t]) => [k, t.ereignisse.map((x) => x.w)]);
  const heute = new Date().toLocaleDateString("sv-SE");
  const alt = (offen: boolean) => ({ offen, ereignisse: [{ z: 1, a: "seite", w: "Alt" }] });
  localStorage.setItem("nutzung-tage", JSON.stringify({ "2026-01-01": alt(false), "2026-01-02": alt(true) }));
  schalteMitschrift(true);
  merke("seite", "Anfang");
  expect(tage().at(-1)).toEqual([heute, ["Anfang"]]);
  await waehleStammbaum("eins");
  const eins = dieserStammbaum()!;
  merke("seite", "Danach");
  expect(tage()).toEqual([[`2026-01-02/${eins}`, ["Alt"]], [`${heute}/${eins}`, ["Anfang", "Danach"]]]);

  // Schnell gewechselt: Es gilt der zuletzt geöffnete.
  await Promise.all([waehleStammbaum("eins"), waehleStammbaum("zwei")]);
  expect(dieserStammbaum()).toBe(await stammbaumkennung("zwei"));
  merke("seite", "Zwei");
  expect(tage().at(-1)).toEqual([`${heute}/${dieserStammbaum()}`, ["Zwei"]]);

  // Im geteilten Stammbaum eines anderen wird nichts einsortiert.
  await waehleStammbaum(undefined);
  merke("seite", "Offen");
  schalteMitschrift(false);
  await waehleStammbaum("fremd");
  expect(tage().at(-1)).toEqual([heute, ["Offen"]]);
});

test("Nichts aus dem Stammbaum: Adressen und Beschriftungen nur aus festen Listen", () => {
  expect(seitenname("/person/I123")).toBe("Personenkarte");
  expect(seitenname("/person/I123/bearbeiten")).toBe("Person bearbeiten");
  expect(seitenname("/baum/alle")).toBe("Ganzer Stammbaum");
  expect(seitenname("/verwandt/I1/I2")).toBe("Wie verwandt?");
  expect(seitenname("/geheim/Muster")).toBe("Andere Seite");
  expect(bekannt("Anna Muster")).toBeUndefined();
  expect(bekannt("Vater hinzufügen für Anna Muster")).toBe("Vater hinzufügen");
  expect(bekannt("Ergänzungen (2 neu)")).toBe("Ergänzungen");
  expect(bekannt("Alle 40 anzeigen")).toBe("Alle anzeigen");
});

test("Jede Beschriftung der Liste steht wirklich im Code", () => {
  const quellen = (ordner: string): string =>
    readdirSync(ordner, { withFileTypes: true }).map((d) => (d.isDirectory() ? quellen(join(ordner, d.name)) : /\.tsx$|^(schaubilder|anfang|abfragen)\.ts$/.test(d.name) ? readFileSync(join(ordner, d.name), "utf8") : "")).join("\n");
  const alles = quellen("src").replace(/\s+/g, " ");
  // „Vater hinzufügen“ und Ähnliches setzt der Code zusammen, ebenso „Alle 40 anzeigen“.
  expect([...KNOEPFE].filter((k) => !alles.includes(k) && !k.endsWith(" hinzufügen") && k !== "Alle anzeigen")).toEqual([]);
});

test("Mitschrift nur im eigenen Stammbaum und bis zum Ausschalten", () => {
  const anzahl = () => Object.values(JSON.parse(localStorage.getItem("nutzung-tage") ?? "{}") as Record<string, { ereignisse: unknown[] }>).flatMap((t) => t.ereignisse).length;
  merke("seite", "Startseite");
  expect(liesEinstellung()).toBeUndefined();
  schalteMitschrift(true);
  merke("seite", "Startseite");
  expect([liesEinstellung()?.an, liesEinstellung()?.gesehen, anzahl()]).toEqual([true, undefined, 1]);
  const kennung = liesEinstellung()!.geraet;
  expect(kennung).toMatch(/^[\w-]{22}$/);
  stelleEin(false);
  merke("seite", "Daten");
  expect(anzahl()).toBe(0);
  expect(liesEinstellung()).toEqual({ an: false, gesehen: true, geraet: kennung, loeschen: true });
  // Auch beim nächsten Öffnen bleibt es aus.
  schalteMitschrift(true);
  expect(liesEinstellung()?.an).toBe(false);
});

const ab = Date.parse("2026-12-24T18:00:00Z");
const e = (sekunde: number, a: Ereignis["a"], w: string, r?: 1): Ereignis => ({ z: ab + sekunde * 1000, a, w, ...(r && { r }) });
const TAG: Tag = {
  geraet: GERAET,
  datum: "2026-12-24",
  inhalt: {
    v: 1,
    geraet,
    ereignisse: [
      e(0, "seite", "Startseite"), e(60, "knopf", "Person hinzufügen"), e(61, "anfang", "Person hinzufügen"), e(91, "fertig", "Person hinzufügen"),
      e(100, "seite", "Personenkarte"), e(103, "seite", "Startseite", 1), e(105, "leer", "Bild"),
      e(110, "anfang", "Person hinzufügen"), e(120, "abbruch", "Person hinzufügen"), e(121, "weg", "App"), e(181, "da", "App"),
      e(190, "fehler", "Suche ohne Treffer"),
      // Lange Pause zählt nicht als Zeit in der App.
      e(4000, "seite", "Stammbaum"),
    ],
  },
};

test("Auswertung: Abläufe, vergebliches Tippen, gleich zurück, tätige Zeit", () => {
  const a = werteAus([TAG]);
  expect([a.tage, a.minuten]).toEqual([1, 2]);
  expect(a.ablaeufe).toEqual([{ name: "Person hinzufügen", fertig: 1, abgebrochen: 1, sekunden: 30 }]);
  expect(a.gleichZurueck).toEqual([{ name: "Personenkarte", anzahl: 1 }]);
  expect(a.leer).toEqual([{ name: "Bild (Startseite)", anzahl: 1 }]);
  expect(a.fehler).toEqual([{ name: "Suche ohne Treffer (Startseite)", anzahl: 1 }]);
  expect(a.wege.map((w) => w.name)).toEqual(["Startseite → Personenkarte", "Startseite → Stammbaum"]);
  const vorschlag: Vorschlag = { v: 1, text: "Größere Fotos", zeit: "2026-12-24T18:00:00Z", seite: "Personenkarte", geraet };
  const text = alsText([{ ...TAG, stammbaum: "x" }], [{ inhalt: vorschlag }], (b) => (b ? "Mama" : "Früher"));
  for (const teil of ["2026-12-24, Früher, Seite „Personenkarte“, Computer: Größere Fotos", "2026-12-24, Mama, Computer", "1× fertig, 1× abgebrochen", "tippt vergeblich auf: Bild", "(über „Zurück“)"]) expect(text).toContain(teil);
});

test("Gerätestand: letzte Version je Gerät, verglichen mit der neuesten", () => {
  const tag = (id: string, datum: string, z: number, version: string): Tag => ({ geraet: id, datum, inhalt: { v: 1, geraet: { ...geraet, version }, ereignisse: [{ z, a: "seite", w: "Startseite" }] } });
  const tage = [tag("a", "2026-12-25", 300, "0.50.0"), tag("b", "2026-12-24", 200, "0.9.0"), tag("a", "2026-12-23", 100, "0.49.0")];
  const kurz = (hier: string) => geraetestand(tage, hier).map((g) => [g.geraet, g.angaben.version, g.zuletzt, g.aktuell]);
  expect(kurz("0.50.0")).toEqual([["a", "0.50.0", 300, true], ["b", "0.9.0", 200, false]]);
  // Hinkt das eigene Gerät hinterher, gilt trotzdem die neueste bekannte Version.
  expect(kurz("0.9.0")[1]![3]).toBe(false);
  expect(kurz("0.51.0")[0]![3]).toBe(false);
});
