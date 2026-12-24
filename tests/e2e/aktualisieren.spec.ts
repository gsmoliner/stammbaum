import { expect, test } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

test("Neue Version: Hinweis erscheint von selbst, der Knopf lädt neu", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.clock.install();
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Gleiche Fassung: kein Hinweis. Vorspringen statt ablaufen lassen: Sonst liefe auch die Frist der Abfrage in Sekunden-
  // bruchteilen ab, und sie bräche ab, bevor die Antwort da ist.
  await Promise.all([page.waitForResponse(/\?fassung=/), page.clock.fastForward(11 * 60_000)]);
  await expect(page.getByText("Neue Version da")).toHaveCount(0);
  await page.route(/\?fassung=/, (r) => r.fulfill({ contentType: "text/html", body: '<script type="module" src="/stammbaum/assets/index-neu.js"></script>' }));
  await page.clock.fastForward(11 * 60_000);
  const hinweis = page.getByRole("complementary", { name: "Neue Version" });
  await expect(hinweis).toBeVisible();
  await pruefeLesbarkeit(page);
  await Promise.all([page.waitForEvent("load"), hinweis.getByRole("button", { name: "Aktualisieren" }).click()]);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(hinweis).toHaveCount(0);
});

test("Aktualisieren holt den neuesten Stand und fragt, wenn etwas nicht gesichert ist", async ({ page, context }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/mehr");
  const knopf = page.getByRole("button", { name: "Aktualisieren" }).filter({ visible: true }).first();
  await Promise.all([page.waitForEvent("load"), knopf.click()]);

  google.netz = false;
  await page.goto("./#/daten");
  await page.getByLabel("Titel", { exact: true }).fill("Musters Ahnen");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await page.goto("./#/mehr");
  await knopf.click();
  const frage = page.getByRole("alertdialog");
  await expect(frage).toContainText("noch nicht in Google Drive", { timeout: 15_000 });
  // Der Browser fragt nicht noch einmal, und die Änderung ist noch da.
  page.on("dialog", () => { throw new Error("Doppelte Nachfrage"); });
  await Promise.all([page.waitForEvent("load"), frage.getByRole("button", { name: "Aktualisieren" }).click()]);
  await page.goto("./#/daten");
  await expect(page.getByLabel("Titel", { exact: true })).toHaveValue("Musters Ahnen");
});
