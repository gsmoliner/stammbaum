import { expect, test } from "vitest";
import { entpacke, packe } from "@/lib/paket";
import { passwortVorschlag } from "@/lib/passwort";
import { FalschesPasswort, FremdeDatei, oeffneTresor, verschliesse } from "@/lib/tresor";
import { lebtVielleicht } from "@/model/abfragen";
import { auszug } from "@/model/auszug";
import { leseDatum } from "@/model/datum";
import { anriss, diashow } from "@/model/diashow";
import type { Ereignis, Medium, Person, Stammbaum } from "@/model/typen";
import { bitteLesen } from "@/model/lesevorsicht";
import { imZweig, schneideZu } from "@/model/zweig";
import { geaenderteGeschichten, mitFreigegebenen, RUHE, ruheNoch } from "@/drive/familienlink";
import { baum } from "./muster";

const GEHEIM = "GEHEIM";
const JAHR = 2026;

/** Jedes Textfeld, das es gibt, mit einem erkennbaren Wert füllen. */
function volleEreignisse(id: string, geburt: string, tod?: string): Ereignis[] {
  const alles = { zeit: `${id}-zeit`, ort: `${id}-ort`, adresse: `${id}-adresse`, telefon: `${GEHEIM}-telefon`, ursache: `${GEHEIM}-ursache`, notiz: `${GEHEIM}-notiz`, paten: `${id}-paten` };
  return [
    { id: `${id}1`, art: "geburt", datum: leseDatum(geburt), ...alles },
    { id: `${id}2`, art: "wohnort", ...alles },
    { id: `${id}3`, art: "sonstiges", ...alles },
    ...(tod ? [{ id: `${id}4`, art: "tod" as const, datum: leseDatum(tod), ...alles }] : []),
  ];
}
const spur = { rev: 7, geaendert: `${GEHEIM}-zeit`, geaendertVon: `${GEHEIM}@example.org`, gedcomId: `${GEHEIM}-kennung` };
const person = (id: string, mehr: Partial<Person>): Person => ({
  ...spur, id, vorname: id, nachname: "Muster", geschlecht: "u", titel: `${id}-titel`, beruf: `${id}-beruf`, ausbildung: `${id}-ausbildung`,
  religion: `${id}-religion`, notiz: `${id}-geschichte`, medienIds: [], familienIds: ["f"], ereignisse: [], ...mehr,
});
const medium = (id: string): Medium => ({ ...spur, id, dateiname: `${GEHEIM}-${id}.jpg`, altPfad: `${GEHEIM}-pfad`, titel: `${id}-titel` });
const familie: Stammbaum = {
  ...baum,
  personen: {
    alt: person("alt", { ereignisse: volleEreignisse("alt", "1900", "1980"), medienIds: ["m1", "m2"] }),
    lebend: person("lebend", { ereignisse: volleEreignisse("lebend", "1.2.1960"), medienIds: ["m2", "m3"], hauptfotoId: "m3" }),
    ohne: person("ohne", {}),
  },
  familien: {
    f: { ...spur, id: "f", partner1Id: "alt", partner2Id: "lebend", kinderIds: ["ohne"], notiz: `${GEHEIM}-familie`, ereignisse: [{ id: "h", art: "heirat", datum: leseDatum("1950"), ort: `${GEHEIM}-heirat` }] },
  },
  medien: { m1: medium("m1"), m2: medium("m2"), m3: medium("m3") },
  orte: { "alt-ort": { name: "x", lat: 1, lon: 1, quelle: "hand" }, "lebend-ort": { name: GEHEIM, lat: 2, lon: 2, quelle: "hand" } },
  papierkorb: [{ geloescht: "", von: "", art: "person", daten: GEHEIM }],
  verlauf: [{ zeit: "", von: GEHEIM, text: GEHEIM, details: [GEHEIM], personen: ["alt"], zurueck: { personen: { alt: { notiz: GEHEIM } } } }],
  ignorierteHinweise: [GEHEIM],
};

