import { inflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

/** Seiten mit Breite und Höhe in Punkt, und ob Chrome den Inhalt verkleinert hat. */
function liesPdf(pdf: Buffer) {
  const text = pdf.toString("latin1");
  const seiten = [...text.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((t) => [Number(t[1]), Number(t[2])]);
  const massstaebe = [...text.matchAll(/stream\r?\n/g)].flatMap((t) => {
    try {
      const inhalt = inflateSync(pdf.subarray(t.index + t[0].length)).toString("latin1");
      return /^([\d.]+) 0 0 -[\d.]+ /.exec(inhalt)?.[1] ?? [];
    } catch {
      return [];
    }
  });
  return { seiten, massstaebe: new Set(massstaebe.map(Number)) };
}

test("Poster: Umfang, Papier und Schrift wählen, in echter Größe gedruckt", async ({ page, isMobile }) => {
  await page.goto("./#/baum/alle");
  if (isMobile) await page.getByRole("button", { name: "Einstellungen und Zeichenerklärung" }).click();
  await page.getByRole("link", { name: "Als Poster drucken" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Als Poster drucken" })).toBeVisible();
  const stand = page.getByRole("status").filter({ hasText: " m" });
  await expect(stand).toContainText("31 Personen");
  await page.getByLabel("Schrift").selectOption("Groß");
  await expect(stand).toContainText("3 Blätter A4 und ein Plan");
  await pruefeLesbarkeit(page);

  if (!isMobile) {
    const { seiten, massstaebe } = liesPdf(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    expect(seiten).toHaveLength(4);
    for (const [b, h] of seiten) {
      expect(b).toBeCloseTo((297 / 25.4) * 72, -0.5);
      expect(h).toBeCloseTo((210 / 25.4) * 72, -0.5);
    }
    // 0,24 = 72/300: Punkte zu den Pixeln, in denen Chrome druckt. Kleiner hieße, die Blätter passen nicht zusammen.
    expect(massstaebe.size).toBe(1);
    expect([...massstaebe][0]).toBeCloseTo(0.24, 5);
  }

  await page.getByLabel("Papier").selectOption("Ein großes Blatt (Copyshop)");
  await expect(stand).toContainText("1 großes Blatt");
  if (!isMobile) expect(liesPdf(await page.pdf({ preferCSSPageSize: true })).seiten).toHaveLength(1);

  await page.getByLabel("Was soll darauf?").selectOption("Nur die Vorfahren");
  await expect(stand).toContainText("7 Personen");
  await page.getByRole("button", { name: "Andere Person" }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Peter Muster");
  await page.keyboard.press("Enter");
  await expect(page.getByText("von Peter Muster")).toBeVisible();
  await pruefeLesbarkeit(page);
});
