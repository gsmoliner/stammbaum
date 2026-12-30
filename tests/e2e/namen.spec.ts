import { expect, test, type Locator, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Namensänderung eintragen: Personenkarte, Suche, Buch und Rückgängig", async ({ page }) => {
  await page.goto("./#/person/p_monika/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByRole("button", { name: /^(Namensänderung hinzufügen|Weitere Namensänderung)$/ }).click();
  const zeile = page.getByRole("group", { name: "Namensänderung 1" });
  await zeile.getByLabel("Anlass").selectOption("Hochzeit");
  await pruefeLesbarkeit(page);
  // Ohne Namen wird nichts still verworfen.
  await waehle(page.getByRole("combobox", { name: "Hochzeit mit wem?" }), "Weiß ich nicht");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("alert")).toHaveText(/neuen Namen eingeben/);
  await zeile.getByLabel("Neuer Nachname").fill("Zwetschkenbaum");
  await zeile.getByLabel("Datum").fill("Mai 1990");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();

  await expect(page.getByRole("heading", { level: 1, name: /^Dr\. Monika Zwetschkenbaum, geb\. / })).toBeVisible();
  await expect(page.getByText("· Hochzeit · Mai 1990")).toBeVisible();
  await pruefeLesbarkeit(page);
  // Im Stammbaum bleibt der Geburtsname groß.
  await page.goto("./#/baum/p_monika");
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Zwetschkenbaum");
  await page.goto("./#/buch/p_monika?umfang=person");
  await expect(page.getByRole("heading", { level: 3, name: /^Dr\. Monika Zwetschkenbaum, geb\. / })).toBeVisible();
  await page.getByRole("button", { name: "Person suchen", exact: true }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Zwetschkenbaum");
  // Außer ihr nur noch die Zeile zum neu Eintragen.
  await expect(page.getByRole("option")).toHaveCount(2);
  await expect(page.getByRole("option").first()).toContainText("später Zwetschkenbaum");
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Name");
  await page.getByRole("button", { name: "Zwetschkenbaum entfernen" }).click();
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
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
  await page.getByRole("button", { name: "keine Hochzeit eingetragen" }).click();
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
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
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
  await expect(page.getByText("Hochzeit · 1991")).toBeVisible();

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
  await expect(dialog.getByRole("group", { name: /verheiratet\?$/ }).getByRole("radio", { checked: true })).toHaveCount(0);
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
  await expect(page.getByRole("button", { name: "keine Hochzeit eingetragen" })).toHaveCount(0);
});