test("Lebend im Zweifel: ohne Sterbedatum, außer das Geburtsjahr schließt es aus", () => {
  const mit = (geburt?: string, tod?: string) =>
    lebtVielleicht(person("x", { ereignisse: [...(geburt ? [{ id: "g", art: "geburt" as const, datum: leseDatum(geburt) }] : []), ...(tod !== undefined ? [{ id: "t", art: "tod" as const }] : [])] }), JAHR);
  expect([mit(), mit("1960"), mit("1916"), mit("um 1912"), mit("nach 1850"), mit("unbekannt"), mit("zwischen 1900 und 1920")]).toEqual(Array(7).fill(true));
  expect([mit("1915"), mit("um 1900"), mit("vor 1800"), mit("1960", "")]).toEqual(Array(4).fill(false));
});

test("Auszug: von Lebenden nur Name, ein Foto und Verwandtschaft", () => {
  const { personen, familien, medien, orte } = auszug(familie, new Set(["lebend", "ohne"]), JAHR);
  expect(personen.lebend).toEqual({
    id: "lebend", rev: 1, geaendert: "", geaendertVon: "", vorname: "lebend", nachname: "Muster", geschlecht: "u", familienIds: ["f"],
    lebt: true, ereignisse: [], medienIds: ["m3"], hauptfotoId: "m3",
  });
  expect(personen.ohne!.notiz).toBeUndefined();
  // Auch die Heirat ist eine Angabe über den lebenden Teil des Paares.
  expect(familien.f!.ereignisse).toEqual([]);
  expect(medien.m2!.titel).toBeUndefined();
  expect(Object.keys(orte)).toEqual(["alt-ort"]);
});

test("Auszug: von Verstorbenen alles bis auf Krankheiten, Geschichten nur einzeln freigegeben", () => {
  const ohne = auszug(familie, new Set(), JAHR);
  expect(ohne.personen.alt).toMatchObject({ beruf: "alt-beruf", titel: "alt-titel", medienIds: ["m1", "m2"] });
  expect(ohne.personen.alt!.notiz).toBeUndefined();
  expect(ohne.personen.alt!.ereignisse.map((e) => [e.art, e.ort])).toEqual([["geburt", "alt-ort"], ["wohnort", "alt-ort"], ["tod", "alt-ort"]]);
  expect(auszug(familie, new Set(["alt"]), JAHR).personen.alt!.notiz).toBe("alt-geschichte");
  expect(ohne.medien.m1!.titel).toBe("m1-titel");
});

test("Auszug: nichts Privates bleibt irgendwo stehen", () => {
  const text = JSON.stringify(auszug(familie, new Set(["alt", "lebend", "ohne"]), JAHR));
  expect(text).not.toContain(GEHEIM);
  for (const feld of ["ort", "zeit", "adresse", "paten", "titel", "beruf", "ausbildung", "religion", "geschichte"]) expect(text).not.toContain(`lebend-${feld}`);
  expect(text).not.toContain("1960");
});

test("Auszug: Dokumente nur mit Einzelfreigabe und nie, wenn jemand Lebender dazugehört", () => {
  const dokument = (frei: boolean, groesse = 1): Medium["dokument"] => ({ art: "urkunde", format: "pdf", groesse, ...(frei && { frei: true as const }) });
  const mit: Stammbaum = {
    ...familie,
    personen: {
      ...familie.personen,
      alt: { ...familie.personen.alt!, dokumentIds: ["frei", "zu", "beide", "gross"] },
      lebend: { ...familie.personen.lebend!, dokumentIds: ["beide"] },
    },
    medien: {
      ...familie.medien,
      frei: { ...medium("frei"), dokument: dokument(true) },
      zu: { ...medium("zu"), titel: GEHEIM, dokument: dokument(false) },
      beide: { ...medium("beide"), titel: GEHEIM, dokument: dokument(true) },
      gross: { ...medium("gross"), titel: GEHEIM, dokument: dokument(true, 20_000_000) },
    },
  };
  const gezeigt = auszug(mit, new Set(), JAHR);
  expect(gezeigt.personen.alt!.dokumentIds).toEqual(["frei"]);
  expect(gezeigt.personen.lebend!.dokumentIds).toBeUndefined();
  expect(gezeigt.medien.frei).toMatchObject({ titel: "frei-titel", dateiname: "" });
  expect(JSON.stringify(gezeigt)).not.toContain(GEHEIM);
});

