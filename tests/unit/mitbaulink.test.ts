import { expect, test } from "vitest";
import { VERTRAUT, GROESSTER_BRIEF, onRequest } from "../../functions/api/briefkasten/[[weg]]";
import { entpackeAntwort, packeAntwort } from "@/lib/ergaenzungspaket";
import { entpacke, packe } from "@/lib/paket";
import { elternVon, ereignis } from "@/model/abfragen";
import { auszug } from "@/model/auszug";
import { leereAntwort, type Personenantwort } from "@/model/ergaenzung";
import { anschliessende, laufe, moegliche, umgebung, vorgewaehlt, zusammengefasst, type Lauf, type Sendung } from "@/model/mitbau";
import { heiratZumSchicken, hochzeitZumSchicken } from "@/model/heirat";
import { LEERE_PERSON, type NochJemand } from "@/model/nochjemand";
import { fehlendeEltern, neuePerson, verknuepfe } from "@/model/bearbeiten";
import { CODE, FalscherSpeicher } from "../kasten";
import { baum, urheber, verknuepfungsfehler } from "./muster";

let uhr = 0;
const sendung = (brief: string, personId: string, angaben: Partial<Personenantwort>, mehr: Partial<Sendung> = {}): Sendung =>
  ({ brief, zeit: new Date(Date.UTC(2026, 11, 27, 12, uhr++)).toISOString(), personId, angaben: { ...leereAntwort(), ...angaben }, ...mehr });
const jemand = (brief: string, personId: string, n: Partial<NochJemand>, mehr?: Partial<Sendung>) => sendung(brief, personId, { nochJemand: [{ ...LEERE_PERSON, ...n }] }, mehr);
const ohneMutter = Object.values(baum.personen).find((p) => fehlendeEltern(baum, p).includes("mutter"))!;
const alles = ({ punkte }: Lauf) => moegliche(punkte, new Set(punkte.filter(vorgewaehlt).map((p) => p.id)));

const zweig = () => [
  jemand("a", ohneMutter.id, { rolle: "mutter", vorname: "Berta", nachname: "Neuhaus", geburt: "um 1800" }),
  jemand("b", "p_a_noch0", { rolle: "vater", vorname: "Zacharias", nachname: "Neuhaus" }),
  jemand("c", "p_b_noch0", { rolle: "mutter", vorname: "Xenia", nachname: "Quendler" }),
  sendung("d", "p_b_noch0", { fotos: ["f1", "f2"] }),
];

test("Ganzer Zweig: Neues schließt an Neues an, Vorschau und Übernahme geben dieselben Kennungen", () => {
  const vorher = structuredClone(baum);
  const briefe = zweig();
  const vorschau = laufe(baum, briefe);
  expect(baum).toEqual(vorher);
  expect([...vorschau.neue]).toEqual([["p_a_noch0", "a"], ["p_b_noch0", "b"], ["p_c_noch0", "c"]]);
  expect(zusammengefasst(vorschau.punkte)).toBe("3 Personen, 2 Fotos");
  expect(verknuepfungsfehler(vorschau.baum)).toEqual([]);

  const nimm = alles(vorschau);
  expect(nimm.size).toBe(5);
  const { baum: danach } = laufe(baum, briefe, { nimm, wer: urheber });
  expect(verknuepfungsfehler(danach)).toEqual([]);
  expect(elternVon(danach, danach.personen.p_a_noch0!).map((p) => p.vorname)).toEqual(["Zacharias"]);
  expect(elternVon(danach, danach.personen.p_b_noch0!).map((p) => p.vorname)).toEqual(["Xenia"]);
  expect(danach.personen.p_b_noch0!.medienIds).toEqual(["m_d_foto0", "m_d_foto1"]);
  // Bricht das Merken ab, trägt ein zweiter Versuch nichts doppelt ein.
  const nochmal = laufe(danach, briefe);
  expect([nochmal.punkte, nochmal.neue.size, nochmal.verwaist]).toEqual([[], 0, []]);
  expect(nochmal.baum).toEqual(danach);
});

test("Ohne die Person, an der es hängt, geht nichts; was an Abgelehntem hängt, hat keinen Platz", () => {
  const briefe = zweig();
  const { punkte } = laufe(baum, briefe);
  const an = new Set(punkte.map((p) => p.id));
  an.delete("b noch0");
  expect([...moegliche(punkte, an)]).toEqual(["a noch0"]);
  const danach = laufe(baum, briefe, { nimm: new Set(["a noch0"]), wer: urheber }).baum;
  const rest = laufe(danach, briefe.map((s) => ({ ...s, ...(s.brief === "b" && { entschieden: { noch0: "nein" as const } }) })));
  expect([rest.punkte, rest.verwaist.map((s) => s.brief)]).toEqual([[], ["c", "d"]]);
  expect(anschliessende(briefe.map((s) => ({ ...s, bilder: [] })), "b").map((b) => b.brief)).toEqual(["c", "d"]);
});

