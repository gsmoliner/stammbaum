import { expect, test, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const kopf = (page: Page, name: string) => page.locator("form").getByRole("heading", { level: 2, name, exact: true });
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
  await expect(kopf(page, "Leben")).toBeInViewport({ ratio: 1 });

  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Geschichte erzählen" }).click();
  await expect(feld).toBeFocused();
  await expect(feld).toBeInViewport();
});

test("beim Weggehen speichern, auch wenn vorher nur im Fenster gespeichert wurde", async ({ page }) => {
  await page.goto("./#/person/p_andreas/bearbeiten");
  await oeffneAbschnitt(page, "Leben");
  await page.getByRole("button", { name: "Weiteres Ereignis" }).click();
  // Leer ist die neue Zeile noch keine Änderung.
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Leben");
  await page.getByRole("button", { name: "Weiteres Ereignis" }).click();
  await page.getByRole("group", { name: "Wohnort" }).getByLabel("Ort", { exact: true }).fill("Probeort");
  await oeffneAbschnitt(page, "Familie");
  await page.locator("form").getByRole("link", { name: /Walter/ }).first().click();
  // Erst wenn die Rückfrage da ist, wartet die Prüfung auch ihr Einblenden ab.
  await expect(rueckfrage(page)).toBeVisible();
  await pruefeLesbarkeit(page);
  await rueckfrage(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Walter/ })).toBeVisible();
  await page.goto("./#/person/p_andreas");
  await expect(page.getByText("Probeort").first()).toBeVisible();

  // Fehlt noch etwas, bleibt man im Formular und sieht, was.
  await page.goto("./#/person/p_andreas/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByLabel("Vorname").fill("");
  await page.getByLabel("Nachname", { exact: true }).fill("");
  await oeffneAbschnitt(page, "Fotos");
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

  await oeffneAbschnitt(page, "Leben");
  const zeilen = await page.locator("form fieldset").count();
  await page.getByRole("button", { name: "Weiteres Ereignis" }).dblclick();
  await expect(page.locator("form fieldset")).toHaveCount(zeilen + 1);

  await oeffneAbschnitt(page, "Beruf und Hobby");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page).toHaveURL(/#\/person\/p_andreas$/);
  await page.getByRole("button", { name: "Zurück zu „Alle Personen“" }).dblclick();
  await expect(page).toHaveURL(/#\/personen$/);

  // Aufgeklapptes geht nicht gleich wieder zu.
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Selten gebraucht" }).dblclick();
  await expect(page.getByRole("button", { name: "Selten gebraucht" })).toHaveAttribute("aria-expanded", "true");

  await page.goto("./#/geburtstage");
  const kalender = page.getByRole("heading", { level: 2 }).first();
  await page.getByRole("button", { name: "Nächster Monat" }).click();
  const nachEinem = await kalender.textContent();
  await page.getByRole("button", { name: "Voriger Monat" }).click();
  await page.getByRole("button", { name: "Nächster Monat" }).dblclick();
  await expect(kalender).not.toHaveText(nachEinem!);
});

test("die Liste zeigt, was eingetragen ist; Ereignisse kommen mit einem Knopf dazu und bleiben beim Wechseln stehen", async ({ page }) => {
  await page.goto("./#/person/p_andreas/bearbeiten");
  const liste = page.getByRole("navigation", { name: "Abschnitte" });
  await expect(liste.getByRole("button", { name: "Leben", exact: true })).toHaveAccessibleDescription("Geburt");
  await expect(liste.getByRole("button", { name: "Familie", exact: true })).toHaveAccessibleDescription(/2 Eltern/);
  await expect(liste.getByRole("button", { name: "Kirchenbuch", exact: true })).toHaveAccessibleDescription("Noch leer");
  await pruefeLesbarkeit(page);
  await oeffneAbschnitt(page, "Leben");
  await expect(page.getByRole("group", { name: "Tod", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Taufe", exact: true }).click();
  const taufe = page.getByRole("group", { name: "Taufe" });
  await expect(taufe.getByLabel("Datum")).toBeFocused();
  await expect(page.getByRole("button", { name: "Taufe", exact: true })).toHaveCount(0);
  await page.keyboard.type("1962");
  await pruefeLesbarkeit(page);
  await oeffneAbschnitt(page, "Fotos");
  await expect(page.getByText("Wird sofort gespeichert")).toBeVisible();
  await oeffneAbschnitt(page, "Leben");
  await expect(taufe.getByLabel("Datum")).toHaveValue("1962");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Andreas/ })).toBeVisible();
  await expect(page.getByText("Taufe", { exact: true })).toBeVisible();
});
