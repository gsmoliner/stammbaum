import { expect, test, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

const BASIS = "http://localhost:4173/stammbaum/";
const titel = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const inhalt = (google: FalschesGoogle) => google.finde("stammbaum.json")[0]?.inhalt ?? "";
const PDF = "%PDF-1.4 Taufschein".padEnd(2_100_000);

const bild = (page: Page) =>
  page.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 60, height: 40 });
    c.getContext("2d")!.fillRect(0, 0, 60, 40);
    return c.toDataURL("image/png").split(",")[1]!;
  }).then((d) => ({ name: "Hof.png", mimeType: "image/png", buffer: Buffer.from(d, "base64") }));

async function oeffneJohann(page: Page) {
  await page.goto(`${BASIS}#/`);
  await (await suchfeld(page)).fill("Johann Mus");
  await page.getByRole("option", { name: /^Johann Muster/ }).first().click();
  await expect(titel(page, "Johann Muster")).toBeVisible();
}

test("Komplette Sicherung: in ein leeres Konto und über den eigenen Stammbaum zurückspielen", async ({ page, context, browser }) => {
  test.setTimeout(90_000);
  const opa = new FalschesGoogle();
  await opa.richteEin(context);
  await page.goto(BASIS);
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => opa.finde("fotos-8.json").length).toBe(1);
  await oeffneJohann(page);
  const foto = await bild(page);
  await page.getByLabel("Foto hinzufügen").setInputFiles(foto);
  await expect(page.getByRole("button", { name: /^Foto.* ansehen$/ })).toBeVisible();
  await page.getByLabel("Dokument hinzufügen").setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: Buffer.from(PDF) });
  await page.getByRole("dialog").getByLabel("Titel").fill("Taufschein");
  await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
  await expect.poll(() => opa.finde("Hof.png").length + opa.finde("scan.pdf").length, { timeout: 15_000 }).toBe(2);
  await expect.poll(() => inhalt(opa)).toContain("Taufschein");

  await page.goto(`${BASIS}#/einstellungen`);
  const laden = page.waitForEvent("download");
  await page.getByRole("button", { name: "Alles herunterladen" }).click();
  const zip = await (await laden).path();

  // Anderer Computer, anderes Konto, noch kein Stammbaum.
  const neu = new FalschesGoogle("oma@example.org");
  const anderer = await browser.newContext(test.info().project.use);
  await neu.richteEin(anderer);
  const seite = await anderer.newPage();
  await seite.goto(BASIS);
  await seite.getByRole("button", { name: "Mit Google anmelden" }).click();
  await expect(seite.getByText("Du bist als oma@example.org angemeldet")).toBeVisible();
  await seite.getByRole("button", { name: "Sicherung zurückspielen" }).click();
  await seite.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await expect(seite.getByRole("alert")).toContainText("Das ist keine Sicherung dieser App.");
  await seite.getByLabel("Datei").setInputFiles(zip);
  await expect(seite.getByText(/^Stand vom /)).toBeVisible();
  await expect(seite.getByRole("definition")).toHaveText(["31", "10", "1", "1"]);
  await pruefeLesbarkeit(seite);
  await seite.getByRole("button", { name: "31 Personen zurückspielen" }).click();
  await expect.poll(() => neu.finde("Hof.png").length + neu.finde("scan.pdf").length, { timeout: 15_000 }).toBe(2);
  expect(neu.finde("Hof.png")[0]!.roh ?? Buffer.from(neu.finde("Hof.png")[0]!.inhalt)).toEqual(opa.finde("Hof.png")[0]!.roh ?? Buffer.from(opa.finde("Hof.png")[0]!.inhalt));
  const daten = (g: FalschesGoogle) => JSON.parse(inhalt(g)) as { personen: unknown; familien: unknown; medien: unknown; verlauf: unknown[] };
  for (const teil of ["personen", "familien", "medien"] as const) expect(daten(neu)[teil]).toEqual(daten(opa)[teil]);
  expect(daten(neu).verlauf).toHaveLength(daten(opa).verlauf.length);
  await oeffneJohann(seite);
  await expect(seite.getByRole("button", { name: /^Foto.* ansehen$/ }).locator("img")).toBeVisible();
  await seite.getByRole("button", { name: /^Taufschein/ }).click();
  await expect(seite.getByRole("link", { name: "PDF öffnen" })).toBeVisible();
  await anderer.close();

  // Im selben Konto: Späteres verschwindet, bleibt aber gesichert, und nichts liegt doppelt in Drive.
  await page.goto(`${BASIS}#/`);
  await page.getByRole("main").getByRole("button", { name: "Person hinzufügen" }).click();
  await page.getByRole("button", { name: "Ohne Verbindung hinzufügen" }).click();
  await page.getByLabel("Vorname").fill("Lena");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect.poll(() => inhalt(opa)).toContain("Lena");
  await page.goto(`${BASIS}#/einstellungen`);
  await page.getByRole("link", { name: "Sicherung zurückspielen" }).click();
  await page.getByLabel("Datei").setInputFiles(zip);
  await page.getByRole("button", { name: "31 Personen zurückspielen" }).click();
  await expect(page.getByText("Der jetzige Stand wird vorher in Google Drive gesichert.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Ersetzen" }).click();
  await expect(page.getByText("31 Personen · 10 Familien").filter({ visible: true }).first()).toBeVisible();
  await expect.poll(() => Object.keys(daten(opa).personen as object).length).toBe(31);
  expect(opa.finde(/^stammbaum-.*\.json$/).some((d) => d.inhalt.includes("Lena"))).toBe(true);
  await page.goto(`${BASIS}#/einstellungen`);
  await expect(page.getByText(/noch nicht in Google Drive/)).toBeHidden({ timeout: 15_000 });
  expect([opa.finde("Hof.png").length, opa.finde("scan.pdf").length]).toEqual([1, 1]);
  await page.getByRole("link", { name: "Verlauf ansehen" }).click();
  await expect(page.getByRole("main").getByText("Sicherung zurückgespielt")).toBeVisible();
});