test("Geht die Uhr nach, zählt trotzdem, was worauf aufbaut", () => {
  const [a, b] = zweig();
  expect(laufe(baum, [{ ...b!, zeit: "2020-01-01T00:00:00.000Z" }, a!]).neue.size).toBe(2);
});

test("Geändertes steht mit altem und neuem Wert da und ist nie vorgewählt", () => {
  const p = Object.values(baum.personen).find((x) => x.beruf)!;
  const lauf = laufe(baum, [sendung("a", p.id, { felder: { beruf: "Seiltänzer" } } as Partial<Personenantwort>)]);
  expect(lauf.punkte).toMatchObject([{ art: "geaendert", alt: p.beruf, text: "Seiltänzer" }]);
  expect(vorgewaehlt(lauf.punkte[0]!)).toBe(false);
  // Vorhandene zeigt die Vorschau unverändert.
  expect(lauf.baum).toBe(baum);
  expect(laufe(baum, [sendung("a", p.id, { felder: { beruf: "Seiltänzer" } } as Partial<Personenantwort>)], { nimm: new Set([lauf.punkte[0]!.id]), wer: urheber }).baum.personen[p.id]!.beruf).toBe("Seiltänzer");
});

test("Mögliche Doppelte: nicht vorgewählt, und Weiteres hängt an der vorhandenen Person", () => {
  const f = Object.values(baum.familien).find((x) => x.partner1Id && x.kinderIds.length)!;
  const kind = baum.personen[f.kinderIds[0]!]!;
  const rolle = kind.geschlecht === "w" ? "tochter" : "sohn";
  const briefe = [
    jemand("a", f.partner1Id!, { rolle, vorname: kind.vorname, nachname: kind.nachname, familieId: f.id }),
    jemand("b", "p_a_noch0", { rolle: "tochter", vorname: "Zenzi", nachname: "Quendler" }),
  ];
  const vorschau = laufe(baum, briefe);
  const [doppelt] = vorschau.punkte;
  expect(doppelt!.aehnliche.map((p) => p.id)).toContain(kind.id);
  expect([vorgewaehlt(doppelt!), doppelt!.ziel]).toEqual([false, `da:${kind.id}`]);
  const danach = laufe(baum, briefe, { nimm: new Set(["a noch0", "b noch0"]), wer: urheber });
  expect(danach.gleich).toEqual({ p_a_noch0: kind.id });
  expect(Object.keys(danach.baum.personen)).toHaveLength(Object.keys(baum.personen).length + 1);
  expect(elternVon(danach.baum, danach.baum.personen.p_b_noch0!).map((p) => p.id)).toContain(kind.id);
  // Später Geschicktes findet über die gemerkte Zuordnung dieselbe Person.
  expect(laufe(danach.baum, [sendung("c", "p_a_noch0", { fotos: ["f"] })], { gleich: danach.gleich }).punkte[0]!.personId).toBe(kind.id);
});

test("Zwei Mütter zugleich: Die zweite muss jemand ansehen, eine dritte geht nicht", () => {
  const briefe = [jemand("a", ohneMutter.id, { rolle: "mutter", vorname: "Berta" }), jemand("b", ohneMutter.id, { rolle: "mutter", vorname: "Yvonne" }), jemand("c", ohneMutter.id, { rolle: "mutter", vorname: "Xenia" })];
  const { punkte, neue, baum: mit } = laufe(baum, briefe);
  expect([punkte.map((p) => !!p.unmoeglich), punkte.map(vorgewaehlt), neue.size]).toEqual([[false, false, true], [true, false, false], 2]);
  expect(verknuepfungsfehler(mit)).toEqual([]);
});

test("Fremde Kennungen und Personen, die es nicht gibt, stören nicht", () => {
  const briefe = ["__proto__", "constructor", "gibt-es-nicht", ""].map((id, i) => jemand(`x${i}`, id, { vorname: "A" }));
  expect(laufe(baum, briefe)).toMatchObject({ punkte: [], verwaist: briefe });
});

test("Das kleine Bild zeigt die Neuen und wer zu ihnen gehört, sonst niemanden", () => {
  const { baum: mit, neue } = laufe(baum, zweig());
  const teil = umgebung(mit, new Set(neue.keys()));
  expect(Object.keys(teil.personen)).toEqual(expect.arrayContaining([...neue.keys(), ohneMutter.id]));
  expect(Object.keys(teil.personen).length).toBeLessThan(10);
  expect(verknuepfungsfehler(teil)).toEqual([]);
});

