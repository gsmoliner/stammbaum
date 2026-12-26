import { expect, test } from "vitest";
import { HOECHSTENS_AUFTRAEGE, LESUNGEN_AM_TAG, onRequest } from "../../functions/api/lesen/[[weg]]";
import { onRequest as briefkasten } from "../../functions/api/briefkasten/[[weg]]";
import { onRequest as nutzung } from "../../functions/api/nutzung/[[weg]]";
import { CODE, FalscherSpeicher, LESE_CODE } from "../kasten";
import { ereignis, elternVon } from "@/model/abfragen";
import { zeigeDatum } from "@/model/datum";
import { umbrich } from "@/lib/lesebild";
import { hindernisFuerGaeste, lesungsbildId } from "@/model/dokumente";
import { fuegeFotosHinzu } from "@/model/fotos";
import { feldZu, liesLesung, type Auftrag, type Leseauftrag, type Lesung } from "@/model/lesung";
import { beauftrage, bestaetige, punkteVon } from "@/model/lesungspunkte";
import type { Person, Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const ID = (n = 0) => `abcdefghijklmnopqrst${String(n).padStart(2, "0")}`;
const auftrag: Auftrag = { v: 1, personId: "p_x", bekannt: ["Person: Geheimer Name"], zeit: "2026-12-26T10:00:00.000Z" };
const LESUNG: Lesung = { v: 1, lesbar: true, titel: "Taufbuch", text: "Getauft wurde Johann." };

function dienst(env: object = {}) {
  const speicher = new FalscherSpeicher();
  const umgebung = { BRIEFKASTEN: speicher, BRIEFKASTEN_CODE: CODE, LESE_CODE, ...env };
  const rufe = (wer: "eigentuemer" | "vorleser" | "fremd", methode: string, weg: string, inhalt?: string) =>
    onRequest({
      request: new Request(`https://x.example/api/lesen${weg}`, {
        method: methode,
        headers: {
          ...(wer === "eigentuemer" && { "X-Code": CODE }),
          ...(wer === "vorleser" && { Authorization: `Bearer ${LESE_CODE}` }),
          ...(inhalt && { "Content-Length": String(new TextEncoder().encode(inhalt).length) }),
        },
        body: inhalt,
      }),
      env: umgebung,
    });
  return { speicher, umgebung, rufe, status: async (...a: Parameters<typeof rufe>) => (await rufe(...a)).status };
}

test("Dienst: abgeben, lesen, antworten, abholen, löschen; abgelegt verschlüsselt für 30 Tage", async () => {
  const { speicher, rufe, status } = dienst();
  expect(await status("vorleser", "GET", "/offen")).toBe(204);
  expect(await status("eigentuemer", "PUT", `/bild/${ID()}`, "bilddaten")).toBe(204);
  expect(await status("eigentuemer", "PUT", `/auftrag/${ID()}`, JSON.stringify(auftrag))).toBe(204);
  for (const { wert, ttl } of speicher.daten.values()) {
    expect(new TextDecoder().decode(wert)).not.toMatch(/bilddaten|Geheimer/);
    expect(ttl).toBe(30 * 24 * 60 * 60);
  }
  expect(await (await rufe("vorleser", "GET", "/offen")).json()).toEqual([{ id: ID(), auftrag }]);
  expect(await (await rufe("vorleser", "GET", `/bild/${ID()}`)).text()).toBe("bilddaten");

  const falsch = await rufe("vorleser", "PUT", `/antwort/${ID()}`, JSON.stringify({ ...LESUNG, angaben: { geburt: { datum: "am Montag" } } }));
  expect([falsch.status, ((await falsch.json()) as { fehler: string }).fehler]).toEqual([400, expect.stringContaining("geburt.datum")]);
  expect(await status("vorleser", "PUT", `/antwort/${ID()}`, "kein json")).toBe(400);
  expect(await status("vorleser", "PUT", `/antwort/${ID(9)}`, JSON.stringify(LESUNG))).toBe(404);
  expect(await status("vorleser", "PUT", `/antwort/${ID()}`, JSON.stringify(LESUNG))).toBe(204);
  expect(await status("vorleser", "PUT", `/antwort/${ID()}`, JSON.stringify(LESUNG))).toBe(409);
  expect(await status("vorleser", "GET", "/offen")).toBe(204);
  expect(await (await rufe("eigentuemer", "GET", "")).json()).toEqual([{ id: ID(), auftrag, lesung: LESUNG }]);
  expect(await status("eigentuemer", "DELETE", `/auftrag/${ID()}`)).toBe(204);
  expect([...speicher.daten.keys()].filter((k) => !k.startsWith("lesen-zahl"))).toEqual([]);
});

test("Dienst: Der Vorleser kommt nur an Leseaufträge, Fremde an nichts", async () => {
  const { umgebung, status } = dienst();
  const wege = [["GET", ""], ["GET", "/offen"], ["GET", `/bild/${ID()}`], ["PUT", `/auftrag/${ID()}`], ["DELETE", `/auftrag/${ID()}`]] as const;
  for (const [methode, weg] of wege) expect(await status("fremd", methode, weg, methode === "PUT" ? "x" : undefined)).toBe(401);
  expect(await status("vorleser", "GET", "")).toBe(403);
  expect(await status("vorleser", "PUT", `/auftrag/${ID()}`, "x")).toBe(403);
  expect(await status("vorleser", "PUT", `/bild/${ID()}`, "x")).toBe(403);
  expect(await status("vorleser", "DELETE", `/auftrag/${ID()}`)).toBe(403);
  expect(await status("eigentuemer", "PUT", `/antwort/${ID()}`, JSON.stringify(LESUNG))).toBe(403);
  const mitLesecode = (weg: string) => new Request(`https://x.example${weg}`, { headers: { "X-Code": LESE_CODE, Authorization: `Bearer ${LESE_CODE}` } });
  expect((await nutzung({ request: mitLesecode("/api/nutzung"), env: umgebung })).status).toBe(401);
  expect((await briefkasten({ request: mitLesecode("/api/briefkasten"), env: umgebung })).status).toBe(401);
  expect((await briefkasten({ request: mitLesecode(`/api/briefkasten/antwort/${ID()}`), env: umgebung })).status).toBe(401);
});

test("Dienst: höchstens fünf am Tag, Rest später; volle Liste; fehlende Einrichtung", async () => {
  const { rufe, status } = dienst();
  for (let i = 0; i < HOECHSTENS_AUFTRAEGE; i++) {
    expect(await status("eigentuemer", "PUT", `/auftrag/${ID(i)}`, JSON.stringify({ ...auftrag, zeit: `2026-12-26T10:00:${String(59 - i)}.000Z` }))).toBe(204);
  }
  expect(await status("eigentuemer", "PUT", `/auftrag/${ID(99)}`, JSON.stringify(auftrag))).toBe(429);
  const offene = (await (await rufe("vorleser", "GET", "/offen")).json()) as Leseauftrag[];
  expect(offene.map((a) => a.id)).toEqual([19, 18, 17, 16, 15].map(ID));
  expect(offene).toHaveLength(LESUNGEN_AM_TAG);
  for (const { id } of offene) expect(await status("vorleser", "PUT", `/antwort/${id}`, JSON.stringify(LESUNG))).toBe(204);
  expect(await status("vorleser", "GET", "/offen")).toBe(204);
  expect(await status("vorleser", "PUT", `/antwort/${ID(0)}`, JSON.stringify(LESUNG))).toBe(429);

  const fehlt = async (env: object) => (await dienst(env).rufe("eigentuemer", "GET", "")).headers.get("X-Lesen-Fehlt");
  expect(await fehlt({ LESE_CODE: undefined })).toBe("lese-code");
  expect(await fehlt({ LESE_CODE: "kurz" })).toBe("lese-code-zu-kurz");
  expect(await fehlt({ LESE_CODE: CODE })).toBe("lese-code-gleich");
});

test("Antwort: nur Bekanntes, unlesbar nur mit Grund", () => {
  expect(liesLesung({ ...LESUNG, fremd: 1, angaben: { geburt: { datum: "14.3.1868", extra: "x" }, beruf: " " } })).toEqual({ ...LESUNG, angaben: { geburt: { datum: "14.3.1868" } } });
  expect(() => liesLesung({ v: 1, lesbar: false })).toThrow("hinweis");
  expect(() => liesLesung({ v: 1, lesbar: true })).toThrow("text");
  expect(liesLesung({ v: 1, lesbar: false, hinweis: "Zu unscharf" })).toEqual({ v: 1, lesbar: false, hinweis: "Zu unscharf" });
});

const mitLesung = (person: Person, lesung: Partial<Lesung>, link?: string): Leseauftrag => ({ id: ID(), auftrag: { ...auftrag, personId: person.id, ...(link && { link }) }, lesung: { ...LESUNG, ...lesung } });
const person = (id: string, b: Stammbaum = baum) => b.personen[id]!;

test("Punkte: jede Angabe einzeln, Bisheriges genannt, Quelle und Link kommen mit", () => {
  const johann = person("p_johann");
  const link = "https://data.matricula-online.eu/de/beispiel/taufbuch-41";
  const a = mitLesung(johann, { angaben: { geburt: { datum: "15.3.1868" }, taufe: { datum: "16.3.1868", paten: "Anna Entwurf" } }, unsicher: ["geburt.datum"] }, link);
  const { punkte } = punkteVon(baum, johann, a);
  expect(punkte.map((p) => p.id)).toEqual(["geburt.datum", "taufe.datum", "taufe.paten"]);
  expect(punkte[0]).toMatchObject({ bisher: zeigeDatum(ereignis(johann, "geburt")!.datum!), unsicher: true });

  const neu = bestaetige(baum, johann.id, a, "taufe.paten", urheber);
  const danach = person("p_johann", neu);
  expect(ereignis(danach, "taufe")?.paten).toBe("Anna Entwurf");
  expect(ereignis(danach, "taufe")?.datum).toEqual(ereignis(johann, "taufe")?.datum);
  expect(ereignis(danach, "geburt")).toEqual(ereignis(johann, "geburt"));
  expect(danach.kirchenbuch).toMatchObject([{ link }]);
  expect(punkteVon(neu, danach, a).punkte.map((p) => p.id)).toEqual(["geburt.datum", "taufe.datum"]);
  expect(bestaetige(neu, johann.id, a, "taufe.paten", urheber)).toBe(neu);
  expect(bestaetige(neu, johann.id, a, "erfunden", urheber)).toBe(neu);
});

test("Eltern: neu nur, wenn der Platz frei und niemand ähnlich ist; danach verknüpft", () => {
  const johann = person("p_johann");
  expect(elternVon(baum, johann)).toEqual([]);
  const a = mitLesung(johann, { vater: { vorname: "Lorenz", nachname: "Muster", beruf: "Keuschler" }, mutter: { vorname: "Agnes", nachname: "Vorlage" } });
  expect(punkteVon(baum, johann, a).punkte.map((p) => [p.id, p.neu])).toEqual([["vater", "Lorenz Muster, Keuschler"], ["mutter", "Agnes Vorlage"]]);
  const mitVater = bestaetige(baum, johann.id, a, "vater", urheber);
  expect(punkteVon(mitVater, person("p_johann", mitVater), a).punkte.map((p) => p.id)).toEqual(["mutter"]);
  const beide = bestaetige(mitVater, johann.id, a, "mutter", urheber);
  expect(elternVon(beide, person("p_johann", beide)).map((p) => [p.vorname, p.geschlecht, p.beruf])).toEqual([["Lorenz", "m", "Keuschler"], ["Agnes", "w", undefined]]);
  expect(verknuepfungsfehler(beide)).toEqual([]);

  const anders = mitLesung(johann, { vater: { vorname: "Urban", nachname: "Beispiel" } });
  const mitAnderem = punkteVon(beide, person("p_johann", beide), anders);
  expect(mitAnderem.punkte).toEqual([]);
  expect(mitAnderem.hinweise[0]).toContain("Im Stammbaum steht Lorenz Muster");
});

test("Hochzeit nur bei passender Ehe; Auftrag nennt keine Lebenden", () => {
  const johann = person("p_johann");
  const ehe = mitLesung(johann, { heirat: { datum: "5.5.1890", mit: "Theresia Probst" } });
  expect(punkteVon(baum, johann, ehe).punkte.map((p) => p.id)).toEqual(["heirat.datum"]);
  const fremde = punkteVon(baum, johann, mitLesung(johann, { heirat: { datum: "5.5.1890", mit: "Walburga Fremd" } }));
  expect(fremde.punkte).toEqual([]);
  expect(fremde.hinweise[0]).toContain("Walburga Fremd");

  const bekannt = beauftrage(baum, johann, undefined).bekannt.join("\n");
  expect(bekannt).toContain("Johann Muster");
  expect(bekannt).toContain("Verheiratet mit: Theresia");
  const theresia = Object.values(baum.personen).find((p) => p.vorname === "Theresia")!;
  const lebt = { ...baum, personen: { ...baum.personen, [theresia.id]: { ...theresia, ereignisse: [] } } };
  expect(beauftrage(lebt, johann, undefined).bekannt.join("\n")).not.toContain("Theresia");
});

test("Felder: nur gültige Stellen im Foto, Angaben finden ihr Feld", () => {
  const feld = { titel: "Kind", text: "Johannes", flaechen: [[0, 10, 500, 200]], zu: ["taufe", "geburt.datum"], fremd: 1 };
  const { felder } = liesLesung({ ...LESUNG, felder: [feld, { ...feld, art: "vater", titel: "Vater", zu: ["vater", "taufe.paten"] }] });
  expect(felder![0]).toEqual({ art: "anderes", titel: "Kind", text: "Johannes", flaechen: [[0, 10, 500, 200]], zu: ["taufe", "geburt.datum"] });
  expect(["taufe.datum", "taufe.paten", "geburt.datum", "geburt.ort", "vater"].map((a) => feldZu(felder!, a))).toEqual([0, 1, 0, undefined, 1]);
  for (const flaechen of [undefined, [], [[0, 0, 1200, 5]], [[500, 0, 100, 5]], [[1, 2, 3]], [["0", 0, 5, 5]], "x"]) {
    expect(() => liesLesung({ ...LESUNG, felder: [{ ...feld, flaechen }] })).toThrow("felder[0].flaechen");
  }
  expect(() => liesLesung({ ...LESUNG, felder: [{ ...feld, text: " " }] })).toThrow("titel und text");
  expect(() => liesLesung({ ...LESUNG, felder: [{ ...feld, art: "onkel" }] })).toThrow("felder[0].art");
});

test("Bild: Zeilen umbrechen, ohne etwas zu verlieren", () => {
  const miss = (t: string) => t.length;
  expect(umbrich("eins zwei drei\n\nvier", 9, miss)).toEqual(["eins zwei", "drei", "", "vier"]);
  expect(umbrich("a abcdefghij b", 4, miss)).toEqual(["a", "abcd", "efgh", "ij b"]);
});

test("Aufbereitetes Bild sehen Gäste auch mit Freigabe nicht", () => {
  const dokument = { art: "urkunde", format: "bild", groesse: 1, frei: true } as const;
  const lege = (id: string) => fuegeFotosHinzu(baum, [{ id, dateiname: "x.jpg", personId: "p_johann", dokument }], urheber).medien[id]!;
  expect(hindernisFuerGaeste(baum, lege("m_anderes"))).toBeUndefined();
  expect(hindernisFuerGaeste(baum, lege(lesungsbildId(ID())))).toContain("Kirchenbüchern");
});
