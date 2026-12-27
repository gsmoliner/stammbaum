import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Namensänderung eintragen: Personenkarte, Suche, Buch und Rückgängig", async ({ page }) => {
  await page.goto("./#/person/p_monika/bearbeiten");
  await page.getByRole("button", { name: "Namensänderungen" }).click();
  await page.getByRole("button", { name: "Anderen Namen hinzufügen" }).click();
  const zeile = page.getByRole("group", { name: "Namensänderung 1" });
  await zeile.getByLabel("Anlass").selectOption("Heirat");
  await pruefeLesbarkeit(page);
  // Ohne Namen wird nichts still verworfen.
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("alert")).toHaveText(/neuen Namen eingeben/);
  await zeile.getByLabel("Neuer Nachname").fill("Zwetschkenbaum");
  await zeile.getByLabel("Datum").fill("Mai 1990");
  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Zwetschkenbaum, geb\. / })).toBeVisible();
  await expect(page.getByText("· Heirat · Mai 1990")).toBeVisible();
  await pruefeLesbarkeit(page);
  // Im Stammbaum bleibt der Geburtsname groß.
  await page.goto("./#/baum/p_monika");
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Zwetschkenbaum");
  await page.goto("./#/buch/p_monika?umfang=person");
  await expect(page.getByRole("heading", { level: 3, name: /^Dr\. Monika Zwetschkenbaum, geb\. / })).toBeVisible();
  await page.getByRole("button", { name: "Person suchen", exact: true }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Zwetschkenbaum");
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(page.getByRole("option")).toContainText("später Zwetschkenbaum");
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await page.getByRole("button", { name: "Zwetschkenbaum entfernen" }).click();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Zwetschkenbaum");
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Zwetschkenbaum, geb\. / })).toBeVisible();
});

test("Heirat eintragen fragt nach dem Namen, nimmt nichts an und fragt bei bestehenden Paaren nicht", async ({ page }) => {
  await page.goto("./#/person/p_monika/bearbeiten");
  await page.getByRole("button", { name: "Namensänderungen" }).click();
  // Der Dialog liegt über dem offenen Formular: Dessen Angefangenes darf den neuen Namen nicht wieder löschen.
  await page.getByLabel("Beruf", { exact: true }).fill("Tischlerin");
  await page.getByRole("button", { name: "Familie", exact: true }).click();
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Vorname").fill("Emil");
  await page.getByRole("dialog").getByLabel("Nachname").fill("Beispiel");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("button", { name: "Heirat, Kinder, Notiz" }).last().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel(/danach\?$/)).toHaveCount(0);
  await dialog.getByRole("group", { name: "Heirat" }).getByLabel("Datum").fill("1990");
  const frage = dialog.getByLabel("Wie hieß Monika danach?");
  await expect(frage).toHaveValue("");
  await expect(dialog.getByLabel("Wie hieß Emil danach?")).toHaveValue("");
  await pruefeLesbarkeit(page);
  await frage.selectOption({ label: "Beispiel" });
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("group", { name: "Namensänderung 1" }).getByLabel("Neuer Nachname")).toHaveValue("Beispiel");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Beispiel, geb\. / })).toBeVisible();
  await expect(page.getByText("Tischlerin")).toBeVisible();
  // Emil wurde nicht beantwortet, also steht dort nichts.
  await page.getByRole("link", { name: /Emil Beispiel/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Emil Beispiel", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Heirat, Kinder, Notiz" }).last().click();
  await dialog.getByRole("group", { name: "Heirat" }).getByLabel("Datum").fill("1991");
  await expect(dialog.getByLabel(/danach\?$/)).toHaveCount(0);
});