test("Geburtsdaten von Lebenden: nur Datum, nie Ort oder anderes, Ausgenommene gar nicht", () => {
  const lebend = Object.values(auszug(baum, new Set()).personen).filter((p) => p.lebt && ereignis(baum.personen[p.id]!, "geburt")?.datum?.von);
  expect(lebend.length).toBeGreaterThan(1);
  const [weg, ...uebrige] = lebend;
  const mit = auszug(baum, new Set(), undefined, { geburtstage: true, ausgenommen: [weg!.id] });
  expect(mit.personen[weg!.id]!.ereignisse).toEqual([]);
  for (const { id } of uebrige) {
    const { ereignisse, nurGeburt, notiz, beruf } = mit.personen[id]!;
    expect([nurGeburt, notiz, beruf]).toEqual([true, undefined, undefined]);
    expect(ereignisse.map((e) => Object.keys(e).sort())).toEqual([["art", "datum", "id"]]);
    expect(ereignisse[0]!.datum).toEqual(ereignis(baum.personen[id]!, "geburt")!.datum);
  }
});

test("Mitbau-Schlitz: höhere Grenzen nur, wenn ihn der Eigentümer so angelegt hat", async () => {
  const speicher = new FalscherSpeicher();
  const rufe = async (weg: string, inhalt?: string, code = "") =>
    (await onRequest({ request: new Request(`https://x.example/api/briefkasten${weg}`, { method: "PUT", headers: { "X-Code": code, ...(inhalt && { "Content-Length": String(inhalt.length) }) }, body: inhalt }), env: { BRIEFKASTEN: speicher, BRIEFKASTEN_CODE: CODE } })).status;
  const [einer, anderer] = ["A".repeat(22), "B".repeat(22)];
  const brief = "0".repeat(22);
  expect(await rufe(`/familie/${einer}?vertraut=1`)).toBe(401);
  expect([await rufe(`/familie/${einer}?vertraut=1`, undefined, CODE), await rufe(`/familie/${anderer}`, undefined, CODE)]).toEqual([204, 204]);
  const gross = "x".repeat(GROESSTER_BRIEF + 1);
  // Der Gast kann sich die höhere Grenze nicht selbst geben.
  expect([await rufe(`/familie/${einer}/${brief}`, gross), await rufe(`/familie/${anderer}/${brief}?vertraut=1`, gross)]).toEqual([204, 413]);
  expect(await rufe(`/familie/${einer}/${brief}`, "x".repeat(VERTRAUT.brief + 1))).toBe(413);
});

test("Mitbau-Angaben und Zurücknehmen kommen unverändert an", async () => {
  const mitbau = { name: "Martin", gleich: { p_a_noch0: "p1" } };
  const zeit = "2026-12-27T12:00:00.000Z";
  expect(entpacke(await packe({ baum, zeit, fotos: new Map(), mitbau })).mitbau).toEqual(mitbau);
  expect(entpackeAntwort(await packeAntwort({ schemaVersion: 1, zeit, zurueck: "abc", hinweis: "", personen: [] }, new Map())).antwort).toMatchObject({ zurueck: "abc", personen: [] });
});

test("Heirat gleich mitgeschickt: eigener Punkt, hängt an der neuen Person, Namen einzeln", () => {
  const vater = neuePerson({ vorname: "Alois", nachname: "Probst", geschlecht: "m" }, urheber);
  const mitVater = verknuepfe(baum, ohneMutter.id, vater, "vater", urheber);
  const neu = { nachname: "Neuhaus" };
  const ehe = hochzeitZumSchicken(vater, neu, { verheiratet: "ja", datum: "1825", danach: ["doppelt0", "partner"] })!;
  expect(hochzeitZumSchicken(vater, neu, { verheiratet: "nein", datum: "1825" })).toBeUndefined();
  const briefe = [jemand("a", ohneMutter.id, { rolle: "mutter", vorname: "Berta", ...neu }), sendung("b", "p_a_noch0", { ehen: [ehe] })];
  const vorschau = laufe(mitVater, briefe);
  expect(vorschau.punkte.map((p) => [p.titel, p.art])).toEqual([["Mutter", "person"], ["Hochzeit", "neu"], ["Nachname nach der Hochzeit", "neu"], [`Nachname nach der Hochzeit, ${vater.vorname}`, "neu"]]);
  // Wer schon im Stammbaum steht, behält in der Vorschau seinen Namen.
  expect(vorschau.baum.personen[vater.id]!.namen).toBeUndefined();
  expect([...moegliche(vorschau.punkte, new Set(vorschau.punkte.slice(1).map((p) => p.id)))]).toEqual([]);

  const { baum: danach } = laufe(mitVater, briefe, { nimm: alles(vorschau), wer: urheber });
  const familie = danach.familien[danach.personen[ohneMutter.id]!.elternFamilieId!]!;
  expect(ereignis(familie, "heirat")?.datum?.text).toBe("1825");
  expect(danach.personen.p_a_noch0!.namen).toMatchObject([{ name: vater.nachname, anlass: "heirat", datum: { text: "1825" } }]);
  expect(danach.personen[vater.id]!.namen).toMatchObject([{ name: `${vater.nachname}-Neuhaus` }]);
  expect(Object.keys(danach.personen)).toHaveLength(Object.keys(mitVater.personen).length + 1);
});

