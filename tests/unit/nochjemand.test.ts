import { expect, test } from "vitest";
import { exportiereGedcom } from "@/gedcom/export";
import { elternVon, ereignis, geschwisterVon, kinderVon, partnerIds } from "@/model/abfragen";
import { auszug } from "@/model/auszug";
import { leseDatum } from "@/model/datum";
import { liesAntwort, mitAusfuellbare, uebernimm, vorschlaege, type Personenantwort, type Vorschlag } from "@/model/ergaenzung";
import { bitteLesen } from "@/model/lesevorsicht";
import { migriere } from "@/model/migration";
import type { NochJemand } from "@/model/nochjemand";
import type { Ereignis, Familie, Medium, Person, Stammbaum } from "@/model/typen";
import { ohneVerborgene, ohneVertrauliches } from "@/model/verborgen";
import { schneideZu } from "@/model/zweig";
import { baum as muster, verknuepfungsfehler } from "./muster";

const wer = { von: "test", zeit: "2026-12-24T12:00:00.000Z" };
const basis = { rev: 1, geaendert: "", geaendertVon: "" };
const wann = (art: Ereignis["art"], datum: string): Ereignis => ({ id: `${art}${datum}`, art, datum: leseDatum(datum) });
const person = (id: string, mehr: Partial<Person> = {}): Person => ({ ...basis, id, vorname: id, nachname: "Muster", geschlecht: "u", ereignisse: [], medienIds: [], familienIds: [], ...mehr });
const familie = (id: string, mehr: Partial<Familie>): Familie => ({ ...basis, id, kinderIds: [], ereignisse: [], ...mehr });
const stand: Stammbaum = {
  ...muster,
  meta: { titel: "Test", erstellt: "", geaendert: "", stammpersonId: "Eva" },
  personen: {
    Karl: person("Karl", { geschlecht: "m", familienIds: ["f1"], ereignisse: [wann("geburt", "1920"), wann("tod", "1990")] }),
    Anna: person("Anna", { geschlecht: "w", familienIds: ["f1"], ereignisse: [wann("geburt", "1925"), wann("tod", "1995")] }),
    Eva: person("Eva", { geschlecht: "w", elternFamilieId: "f1", familienIds: ["f2"], ereignisse: [wann("geburt", "1950")] }),
    Tom: person("Tom", { geschlecht: "m", familienIds: ["f2"] }),
    Lea: person("Lea", { geschlecht: "w", elternFamilieId: "f2" }),
    Emil: person("Emil", { geschlecht: "m", ereignisse: [wann("geburt", "1948")] }),
  },
  familien: {
    f1: familie("f1", { partner1Id: "Karl", partner2Id: "Anna", kinderIds: ["Eva"], ereignisse: [{ id: "h", art: "heirat" }] }),
    f2: familie("f2", { partner1Id: "Tom", partner2Id: "Eva", kinderIds: ["Lea"] }),
  },
  medien: {},
};
const jemand = (mehr: Partial<NochJemand>): NochJemand => ({ rolle: "bruder", vorname: "", nachname: "", geburt: "", tod: "", quelle: "", andere: false, vertraulich: "", ...mehr });
type Noch = Extract<Vorschlag, { art: "nochJemand" }>;
const schlageVor = (b: Stammbaum, id: string, ...alle: NochJemand[]) => {
  const antwort: Personenantwort = { felder: {}, ehen: [], kinder: [], fotos: [], nochJemand: alle };
  return vorschlaege(b, b.personen[id]!, antwort) as Noch[];
};
const nimm = (b: Stammbaum, id: string, liste: Noch[], ziel?: string, verborgen?: boolean) => {
  const neu = uebernimm(b, id, liste.map((v) => ({ vorschlag: v, ziel: ziel ?? v.ziele[0]!.wert, verborgen })), wer);
  expect(verknuepfungsfehler(neu)).toEqual([]);
  return neu;
};
const namen = (liste: Person[]) => liste.map((p) => p.vorname);

test("Neuer Bruder: gleiche Eltern oder nur ein Elternteil, Quelle nur vertraulich", () => {
  const liste = schlageVor(stand, "Eva", jemand({ vorname: "Hans", geburt: "1952", tod: "1953", quelle: "Taufbuch", vertraulich: "Bitte still" }));
  expect(liste[0]!.ziele.map((z) => z.wert)).toEqual(["neu", "neu-bei:Karl", "neu-bei:Anna"]);
  const neu = nimm(stand, "Eva", liste, undefined, true);
  const hans = geschwisterVon(neu, neu.personen.Eva!)[0]!;
  expect(hans).toMatchObject({ halb: false, person: { vorname: "Hans", geschlecht: "m", verborgen: true, vertraulich: "Bitte still\nWoher: Taufbuch" } });
  expect(ereignis(hans.person, "tod")?.datum?.text).toBe("1953");
  const halb = nimm(stand, "Eva", liste, "neu-bei:Karl");
  const er = geschwisterVon(halb, halb.personen.Eva!)[0]!;
  expect([er.halb, er.person.verborgen, namen(elternVon(halb, er.person))]).toEqual([true, undefined, ["Karl"]]);
});