test("Auszug: mehr von Lebenden nur auf Wunsch, nie für Ausgenommene, nie Adressen oder Krankheiten", () => {
  const mitHeirat: Stammbaum = {
    ...familie,
    familien: { f: { ...familie.familien.f!, ereignisse: [{ id: "h", art: "heirat", datum: leseDatum("1950"), ort: "Kirche", adresse: `${GEHEIM}-weg`, notiz: GEHEIM }, { id: "g", art: "sonstiges", notiz: GEHEIM }] } },
    orte: {},
  };
  const geschichten = new Set(["lebend", "ohne"]);
  const daten = auszug(mitHeirat, geschichten, JAHR, { lebende: "daten" });
  expect(daten.personen.lebend).toEqual({
    id: "lebend", rev: 1, geaendert: "", geaendertVon: "", vorname: "lebend", nachname: "Muster", geschlecht: "u", familienIds: ["f"], beruf: "lebend-beruf",
    ereignisse: [{ id: "lebend1", art: "geburt", datum: leseDatum("1.2.1960"), ort: "lebend-ort" }], medienIds: ["m3"], hauptfotoId: "m3",
  });
  expect(daten.familien.f!.ereignisse).toEqual([{ id: "h", art: "heirat", datum: leseDatum("1950"), ort: "Kirche" }]);
  expect(JSON.stringify(daten)).not.toContain(GEHEIM);

  // Geschiedene stünden sonst weiter als verheiratet da; ohne Hochzeit verrät der Link auch die Scheidung nicht.
  const paar = mitHeirat.familien.f!;
  const geschieden = { ...mitHeirat, familien: { f: { ...paar, ereignisse: [...paar.ereignisse, { id: "s", art: "scheidung" as const, datum: leseDatum("1970"), ort: GEHEIM }] } } };
  expect(auszug(geschieden, geschichten, JAHR, { lebende: "daten" }).familien.f!.ereignisse).toEqual([]);

  const alles = auszug(mitHeirat, geschichten, JAHR, { lebende: "alles", ausgenommen: ["lebend"] });
  expect(alles.personen.ohne!.notiz).toBe("ohne-geschichte");
  expect(alles.personen.lebend).toEqual(auszug(mitHeirat, new Set(), JAHR).personen.lebend);
  expect(alles.familien.f!.ereignisse).toEqual([]);
  expect(JSON.stringify(alles)).not.toContain(GEHEIM);
});

test("Bitte erst lesen: nahe Verwandte beim Vornamen, andere beim vollen Namen, dazu verdächtige Muster", () => {
  const oma = (notiz: string) => {
    const p = { ...baum.personen.p_maria!, notiz };
    const stand = { ...baum, personen: { ...baum.personen, p_maria: p } };
    return bitteLesen(stand, [p], (x) => ["p_peter", "p_brigitte"].includes(x.id)).get("p_maria");
  };
  expect(baum.personen.p_peter!.nachname).toBe("Muster");
  // Peter ist ein Enkel.
  expect(oma("Mit Peters Geburt begann ein neues Leben.")).toBe("nennt vielleicht Peter Muster");
  expect(oma("Der Petersdom gefiel ihr.")).toBeUndefined();
  expect(oma("Sie nähte gern und sang im Chor.")).toBeUndefined();
  expect(oma("Erreichbar unter maria@example.org")).toMatch(/E-Mail/);
  expect(oma("Telefon 0664 123 45 67")).toMatch(/Telefon/);
  expect(oma("Von 1914 bis 1918 war er im Krieg.")).toBeUndefined();
  expect(oma("Sie wohnte in der Lindengasse 4.")).toMatch(/Adresse/);
  expect(oma("Später wurde sie schwer krank.")).toMatch(/Krankheit/);
  const johann = { ...baum.personen.p_ignaz!, notiz: "Ein Peter kam oft zu Besuch." };
  const fern = (notiz: string) => bitteLesen(baum, [{ ...johann, notiz }], (x) => x.id === "p_peter").size;
  expect([fern(johann.notiz), fern("Er kannte Muster Peter gut."), fern("Peter Musters Hof")]).toEqual([0, 1, 1]);
});