/** Trägt bei Monika eine Partnerin oder einen Partner ein, ohne die Frage nach der Heirat zu beantworten. */
async function neuerPartner(page: Page, vorname: string, nachname: string) {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: /^(Partner\/in|Weiterer Partner)$/ }).first().click();
  await page.getByRole("dialog").getByLabel("Vorname").fill(vorname);
  await page.getByRole("dialog").getByLabel("Nachname").fill(nachname);
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function neuerName(page: Page, name: string) {
  await page.goto("./#/person/p_monika/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByRole("button", { name: /^(Namensänderung hinzufügen|Weitere Namensänderung)$/ }).click();
  const zeile = page.getByRole("group", { name: "Namensänderung 1" });
  await zeile.getByLabel("Neuer Nachname").fill(name);
  return { zeile, mitWem: zeile.getByRole("combobox", { name: "Hochzeit mit wem?" }), datum: zeile.getByLabel("Datum", { exact: true }) };
}
/** Nur die Einträge des Suchfelds, nicht die der gewöhnlichen Auswahllisten. */
const liste = (page: Page) => page.locator("[data-slot=command-item]");
/** Öffnet die Liste, tippt bei Bedarf und wählt den Eintrag. */
async function waehle(mitWem: Locator, eintrag: string | RegExp, getippt?: string) {
  await mitWem.click();
  if (getippt !== undefined) await mitWem.fill(getippt);
  await liste(mitWem.page()).filter({ hasText: eintrag }).first().click();
  await expect(liste(mitWem.page())).toHaveCount(0);
}
const fertig = (page: Page) => page.getByRole("button", { name: "Speichern und schließen" });

test("Name durch Heirat: der einzige Partner ist vorausgewählt, die Hochzeit kommt mit", async ({ page }) => {
  await neuerPartner(page, "Emil", "Beispiel");
  const { zeile, mitWem, datum } = await neuerName(page, "Beispiel");
  await expect(mitWem).toHaveCount(0);
  await zeile.getByLabel("Anlass").selectOption("Hochzeit");
  await datum.fill("1990");
  await expect(mitWem).toHaveValue("Emil Beispiel");
  await expect(zeile.getByText("Die Hochzeit wird mit eingetragen, mit demselben Datum.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await fertig(page).click();
  await expect(page.getByText("geheiratet 1990")).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Name");
  await expect(mitWem).toHaveValue("Emil Beispiel · geheiratet 1990");
});

test("Name durch Heirat: „Weiß ich nicht“ trägt nur den Namen ein", async ({ page }) => {
  await neuerPartner(page, "Emil", "Beispiel");
  const { zeile, mitWem } = await neuerName(page, "Beispiel");
  await zeile.getByLabel("Anlass").selectOption("Hochzeit");
  await waehle(mitWem, "Weiß ich nicht");
  await fertig(page).click();
  await expect(page.getByRole("button", { name: "keine Hochzeit eingetragen" })).toBeVisible();
});

test("Name durch Heirat: bei mehreren Partnern fragt die App nach und übernimmt das Datum der Hochzeit", async ({ page }) => {
  await neuerPartner(page, "Emil", "Beispiel");
  const erster = await neuerName(page, "Beispiel");
  await erster.zeile.getByLabel("Anlass").selectOption("Hochzeit");
  await erster.datum.fill("1990");
  await fertig(page).click();
  await expect(page.getByText("geheiratet 1990")).toBeVisible();
  await neuerPartner(page, "Karl", "Probe");
  await page.goto("./#/person/p_monika/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByRole("button", { name: /^(Namensänderung hinzufügen|Weitere Namensänderung)$/ }).click();
  const zeile = page.getByRole("group", { name: "Namensänderung 2" });
  const [mitWem, datum] = [zeile.getByRole("combobox", { name: "Hochzeit mit wem?" }), zeile.getByLabel("Datum", { exact: true })];
  await zeile.getByLabel("Neuer Nachname").fill("Probe");
  await zeile.getByLabel("Anlass").selectOption("Hochzeit");
  await expect(mitWem).toHaveValue("");
  await fertig(page).click();
  await expect(page.getByText("Bitte bei „Hochzeit mit wem?“ jemanden aus der Liste wählen.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await waehle(mitWem, /Emil Beispiel.*geheiratet 1990/);
  await expect(datum).toHaveValue("1990");
  await waehle(mitWem, /Karl Probe/);
  await expect(datum).toHaveValue("");
  await datum.fill("2001");
  await fertig(page).click();
  await expect(page.getByText("geheiratet 1990")).toBeVisible();
  await expect(page.getByText("geheiratet 2001")).toBeVisible();
});

test("Name durch Heirat: Wer noch fehlt, kommt gleich mit Namen und Hochzeit dazu", async ({ page }) => {
  const { zeile, mitWem, datum } = await neuerName(page, "Probe");
  await zeile.getByLabel("Anlass").selectOption("Hochzeit");
  await datum.fill("1995");
  await waehle(mitWem, "„Karl Probe“ neu hinzufügen", "Karl Probe");
  await expect(mitWem).toHaveValue("Karl Probe · neu");
  await fertig(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Ja")).toBeChecked();
  await expect(dialog.getByLabel("Datum der Hochzeit")).toHaveValue("1995");
  await expect(dialog.getByLabel("Vorname")).toHaveValue("Karl");
  await expect(dialog.getByLabel("Nachname")).toHaveValue("Probe");
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page).toHaveURL(/#\/person\/p_monika$/);
  await expect(page.getByText("geheiratet 1995")).toBeVisible();
  // Der Name steht schon bei der Person und kommt kein zweites Mal dazu.
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Name");
  await expect(page.getByRole("group", { name: /^Namensänderung/ })).toHaveCount(1);
});

test("Name durch Heirat: jemand aus dem Stammbaum wird mit der Hochzeit zum Partner, Getipptes geht nicht still verloren", async ({ page }) => {
  const { zeile, mitWem, datum } = await neuerName(page, "Beispiel");
  await zeile.getByLabel("Anlass").selectOption("Hochzeit");
  await datum.fill("1995");
  await mitWem.fill("Andr");
  await expect(liste(page).filter({ hasText: "Andreas" }).first()).toBeVisible();
  await pruefeLesbarkeit(page);
  // Nur getippt ist noch niemand gewählt.
  await page.keyboard.press("Escape");
  await expect(liste(page)).toHaveCount(0);
  await expect(mitWem).toHaveValue("Andr");
  await fertig(page).click();
  await expect(page.getByRole("alert")).toContainText("jemanden aus der Liste wählen");
  // Mit der Tastatur: der erste Treffer.
  await mitWem.focus();
  await page.keyboard.press("Enter");
  await expect(mitWem).toHaveValue("Andreas Beispiel");
  await expect(zeile.getByText("Kommt als Partner dazu, die Hochzeit wird mit eingetragen.")).toBeVisible();
  await fertig(page).click();
  await expect(page).toHaveURL(/#\/person\/p_monika$/);
  await expect(page.getByText("geheiratet 1995")).toBeVisible();
  await expect(page.getByRole("link", { name: /Andreas Beispiel/ }).first()).toBeVisible();
});