test("Schon da: gleicher Name zuerst, nur Lücken gefüllt, Ähnliche als Hinweis", () => {
  const [tochter] = schlageVor(stand, "Eva", jemand({ rolle: "tochter", vorname: "Lea", geburt: "1975" }));
  expect(tochter!.ziele[0]!.wert).toBe("da:Lea");
  const neu = nimm(stand, "Eva", [tochter!]);
  expect(Object.keys(neu.personen)).toHaveLength(6);
  expect(ereignis(neu.personen.Lea!, "geburt")?.datum?.text).toBe("1975");
  expect(ereignis(nimm(neu, "Eva", schlageVor(neu, "Eva", jemand({ rolle: "tochter", vorname: "Lea", geburt: "1980" }))).personen.Lea!, "geburt")?.datum?.text).toBe("1975");

  // Emil steht ohne Angehörige im Stammbaum und kann der gesuchte Bruder sein, auch mit Tippfehler.
  const [bruder] = schlageVor(stand, "Eva", jemand({ vorname: "Emill", nachname: "Muster", geburt: "1949" }));
  expect(bruder!.aehnliche.map((p) => p.id)).toEqual(["Emil"]);
  expect(bruder!.ziele.map((z) => z.wert)).toEqual(["neu", "neu-bei:Karl", "neu-bei:Anna", "da:Emil"]);
  const mit = nimm(stand, "Eva", [bruder!], "da:Emil");
  expect(namen(geschwisterVon(mit, mit.personen.Eva!).map((g) => g.person))).toEqual(["Emil"]);
  // Weder das Jahr noch der Nachname passt.
  expect(schlageVor(stand, "Eva", jemand({ vorname: "Emil", geburt: "1970" }))[0]!.aehnliche).toEqual([]);
  expect(schlageVor(stand, "Eva", jemand({ vorname: "Emil", nachname: "Beispiel" }))[0]!.aehnliche).toEqual([]);
});

test("Kind aus einer anderen Beziehung bekommt eine eigene Familie, ohne Etikett", () => {
  const [kind] = schlageVor(stand, "Eva", jemand({ rolle: "sohn", vorname: "Max", andere: true }));
  expect(kind!.ziele.map((z) => z.wert)).toEqual(["neu-bei:Eva", "neu:f2"]);
  const neu = nimm(stand, "Eva", [kind!]);
  const [, eigene] = neu.personen.Eva!.familienIds;
  expect(partnerIds(neu.familien[eigene!]!)).toEqual(["Eva"]);
  expect(kinderVon(neu, neu.familien[eigene!]!)[0]).not.toHaveProperty("vertraulich");
  expect(namen(kinderVon(nimm(stand, "Eva", [kind!], "neu:f2"), stand.familien.f2!))).toEqual(["Lea"]);
});

test("Eltern und Geschwister zugleich landen in einer Familie, dritte Eltern gehen nicht", () => {
  const liste = schlageVor(stand, "Emil", jemand({ vorname: "Hans" }), jemand({ rolle: "vater", vorname: "Otto" }), jemand({ rolle: "mutter", vorname: "Ida" }));
  const neu = nimm(stand, "Emil", liste);
  const emil = neu.personen.Emil!;
  expect(namen(elternVon(neu, emil))).toEqual(["Otto", "Ida"]);
  expect(namen(kinderVon(neu, neu.familien[emil.elternFamilieId!]!)).sort()).toEqual(["Emil", "Hans"]);
  // Ohne Eltern bleiben Geschwister trotzdem verbunden.
  const ohne = nimm(stand, "Emil", [liste[0]!]);
  expect(namen(geschwisterVon(ohne, ohne.personen.Emil!).map((g) => g.person))).toEqual(["Hans"]);

  expect(schlageVor(stand, "Eva", jemand({ rolle: "mutter", vorname: "Rosa" }))[0]!.ziele).toEqual([]);
  const zuViele = schlageVor(stand, "Emil", ...["A", "B", "C"].map((n) => jemand({ rolle: "mutter", vorname: `${n}nna` })));
  expect(() => uebernimm(stand, "Emil", zuViele.map((v) => ({ vorschlag: v, ziel: "neu" })), wer)).toThrow();
});