test("Zweig: Person, Partner und Nachkommen, auf Wunsch gerade Vorfahren, sonst keine Spur", () => {
  const p = (id: string, familienIds: string[], elternFamilieId?: string) => person(id, { familienIds, elternFamilieId, ereignisse: volleEreignisse(id, "1800", "1870") });
  const f = (id: string, partner1Id: string, partner2Id: string, kinderIds: string[]) => ({ ...spur, id, partner1Id, partner2Id, kinderIds, ereignisse: [] });
  const alle = [
    p("opa", ["f0"]), p("oma", ["f0", "f9"]), p("halb", [], "f9"), p("onkel", [], "f0"),
    p("ich", ["f1", "f2"], "f0"), p("frau1", ["f1", "f8"], "f7"), p("frau2", ["f2"]), p("schwager", [], "f7"),
    p("kind", ["f3"], "f1"), p("braut", ["f3"]), p("enkel", [], "f3"), p("stiefkind", [], "f8"),
  ];
  const familien = [
    f("f0", "opa", "oma", ["onkel", "ich"]), f("f9", "", "oma", ["halb"]), f("f7", "", "", ["frau1", "schwager"]), f("f8", "", "frau1", ["stiefkind"]),
    f("f1", "ich", "frau1", ["kind"]), f("f2", "ich", "frau2", []), f("f3", "kind", "braut", ["enkel"]),
  ].map((x) => ({ ...x, partner1Id: x.partner1Id || undefined, partner2Id: x.partner2Id || undefined }));
  const ganz: Stammbaum = {
    ...familie,
    personen: Object.fromEntries(alle.map((x) => [x.id, x])),
    familien: Object.fromEntries(familien.map((x) => [x.id, x])),
    medien: {},
    orte: { "ich-ort": { name: "x", quelle: "hand" }, "onkel-ort": { name: "y", quelle: "hand" } },
  };
  const unten = ["braut", "enkel", "frau1", "frau2", "ich", "kind"];
  expect([...imZweig(ganz, { personId: "ich" }).personen].sort()).toEqual(unten);
  expect([...imZweig(ganz, { personId: "ich", vorfahren: true }).personen].sort()).toEqual([...unten, "oma", "opa"].sort());
  expect(imZweig(ganz, { personId: "weg", vorfahren: true }).personen.size).toBe(0);

  const nur = schneideZu(ganz, { personId: "ich" });
  expect(nur.personen.ich!.elternFamilieId).toBeUndefined();
  expect(nur.personen.frau1).toMatchObject({ familienIds: ["f1"] });
  expect(nur.meta).toMatchObject({ stammpersonId: "ich", titel: "Zweig ich Muster" });
  const mit = schneideZu(ganz, { personId: "ich", vorfahren: true });
  expect(mit.familien.f0!.kinderIds).toEqual(["ich"]);
  expect(mit.personen.oma!.familienIds).toEqual(["f0"]);
  expect(Object.keys(mit.orte)).toEqual(["ich-ort"]);
  expect(JSON.stringify([mit.personen, mit.familien, mit.orte])).not.toMatch(/onkel|halb|schwager|stiefkind|f7|f8|f9/);
});

test("Tresor: nur mit Passwort, Schreibweise egal, verändert heißt ungültig", async () => {
  const inhalt = new TextEncoder().encode("Familie Muster");
  const zu = await verschliesse(inhalt, "Haus-Baum-Wiese-12");
  expect(new TextDecoder().decode(await oeffneTresor(zu, " haus baum wiese12 "))).toBe("Familie Muster");
  expect(new TextDecoder().decode(zu)).not.toContain("Muster");
  await expect(oeffneTresor(zu, "Haus-Baum-Wiese-13")).rejects.toThrow(FalschesPasswort);
  const kaputt = zu.slice();
  kaputt[40]! ^= 1;
  await expect(oeffneTresor(kaputt, "Haus-Baum-Wiese-12")).rejects.toThrow(FalschesPasswort);
  await expect(oeffneTresor(inhalt, "x")).rejects.toThrow(FremdeDatei);
  // Gleicher Inhalt, gleiches Passwort: trotzdem jedes Mal anders.
  expect(await verschliesse(inhalt, "a")).not.toEqual(await verschliesse(inhalt, "a"));
}, 20_000);

