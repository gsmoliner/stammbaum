import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

const BILDER = process.env.BILDER;
const bild = async (page: Page, name: string) => void (BILDER && (await page.screenshot({ path: `${BILDER}/${name}-${test.info().project.name}.png` })));

test("„+ Kind“ bietet die Eltern der Partnerin nicht an", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.goto("./#/person/p_karl");
  await page.getByRole("main").getByRole("button", { name: "Kind", exact: true }).last().click();
  const fenster = page.getByRole("dialog");
  await expect(fenster.getByRole("radio", { name: "Maria Muster" })).toBeChecked();
  await fenster.getByRole("button", { name: "Schon eingetragene Person wählen" }).click();
  await fenster.getByRole("combobox").fill("Franz");
  // Ihn gibt es, hier passt er aber nicht: zu sehen mit Grund, nicht zu wählen.
  await expect(page.getByRole("option", { name: /Franz Beispiel/ })).toBeDisabled();
  await expect(page.getByRole("option", { name: /Franz Beispiel/ })).toContainText("Vorfahren");
  await fenster.getByRole("combobox").fill("Ignaz");
  await expect(page.getByRole("option", { name: /Ignaz/ }).first()).toBeVisible();
});

test("Ein Kreis aus einer fehlerhaften Datei: Jede Ansicht geht auf, „Lücken und Fehler“ zeigt die Stelle, und er lässt sich lösen", async ({ page, context }) => {
  test.setTimeout(120_000);
  // Franz steht zugleich als Kind seiner Tochter Maria da.
  const ged = readFileSync("tests/fixtures/familie-muster.ged", "utf8").replace(/(0 @I3@ INDI\r?\n)/, "$11 FAMC @F4@\n").replace(/(0 @F4@ FAM\r?\n)/, "$11 CHIL @I3@\n");
  const google = new FalschesGoogle();
  await google.richteEin(context);
  page.setDefaultTimeout(10_000);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles({ name: "kreis.ged", mimeType: "text/plain", buffer: Buffer.from(ged) });
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  const personen = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as { personen: Record<string, { id: string; vorname: string; nachname: string; elternFamilieId?: string }> }).personen);
  const id = (vorname: string) => personen().find((p) => p.vorname === vorname && (vorname !== "Franz" || p.nachname === "Beispiel"))!.id;
  const [franz, maria, friedrich] = [id("Franz"), id("Maria"), id("Friedrich")];
  expect(personen().find((p) => p.id === franz)?.elternFamilieId).toBeTruthy();

  const wege = ["person", "baum", "faecher", "aelteste", "zeitleiste", "buch", "film", "diashow"].flatMap((w) => [maria, friedrich].map((p) => `${w}/${p}`));
  const schaubilder = ["zeitstrahl", "gesichter", "wanderung"].map((art) => `faecher/${friedrich}?art=${art}`);
  for (const weg of [...wege, ...schaubilder, `baum/${franz}?gross=1`, `kette/${friedrich}/${franz}`, `verwandt/${friedrich}/${franz}`, "baum/alle", "poster", "personen", "zahlen", "hoefe", "fotowand", "geburtstage", "karte", "zusammen", ""]) {
    await page.goto(`./#/${weg}`);
    // Hinge die Seite, käme hier keine Antwort.
    expect(await page.evaluate(() => new Promise((ja) => setTimeout(() => ja(true), 60)), undefined), weg).toBe(true);
    await expect(page.getByRole("heading").first(), weg).toBeAttached();
    await expect(page.getByText("Hier ist etwas schiefgegangen"), weg).toHaveCount(0);
  }

  await page.goto("./#/luecken");
  await page.getByRole("button", { name: "Eltern und Kinder vertauscht (1)" }).click();
  await expect(page.getByText(/ist zugleich selbst Vorfahr von/).first()).toBeVisible();
  await pruefeLesbarkeit(page);
  await bild(page, "1-kreis-gemeldet");

  await page.goto(`./#/person/${franz}`);
  await page.getByRole("button", { name: /^Falsch zugeordnet\? .*Karl/ }).first().click();
  const fenster = page.getByRole("dialog");
  await fenster.getByRole("radio", { name: /^Keiner von beiden/ }).check();
  await fenster.getByRole("button", { name: "Speichern" }).click();
  await expect.poll(() => personen().find((p) => p.id === franz)?.elternFamilieId).toBeFalsy();
  await page.goto("./#/luecken");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Eltern und Kinder vertauscht")).toHaveCount(0);
});
