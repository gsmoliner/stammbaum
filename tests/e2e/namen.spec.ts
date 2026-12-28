import { expect, test } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Namensänderung eintragen: Personenkarte, Suche, Buch und Rückgängig", async ({ page }) => {
  await page.goto("./#/person/p_monika/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByRole("button", { name: "Anderen Namen hinzufügen" }).click();
  const zeile = page.getByRole("group", { name: "Namensänderung 1" });
  await zeile.getByLabel("Anlass").selectOption("Heirat");
  await pruefeLesbarkeit(page);
  // Ohne Namen wird nichts still verworfen.
  await page.getByRole("button", { name: "Fertig", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(/neuen Namen eingeben/);
  await zeile.getByLabel("Neuer Nachname").fill("Zwetschkenbaum");
  await zeile.getByLabel("Datum").fill("Mai 1990");
  await page.getByRole("button", { name: "Fertig", exact: true }).click();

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
  await oeffneAbschnitt(page, "Name");
  await page.getByRole("button", { name: "Zwetschkenbaum entfernen" }).click();
  await page.getByRole("button", { name: "Fertig", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Zwetschkenbaum");
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Zwetschkenbaum, geb\. / })).toBeVisible();
});

test("Heirat eintragen fragt nach dem Namen, nimmt nichts an und zeigt später, was eingetragen ist", async ({ page }) => {
  await page.goto("./#/person/p_monika/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  // Der Dialog liegt über dem offenen Formular: Dessen Angefangenes darf den neuen Namen nicht wieder löschen.
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischlerin");
  await oeffneAbschnitt(page, "Familie");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Vorname").fill("Emil");
  await page.getByRole("dialog").getByLabel("Nachname").fill("Beispiel");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("button", { name: "keine Heirat eingetragen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel(/danach\?$/)).toHaveCount(0);
  await dialog.getByRole("button", { name: "Verheiratet", exact: true }).click();
  await dialog.getByLabel("Datum der Hochzeit").fill("1990");
  const frage = dialog.getByLabel("Wie hieß Monika danach?");
  await expect(frage).toHaveValue("");
  await expect(dialog.getByLabel("Wie hieß Emil danach?")).toHaveValue("");
  await pruefeLesbarkeit(page);
  await frage.selectOption({ label: "Beispiel" });
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await oeffneAbschnitt(page, "Name");
  await expect(page.getByRole("group", { name: "Namensänderung 1" }).getByLabel("Neuer Nachname")).toHaveValue("Beispiel");
  await page.getByRole("button", { name: "Fertig", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Beispiel, geb\. / })).toBeVisible();
  await expect(page.getByText("Tischlerin")).toBeVisible();
  // Emil wurde nicht beantwortet, also steht dort nichts.
  await page.getByRole("link", { name: /Emil Beispiel/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Emil Beispiel", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "geheiratet 1990" }).click();
  await dialog.getByLabel("Datum der Hochzeit").fill("1991");
  // Der Name steht schon da; das Datum dazu zieht mit, und jeder andere Name lässt sich eintippen.
  await expect(dialog.getByLabel("Wie hieß Monika danach?", { exact: true }).locator("option:checked")).toHaveText("Beispiel");
  await dialog.getByLabel("Wie hieß Monika danach?", { exact: true }).selectOption({ label: "Anderer Name" });
  await dialog.getByLabel("Wie hieß Monika danach? Anderer Name").fill("Beyspiel");
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await page.goto("./#/person/p_monika");
  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Beyspiel, geb\. / })).toBeVisible();
  await expect(page.getByText("Heirat · 1991")).toBeVisible();

  // Wer die Heirat entfernt, entscheidet auch über den Namen.
  await page.getByRole("button", { name: "geheiratet 1991" }).click();
  await dialog.getByRole("button", { name: "Nicht verheiratet" }).click();
  await page.getByRole("alertdialog").getByRole("checkbox", { name: /Monika Beyspiel/ }).check();
  await pruefeLesbarkeit(page);
  await page.getByRole("alertdialog").getByRole("button", { name: "Entfernen" }).click();
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Beyspiel");
});

test("„Verheiratet?“ gleich beim Partner und beim zweiten Elternteil", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Vorname").fill("Emil");
  await dialog.getByLabel("Nachname").fill("Beispiel");
  await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(dialog.getByLabel("Datum der Hochzeit")).toHaveCount(0);
  await dialog.getByRole("group", { name: "Sind oder waren Monika und Emil verheiratet?" }).getByLabel("Ja").check();
  await dialog.getByLabel("Datum der Hochzeit").fill("Mai 1990");
  await dialog.getByLabel("Ort der Hochzeit").fill("Musterstadt");
  await dialog.getByLabel("Wie hieß Monika danach?").selectOption({ label: "Beispiel" });
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Beispiel, geb\. / })).toBeVisible();
  await expect(page.getByText("geheiratet Mai 1990 · Musterstadt")).toBeVisible();
  // Ein Schritt zurück nimmt alles zusammen zurück.
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Beispiel");
  await expect(page.getByRole("link", { name: /Emil Beispiel/ })).toHaveCount(0);

  await page.goto("./#/person/p_johann");
  await page.getByRole("button", { name: "Vater", exact: true }).click();
  await dialog.getByLabel("Vorname").fill("Matthias");
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("button", { name: "Mutter", exact: true }).click();
  // Auch bei jemandem, der schon im Stammbaum steht, kommt die Frage vor dem Eintragen.
  await dialog.getByRole("button", { name: "Schon eingetragene Person wählen" }).click();
  await dialog.getByRole("combobox", { name: "Person suchen" }).fill("Hermine");
  await page.getByRole("option", { name: /Hermine/ }).first().click();
  await dialog.getByRole("group", { name: "Sind oder waren Matthias und Hermine verheiratet?" }).getByLabel("Ja").check();
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByRole("link", { name: /Hermine/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "keine Heirat eingetragen" })).toHaveCount(0);
});

test("Name durch Heirat trägt die Hochzeit mit ein, außer man will es nicht", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Vorname").fill("Emil");
  await page.getByRole("dialog").getByLabel("Nachname").fill("Beispiel");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByRole("button", { name: "keine Heirat eingetragen" })).toBeVisible();
  await page.goto("./#/person/p_monika/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByRole("button", { name: "Anderen Namen hinzufügen" }).click();
  const zeile = page.getByRole("group", { name: "Namensänderung 1" });
  const haken = zeile.getByRole("checkbox", { name: /^Hochzeit mit Emil Beispiel auch eintragen/ });
  await zeile.getByLabel("Neuer Nachname").fill("Beispiel");
  await expect(haken).toHaveCount(0);
  await zeile.getByLabel("Anlass").selectOption("Heirat");
  await zeile.getByLabel("Datum", { exact: true }).fill("1990");
  await expect(haken).toBeChecked();
  await haken.uncheck();
  await expect(haken).not.toBeChecked();
  await haken.check();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Fertig", exact: true }).click();
  await expect(page.getByText("geheiratet 1990")).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Name");
  await expect(zeile).toBeVisible();
  await expect(haken).toHaveCount(0);
});
