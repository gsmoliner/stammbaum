import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const kopf = (page: Page, name: string) => page.locator("form h2").getByRole("button", { name, exact: true });
const rueckfrage = (page: Page) => page.getByRole("alertdialog", { name: "Änderungen speichern?" });

test("von der Lebensgeschichte direkt ins Eingabefeld, vom Lebenslauf zum Abschnitt „Leben“", async ({ page }) => {
  await page.goto("./#/person/p_maria");
  await page.getByRole("link", { name: "Lebensgeschichte bearbeiten" }).click();
  const feld = page.getByLabel("Lebensgeschichte", { exact: true });
  await expect(feld).toBeFocused();
  await expect(kopf(page, "Geschichte")).toBeInViewport({ ratio: 1 });
  await page.keyboard.type(" Nachsatz.");
  await expect(feld).toHaveValue(/ Nachsatz\.$/);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText(/ Nachsatz\.$/)).toBeVisible();

  await page.getByRole("link", { name: "Lebenslauf bearbeiten" }).click();
  await expect(kopf(page, "Leben")).toBeFocused();
  await expect(kopf(page, "Leben")).toBeInViewport({ ratio: 1 });

  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Geschichte erzählen" }).click();
  await expect(feld).toBeFocused();
  await expect(feld).toBeInViewport();
});

test("beim Weggehen speichern, auch wenn vorher nur im Fenster gespeichert wurde", async ({ page }) => {
  await page.goto("./#/person/p_andreas/bearbeiten");
  await page.getByRole("button", { name: "Weiteres Ereignis" }).click();
  // Leer ist die neue Zeile noch keine Änderung.
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await page.getByRole("button", { name: "Weiteres Ereignis" }).click();
  await page.getByRole("group", { name: "Wohnort" }).getByLabel("Ort", { exact: true }).fill("Probeort");
  await kopf(page, "Familie").click();
  await page.locator("form").getByRole("link", { name: /Walter/ }).first().click();
  await pruefeLesbarkeit(page);
  await rueckfrage(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Walter/ })).toBeVisible();
  await page.goto("./#/person/p_andreas");
  await expect(page.getByText("Probeort").first()).toBeVisible();

  // Fehlt noch etwas, bleibt man im Formular und sieht, was.
  await page.goto("./#/person/p_andreas/bearbeiten");
  await page.getByLabel("Vorname").fill("");
  await page.getByLabel("Nachname", { exact: true }).fill("");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await rueckfrage(page).getByRole("button", { name: "Speichern" }).click();
  await expect(rueckfrage(page)).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: "Vornamen oder Nachnamen" })).toBeInViewport();
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await rueckfrage(page).getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Andreas/ })).toBeVisible();
});

test("ein Doppelklick zählt einmal, außer beim Blättern", async ({ page, isMobile }) => {
  test.skip(isMobile, "Doppelklicks gibt es nur mit der Maus.");
  await page.goto("./#/");
  await page.getByRole("link", { name: "Alle Personen" }).first().click();
  await page.getByRole("main").getByRole("link", { name: /Andreas/ }).first().click();
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).dblclick();

  await expect(kopf(page, "Fotos")).toHaveAttribute("aria-expanded", "false");
  await kopf(page, "Fotos").dblclick();
  await expect(kopf(page, "Fotos")).toHaveAttribute("aria-expanded", "true");
  const zeilen = await page.locator("form fieldset").count();
  await page.getByRole("button", { name: "Weiteres Ereignis" }).dblclick();
  await expect(page.locator("form fieldset")).toHaveCount(zeilen + 1);

  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page).toHaveURL(/#\/person\/p_andreas$/);
  await page.getByRole("button", { name: "Zurück zu „Alle Personen“" }).dblclick();
  await expect(page).toHaveURL(/#\/personen$/);

  await page.goto("./#/geburtstage");
  const kalender = page.getByRole("heading", { level: 2 }).first();
  await page.getByRole("button", { name: "Nächster Monat" }).click();
  const nachEinem = await kalender.textContent();
  await page.getByRole("button", { name: "Voriger Monat" }).click();
  await page.getByRole("button", { name: "Nächster Monat" }).dblclick();
  await expect(kalender).not.toHaveText(nachEinem!);
});