test("Heirat ohne Näheres zwischen zwei Neuen", () => {
  const [a, b, c] = zweig();
  const zacharias = laufe(baum, [a!, b!]).baum.personen.p_b_noch0!;
  const briefe = [a!, b!, jemand("e", "p_a_noch0", { rolle: "mutter", vorname: "Rosa", nachname: "Quendler" }), sendung("f", "p_e_noch0", { ehen: [hochzeitZumSchicken(zacharias, { nachname: "Quendler" }, { verheiratet: "ja" })!] }), c!];
  const vorschau = laufe(baum, briefe);
  expect(vorschau.punkte.find((p) => p.titel === "Hochzeit")!.braucht).toEqual(expect.arrayContaining(["e noch0", "b noch0"]));
  const { baum: danach } = laufe(baum, briefe, { nimm: alles(vorschau), wer: urheber });
  expect(ereignis(danach.familien[danach.personen.p_a_noch0!.elternFamilieId!]!, "heirat")).toMatchObject({ art: "heirat" });
  expect(verknuepfungsfehler(danach)).toEqual([]);
});

test("Kind mit jemand anderem: eigene Familie, Mutter und „nicht verheiratet“ kommen einzeln an", () => {
  const walter = baum.personen.p_walter!;
  const nein = heiratZumSchicken(walter, { nachname: "Neuhaus" }, { verheiratet: "nein" })!;
  const briefe = [
    jemand("a", "p_walter", { rolle: "sohn", vorname: "Anton", andere: true }),
    jemand("b", "p_a_noch0", { rolle: "mutter", vorname: "Berta", nachname: "Neuhaus" }),
    sendung("c", "p_b_noch0", nein),
    jemand("d", "p_walter", { rolle: "tochter", vorname: "Dora", andere: true }),
  ];
  const vorschau = laufe(baum, briefe);
  expect(vorschau.punkte.map((p) => p.titel)).toEqual(["Sohn", "Mutter", "Nicht verheiratet", "Tochter"]);
  expect(vorschau.punkte[2]!.braucht).toEqual(expect.arrayContaining(["b noch0"]));
  const { baum: danach } = laufe(baum, briefe, { nimm: alles(vorschau), wer: urheber });
  const familie = danach.familien[danach.personen.p_a_noch0!.elternFamilieId!]!;
  expect([familie.partner1Id, familie.partner2Id, familie.unverheiratet]).toEqual(["p_walter", "p_b_noch0", true]);
  // Dora hat eine andere, noch unbekannte Mutter.
  expect(elternVon(danach, danach.personen.p_d_noch0!).map((p) => p.id)).toEqual(["p_walter"]);
  expect(danach.familien.f_walter).toEqual(baum.familien.f_walter);
  expect(verknuepfungsfehler(danach)).toEqual([]);
  // Nur das Kind ist auch ohne die Mutter möglich.
  expect([...moegliche(vorschau.punkte, new Set(["a noch0", "c unverheiratet"]))]).toEqual(["a noch0"]);
  expect(laufe(danach, briefe).punkte).toEqual([]);
});

test("„Nicht verheiratet“ übersteht den Weg durch den Briefkasten und ändert nie eine eingetragene Hochzeit", async () => {
  const angaben = { ...leereAntwort(), nichtVerheiratet: { vorname: "Helga", nachname: "Beispiel" } };
  const zeit = new Date().toISOString();
  const { antwort } = entpackeAntwort(await packeAntwort({ schemaVersion: 1, zeit, personId: "p_walter", hinweis: "", personen: [angaben] }, new Map()));
  expect(antwort.personen[0]!.nichtVerheiratet).toEqual({ vorname: "Helga", nachname: "Beispiel" });
  expect(ereignis(baum.familien.f_walter!, "heirat")).toBeDefined();
  expect(laufe(baum, [sendung("a", "p_walter", angaben)]).punkte).toEqual([]);
});