test("Paket: Stammbaum und Fotos kommen unverändert heraus", async () => {
  const fotos = new Map([["m1", new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" })], ["m2", new Blob([new Uint8Array([4])], { type: "image/png" })]]);
  const { baum: b, zeit, fotos: f } = entpacke(await packe({ baum: familie, zeit: "z", fotos }));
  expect([b.personen, zeit]).toEqual([familie.personen, "z"]);
  expect([...f].map(([id, x]) => [id, x.type, x.size])).toEqual([["m1", "image/jpeg", 3], ["m2", "image/png", 1]]);
  expect(new Set(Array.from({ length: 50 }, passwortVorschlag)).size).toBe(50);
});

test("Diashow: nahe Verwandte zuerst, nur mit Foto oder Geschichte; Anriss endet am Satz", () => {
  const start = baum.personen.p_friedrich!;
  const reihe = diashow(baum, start, () => false);
  expect(reihe[0]).toBe(start);
  expect(diashow({ ...baum, personen: Object.fromEntries(Object.entries(baum.personen).map(([id, p]) => [id, { ...p, notiz: undefined }])) }, start, () => false).length).toBeGreaterThan(5);
  expect(reihe.slice(1).every((p) => p.notiz)).toBe(true);
  expect(diashow(baum, start, () => true).length).toBeGreaterThan(reihe.length);
  expect(anriss("Sie kam am 4. Mai zur Welt. Danach zog sie weit fort in ein anderes Land.", 45)).toBe("Sie kam am 4. Mai zur Welt.");
  expect(anriss("kurz\n\nund gut")).toBe("kurz und gut");
  expect(anriss("wort ".repeat(50), 20)).toBe("wort wort wort wort …");
});

test("Link wartet fünf Minuten ab der letzten Änderung, auch wenn eine andere Uhr vorgeht", () => {
  const jetzt = Date.parse("2026-06-20T12:00:00Z");
  const nach = (geaendert: string) => ruheNoch({ ...baum, meta: { ...baum.meta, geaendert } }, jetzt);
  expect(nach("2026-06-20T11:58:00Z")).toBe(3 * 60_000);
  expect(nach("2026-06-20T11:00:00Z")).toBe(0);
  expect(nach("2026-06-20T18:00:00Z")).toBe(RUHE);
  expect(nach("")).toBe(0);
});

test("Geänderte Geschichten bleiben in der freigegebenen Fassung, gelöschte verschwinden samt Freigabe", () => {
  const mit = (notiz?: string): Stammbaum => ({ ...familie, personen: { ...familie.personen, alt: { ...familie.personen.alt!, notiz } } });
  const erste = mitFreigegebenen(mit("erste"), ["alt"]);
  expect(erste.texte).toEqual({ alt: "erste" });
  const spaeter = mitFreigegebenen(mit("zweite"), ["alt"], erste.texte);
  expect(auszug(spaeter.baum, new Set(["alt"]), JAHR).personen.alt!.notiz).toBe("erste");
  expect(geaenderteGeschichten(mit("zweite"), { geschichten: ["alt"], texte: spaeter.texte })).toEqual(["alt"]);
  expect(geaenderteGeschichten(mit("erste"), { geschichten: ["alt"], texte: spaeter.texte })).toEqual([]);
  const geloescht = mitFreigegebenen(mit(undefined), ["alt"], erste.texte);
  expect(geloescht.texte).toEqual({});
  expect(auszug(geloescht.baum, new Set(["alt"]), JAHR).personen.alt!.notiz).toBeUndefined();
  expect(geaenderteGeschichten(mit(undefined), { geschichten: ["alt"], texte: erste.texte })).toEqual([]);
});
