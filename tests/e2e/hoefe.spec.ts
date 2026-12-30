import { expect, test, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const wer = (page: Page) => page.getByRole("region", { name: "Wer hatte den Hof?" });
const dialog = (page: Page) => page.getByRole("dialog");

test("Höfe: Übersicht, Klick auf ein Band, Lücke eintragen, Vermutetes bestätigen", async ({ page }) => {
  await page.goto("./#/hoefe");
  await expect(page.getByRole("link", { name: /^Lindenhof/ })).toBeVisible();
  await page.getByTitle(/^Karl Muster/).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lindenhof" })).toBeVisible();
  // Der angeklickte Abschnitt ist gewählt und steht daneben im Einzelnen.
  await expect(wer(page).getByRole("button", { name: "Karl Muster", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Karl Muster" }).getByRole("link", { name: "Personenseite" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Verbunden mit" }).getByRole("link", { name: "Mühle" })).toBeVisible();

  await wer(page).getByRole("button", { name: /^Ändern: Leopold Modell/ }).click();
  await pruefeLesbarkeit(page);
  await dialog(page).getByLabel("Wie sicher?").selectOption("Bestätigt");
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await expect(wer(page).getByText("vermutet", { exact: true })).toHaveCount(0);

  await page.goto(`./#/hof/${encodeURIComponent("Mühle")}`);
  await wer(page).getByRole("button", { name: /^Eintragen: Nicht bekannt/ }).click();
  await dialog(page).getByRole("button", { name: "Hinzufügen" }).click();
  await expect(dialog(page).getByRole("alert")).toHaveText(/Person wählen oder einen Namen/);
  await dialog(page).getByLabel("Name").fill("Anton Zwischenwirt");
  await dialog(page).getByLabel("Wie übernommen?").fill("gekauft");
  await dialog(page).getByLabel("Bis").fill("1920");
  await dialog(page).getByRole("button", { name: "Hinzufügen" }).click();
  await expect(dialog(page).getByRole("alert")).toHaveText(/liegt vor/);
  await dialog(page).getByLabel("Bis").fill("1933");
  await dialog(page).getByRole("button", { name: "Hinzufügen" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(wer(page).getByText("Anton Zwischenwirt")).toBeVisible();
  await expect(wer(page).getByText("Nicht bekannt")).toHaveCount(0);
  await pruefeLesbarkeit(page);
});

test("Neuer Vulgoname ergibt einen Hof mit Vorschlägen; umbenennen, löschen, zurückholen", async ({ page }) => {
  for (const id of ["p_walter", "p_georg"]) {
    await page.goto(`./#/person/${id}/bearbeiten?abschnitt=name`);
    await page.getByLabel("Vulgoname (Hofname)").fill("vlg. Lindenhof");
    await expect(page.getByText("Legt einen neuen Hof")).toHaveCount(0);
    await page.getByLabel("Vulgoname (Hofname)").fill("Oberhof");
    await expect(page.getByText("Legt einen neuen Hof „Oberhof“ an.")).toHaveCount(id === "p_walter" ? 1 : 0);
    if (id === "p_walter") await pruefeLesbarkeit(page);
    await page.getByRole("button", { name: "Speichern und schließen" }).click();
    await expect(page.getByRole("link", { name: "Bearbeiten", exact: true }).first()).toBeVisible();
  }
  await page.goto("./#/hof/Oberhof");
  await wer(page).getByRole("button", { name: /^Stimmt so: Georg Beispiel/ }).click();
  await expect(wer(page).getByRole("button", { name: /^Stimmt so/ })).toHaveCount(1);
  await wer(page).getByRole("button", { name: /^Ändern: Walter Beispiel/ }).click();
  await dialog(page).getByRole("button", { name: "Gehört nicht hierher" }).click();
  await expect(wer(page).getByRole("link", { name: "Walter Beispiel" })).toBeVisible();
  await wer(page).getByRole("button", { name: /^Wieder vorschlagen/ }).click();
  await expect(wer(page).getByRole("button", { name: /^Stimmt so: Walter/ })).toBeVisible();

  await page.getByRole("button", { name: "Bearbeiten", exact: true }).click();
  await pruefeLesbarkeit(page);
  await dialog(page).getByLabel("Hofname").fill("Mühle");
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await expect(dialog(page).getByRole("alert")).toHaveText("Einen Hof „Mühle“ gibt es schon.");
  await dialog(page).getByLabel("Hofname").fill("Unterhof");
  await dialog(page).getByLabel("Art").fill("Keusche");
  await dialog(page).getByLabel("Besitz").fill("Drei Joch Wald");
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Unterhof" })).toBeVisible();
  await expect(page.getByText("Drei Joch Wald")).toBeVisible();
  await expect(wer(page).getByRole("button", { name: "Georg Beispiel", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Eingetragenes löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(page.getByText("Drei Joch Wald")).toHaveCount(0);
  await expect(wer(page).getByRole("button", { name: /^Stimmt so/ })).toHaveCount(2);
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).first().click();
  await expect(page.getByText("Drei Joch Wald")).toBeVisible();
});

test("Personenkarte nennt den Hof; was auf der Hofseite geändert wird, steht auch dort", async ({ page }) => {
  await page.goto("./#/person/p_karl");
  const zeile = page.getByRole("definition").filter({ hasText: "den Hof" });
  await expect(zeile).toHaveText("Hatte den Hof Lindenhof, 1928 – 1960, von den Eltern übernommen");
  await zeile.getByRole("link", { name: "Lindenhof" }).click();
  await expect(wer(page).getByRole("button", { name: "Karl Muster", exact: true })).toHaveAttribute("aria-pressed", "true");
  await wer(page).getByRole("button", { name: /^Ändern: Karl Muster/ }).click();
  await dialog(page).getByLabel("Bis").fill("1955");
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await page.getByRole("region", { name: "Karl Muster" }).getByRole("link", { name: "Personenseite" }).click();
  await expect(zeile).toContainText("1928 – 1955");
  await pruefeLesbarkeit(page);
});

test("Beruf mit Jahren und Vermögen bei der Person", async ({ page }) => {
  await page.goto("./#/person/p_karl/bearbeiten?abschnitt=beruf");
  await page.getByLabel("Beruf von").fill("1928");
  await page.getByLabel("Beruf bis").fill("1960");
  await oeffneAbschnitt(page, "Vertrauliches und Gäste");
  await page.getByLabel("Vermögen").fill("Hof und zwei Wiesen");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByText(/1928.*1960/).first()).toBeVisible();
  await expect(page.getByText("Hof und zwei Wiesen")).toBeVisible();
});