test("Neue Partnerin samt Kind", () => {
  const liste = schlageVor(stand, "Emil", jemand({ rolle: "sohn", vorname: "Paul" }), jemand({ rolle: "partnerin", vorname: "Rosa" }));
  const neu = nimm(stand, "Emil", liste);
  expect(neu.personen.Emil!.familienIds).toHaveLength(1);
  const f = neu.familien[neu.personen.Emil!.familienIds[0]!]!;
  expect([partnerIds(f).length, namen(kinderVon(neu, f))]).toEqual([2, ["Paul"]]);
});

test("Antwort von außen: unbekannte Rollen und Leeres fallen weg, ältere Antworten gehen weiter", () => {
  const roh = [{ rolle: "bruder", vorname: " Hans ", andere: "ja", vertraulich: "x".repeat(9999), id: "p" }, { rolle: "toString", vorname: "x" }, { rolle: "sohn" }, null];
  const [p, alt] = liesAntwort({ schemaVersion: 1, personen: [{ nochJemand: roh }, {}] }).personen;
  expect(p!.nochJemand).toEqual([jemand({ vorname: "Hans", vertraulich: "x".repeat(2000) })]);
  expect(alt!.nochJemand).toEqual([]);
});

const GEHEIM = "GEHEIM";
const medium = (id: string): Medium => ({ ...basis, id, dateiname: "x.jpg" });
const mitVerborgenen: Stammbaum = {
  ...stand,
  personen: {
    ...stand.personen,
    Karl: { ...stand.personen.Karl!, medienIds: ["zusammen", "allein"], vertraulich: GEHEIM, notiz: `Seine Frau ${GEHEIM}a war gut.` },
    Anna: { ...stand.personen.Anna!, vorname: `${GEHEIM}a`, verborgen: true, medienIds: ["zusammen"], vertraulich: GEHEIM },
  },
  medien: { zusammen: medium("zusammen"), allein: medium("allein") },
};

test("Ausgeblendete fehlen für Gäste spurlos, Vertrauliches steht in keinem Link", () => {
  const gezeigt = auszug(mitVerborgenen, new Set(), 2026, { lebende: "alles" });
  expect(JSON.stringify(gezeigt)).not.toMatch(/GEHEIM|Anna|zusammen|vertraulich|verborgen/);
  expect(verknuepfungsfehler(gezeigt)).toEqual([]);
  expect(gezeigt.familien.f1).toMatchObject({ partner1Id: "Karl", kinderIds: ["Eva"], ereignisse: [] });
  expect(Object.keys(gezeigt.medien)).toEqual(["allein"]);
  expect(JSON.stringify(schneideZu(gezeigt, { personId: "Karl" }))).not.toMatch(/GEHEIM|Anna/);
  expect(mitAusfuellbare(mitVerborgenen, stand.personen.Eva!).map((m) => m.person.id)).toEqual(["Karl"]);
  expect(bitteLesen(mitVerborgenen, [mitVerborgenen.personen.Karl!], (p) => !!p.verborgen).has("Karl")).toBe(true);
  expect(ohneVerborgene(stand)).toBe(stand);
  // Der eigene Stand bleibt unberührt.
  expect(mitVerborgenen.personen.Karl!.medienIds).toHaveLength(2);

  const eva = { ...stand, personen: { ...stand.personen, Eva: { ...stand.personen.Eva!, verborgen: true as const } } };
  const ohne = ohneVerborgene(eva);
  expect(ohne.meta.stammpersonId).toBeUndefined();
  expect(Object.keys(ohne.familien).sort()).toEqual(["f1", "f2"]);
  expect(ohne.familien.f2!.kinderIds).toEqual(["Lea"]);
});

test("Datei für andere Programme ohne vertrauliche Notizen, Sicherung mit", () => {
  expect(exportiereGedcom(mitVerborgenen, "0")).toContain(`1 _VERTRAULICH ${GEHEIM}`);
  expect(exportiereGedcom(ohneVertrauliches(mitVerborgenen), "0")).not.toContain("_VERTRAULICH");
  expect(exportiereGedcom(ohneVertrauliches(mitVerborgenen), "0")).toContain("1 RESN confidential");
});

test("Aufbau 3 wird 4, ohne etwas zu ändern", () => {
  expect(migriere({ ...stand, schemaVersion: 3 })).toEqual({ ...stand, schemaVersion: 12 });
});
