import { Blob as NodeBlob } from "node:buffer";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { sichereAlles } from "@/lib/geraetesicherung";
import { packe } from "@/lib/zip";
import { KeineSicherung, legeDateienAb, liesSicherung } from "@/lib/zurueckspielen";
import type { Medium, Stammbaum } from "@/model/typen";
import { Unlesbar } from "@/speicher/ablage";
import { Fotos } from "@/speicher/fotos";
import { baum } from "./muster";

// Der Blob von jsdom kennt kein `stream`, der von Node verhält sich wie im Browser.
vi.stubGlobal("Blob", NodeBlob);

const medium = (id: string, dateiname: string, format?: "bild" | "pdf", groesse = 1): Medium => ({
  id, dateiname, rev: 1, geaendert: "", geaendertVon: "", ...(format && { dokument: { art: "urkunde", format, groesse } }),
});
const stand: Stammbaum = {
  ...baum,
  verlauf: [{ zeit: "2026-01-01T00:00:00Z", von: "opa", text: "Geändert", personen: [] }],
  medien: Object.fromEntries(
    [medium("a", "Opa.png"), medium("b", "opa.png"), medium("c", "Großer Brief.pdf", "pdf"), medium("d", "weg.pdf", "pdf"), medium("e", "Täufling.png"), medium("f", "Riesig.pdf", "pdf", 9_000_000)].map((m) => [m.id, m]),
  ),
};
const originale: Record<string, string> = { a: "Original a", c: "pdf-c", e: "Original e", f: "pdf-f" };
const sichere = async () =>
  (await sichereAlles(stand, (id) => (id === "b" ? { id, klein: new Blob(["klein-b"]), offen: false } : undefined), async (id) => (originale[id] ? new Blob([originale[id]]) : undefined), () => {})).zip;

const spieleZurueck = async (zip: Blob, fotos = new Fotos()) => {
  const inhalt = await liesSicherung(zip);
  const unlesbar = await legeDateienAb(inhalt, fotos, () => {}, async (b) => new Blob([`verkleinert ${await b.text()}`]));
  const texte = Object.fromEntries(await Promise.all(fotos.alle().map(async (e) => [e.id, [await e.klein.text(), await e.original?.daten.text(), e.offen] as const])));
  return { ...inhalt, fotos, unlesbar, texte };
};

const ALLES = {
  a: ["verkleinert Original a", "Original a", true],
  b: ["klein-b", undefined, true],
  c: ["pdf-c", "pdf-c", true],
  e: ["verkleinert Original e", "Original e", true],
  f: ["pdf-f", "pdf-f", false],
};

test("Rundlauf: herunterladen und zurückspielen ergibt denselben Stammbaum mit allen Dateien", async () => {
  const { baum: neu, fehlt, unlesbar, texte, fotos } = await spieleZurueck(await sichere());
  expect(neu).toEqual(stand);
  expect(fehlt.map((m) => m.id)).toEqual(["d"]);
  expect(unlesbar).toEqual([]);
  expect(texte).toEqual(ALLES);
  expect(fotos.eintrag("c")!.klein.type).toBe("application/pdf");
  expect(fotos.eintrag("a")!.original).toMatchObject({ name: "Opa.png", pruefe: true });
});

test("Am Computer entpackt und verdichtet neu gepackt, auch in einem Ordner", async () => {
  const ordner = mkdtempSync(join(tmpdir(), "zurueck-"));
  writeFileSync(join(ordner, "a.zip"), new Uint8Array(await (await sichere()).arrayBuffer()));
  execFileSync("python3", ["-I", "-c", `
import zipfile, sys
alt = zipfile.ZipFile(sys.argv[1]); neu = zipfile.ZipFile(sys.argv[2], "w", zipfile.ZIP_DEFLATED)
neu.mkdir("Meine Sicherung")
for n in alt.namelist(): neu.writestr("Meine Sicherung/" + n, alt.read(n))
neu.comment = b"Kommentar"; neu.close()`, join(ordner, "a.zip"), join(ordner, "b.zip")]);
  const { baum: neu, texte } = await spieleZurueck(new Blob([readFileSync(join(ordner, "b.zip"))]));
  expect(neu).toEqual(stand);
  expect(texte).toEqual(ALLES);
});

test("Ältere Sicherung ohne Zuordnung: Eindeutiges wird erkannt, bei gleichen Namen wird nichts geraten", async () => {
  const text = (t: string) => new Blob([t]);
  const zip = await packe([
    { name: "stammbaum.json", daten: text(JSON.stringify({ ...stand, schemaVersion: 3 })) },
    { name: "Fotos/Opa.png", daten: text("Original a") },
    { name: "Fotos/opa.jpg", daten: text("klein-b") },
    { name: "Fotos/Täufling.jpg", daten: text("klein-e") },
    { name: "Dokumente/Großer Brief.pdf", daten: text("pdf-c") },
  ]);
  const { baum: neu, texte, fehlt } = await spieleZurueck(zip);
  expect(neu.schemaVersion).toBe(12);
  expect(texte).toEqual({ c: ALLES.c, e: ["klein-e", undefined, true] });
  expect(fehlt.map((m) => m.id)).toEqual(["a", "b", "d", "f"]);
});

test("Was schon da ist, behält sein Bild; Beschädigtes wird genannt, Falsches abgelehnt", async () => {
  const fotos = new Fotos();
  await fotos.lege([{ id: "a", klein: new Blob(["schon da"]), offen: false }]);
  const bytes = new Uint8Array(await (await sichere()).arrayBuffer());
  const stelle = Buffer.from(bytes).indexOf("Original e");
  bytes[stelle] = 0;
  const { texte, unlesbar } = await spieleZurueck(new Blob([bytes]), fotos);
  expect(texte.a).toEqual(["schon da", "Original a", true]);
  expect(texte.e).toBeUndefined();
  expect(unlesbar.map((m) => m.id)).toEqual(["e"]);

  await expect(liesSicherung(new Blob(["0 HEAD"]))).rejects.toThrow(KeineSicherung);
  await expect(liesSicherung(await packe([{ name: "x.txt", daten: new Blob(["x"]) }]))).rejects.toThrow(KeineSicherung);
  await expect(liesSicherung(await packe([{ name: "stammbaum.json", daten: new Blob(['{"schemaVersion":99}']) }]))).rejects.toThrow(Unlesbar);
});
