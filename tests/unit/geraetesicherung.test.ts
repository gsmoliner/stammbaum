import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { faellig, spaeter } from "@/lib/erinnerung";
import { sichereAlles } from "@/lib/geraetesicherung";
import type { Medium, Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const medium = (id: string, dateiname: string, format?: "bild" | "pdf"): Medium => ({
  id, dateiname, rev: 1, geaendert: "", geaendertVon: "", ...(format && { dokument: { art: "urkunde", format, groesse: 1 } }),
});

test("Sicherung enthält alles, benennt Doppelte um und nennt, was fehlt; ein fremdes Programm kann sie öffnen", async () => {
  const stand: Stammbaum = {
    ...baum,
    medien: Object.fromEntries([medium("a", "Opa.png"), medium("b", "opa.png"), medium("c", "Groß/Brief.pdf", "pdf"), medium("d", "weg.pdf", "pdf"), medium("e", "Taufschein.png", "bild")].map((m) => [m.id, m])),
  };
  const klein = (t: string) => ({ id: "", klein: new Blob([t]), offen: false });
  const da: Record<string, ReturnType<typeof klein>> = { a: klein("klein-a"), b: klein("klein-b"), c: klein("pdf-c"), e: klein("klein-e") };
  const schritte: number[] = [];
  const { zip, fehlt, verkleinert } = await sichereAlles(
    stand,
    (id) => da[id],
    async (id) => {
      if (id === "e") throw new Error("kein Netz");
      return id === "a" ? new Blob(["Original a"]) : undefined;
    },
    (n) => schritte.push(n),
  );
  expect(fehlt.map((m) => m.id)).toEqual(["d"]);
  expect(verkleinert).toBe(2);
  expect(schritte.at(-1)).toBe(5);

  const ordner = mkdtempSync(join(tmpdir(), "zip-"));
  writeFileSync(join(ordner, "a.zip"), new Uint8Array(await zip.arrayBuffer()));
  // Pythons zipfile prüft beim Entpacken auch die Prüfsummen.
  execFileSync("python3", ["-I", "-m", "zipfile", "-e", join(ordner, "a.zip"), join(ordner, "x")]);
  const lies = (name: string) => readFileSync(join(ordner, "x", name), "utf8");
  expect(lies("Fotos/Opa.png")).toBe("Original a");
  expect(lies("Fotos/opa.jpg")).toBe("klein-b");
  expect(lies("Dokumente/Groß_Brief.pdf")).toBe("pdf-c");
  expect(lies("Dokumente/Taufschein.jpg")).toBe("klein-e");
  expect(JSON.parse(lies("stammbaum.json"))).toEqual(stand);
  expect(lies("stammbaum.ged")).toMatch(/^\uFEFF?0 HEAD/);
  expect(lies("Bitte lesen.txt")).toContain("- weg.pdf");
});

test("Erinnerung: nach 30 Tagen, nicht gleich beim ersten Mal, aufschiebbar und abschaltbar", () => {
  const am = (tag: string) => new Date(`2026-${tag}T12:00:00Z`);
  const seit = am("01-01").toISOString();
  expect(faellig({ seit }, am("01-20"))).toBeUndefined();
  expect(faellig({ seit }, am("02-02"))).toBe(32);
  expect(faellig({ seit, zuletzt: am("02-01").toISOString() }, am("02-20"))).toBeUndefined();
  expect(faellig({ seit, zuletzt: am("02-01").toISOString() }, am("03-05"))).toBe(32);
  const ruhig = spaeter({ seit }, am("02-02"));
  expect(faellig(ruhig, am("02-05"))).toBeUndefined();
  expect(faellig(ruhig, am("02-10"))).toBeDefined();
  expect(faellig({ seit, aus: true }, am("09-01"))).toBeUndefined();
});
