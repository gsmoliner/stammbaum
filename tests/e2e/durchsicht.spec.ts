import { expect, test, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

// Befunde aus der Durchsicht vom 28.12.2026.
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const frage = (page: Page) => page.getByRole("alertdialog");
const rueckgaengig = (page: Page) => page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true });
const aendereNamen = async (page: Page) => {
  await page.goto("./#/person/p_peter/bearbeiten?abschnitt=name");
  await page.getByLabel("Vorname", { exact: true }).fill("Petrus");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(rueckgaengig(page)).toBeVisible();
};

test("Partnerschaft: Ungespeichertes unter „Leben“ überschreibt nicht, was unter „Familie“ gespeichert ist", async ({ page }) => {
  await page.goto("./#/person/p_friedrich/bearbeiten?abschnitt=leben");
  const ingrid = page.getByRole("group", { name: "Partnerschaft mit Ingrid Muster", exact: true });
  await ingrid.getByLabel("Datum der Hochzeit").fill("6.6.1966");
  await oeffneAbschnitt(page, "Familie");
  await page.getByRole("region", { name: "Familie", exact: true }).getByRole("button", { name: /geheiratet 5\. Juni 1965/ }).click();
  const fenster = page.getByRole("dialog");
  await fenster.getByLabel("Ort der Hochzeit").fill("Neudorf");
  await fenster.getByRole("button", { name: "Speichern" }).click();
  await oeffneAbschnitt(page, "Leben");
  await expect(ingrid.getByLabel("Datum der Hochzeit")).toHaveValue("6.6.1966");
  await expect(ingrid.getByLabel("Ort der Hochzeit")).toHaveValue("Neudorf");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("button", { name: /^geheiratet 6\. Juni 1966.*Neudorf/ })).toBeVisible();
});

test("„Abbrechen“ fragt nach wie Kreuz und Esc, leer und nach dem Zurücknehmen nicht", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  const fenster = page.getByRole("dialog");
  const auf = page.getByRole("button", { name: /^(Partner\/in|Weiterer Partner)$/ });
  const abbrechen = fenster.getByRole("button", { name: "Abbrechen" });
  await auf.click();
  await abbrechen.click();
  await expect(fenster).toHaveCount(0);

  await auf.click();
  await fenster.getByLabel("Vorname").fill("Probe");
  await abbrechen.click();
  await frage(page).getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(fenster.getByLabel("Vorname")).toHaveValue("Probe");
  await fenster.getByLabel("Vorname").fill("");
  await abbrechen.click();
  await expect(fenster).toHaveCount(0);

  await auf.click();
  await fenster.getByLabel("Vorname").fill("Probe");
  await abbrechen.click();
  await frage(page).getByRole("button", { name: "Verwerfen" }).click();
  await expect(fenster).toHaveCount(0);
});

test("Schon eingetragene Person mit Angaben zur Hochzeit: Abbrechen und Esc fragen nach", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  const fenster = page.getByRole("dialog");
  await page.getByRole("button", { name: /^(Partner\/in|Weiterer Partner)$/ }).click();
  await fenster.getByRole("button", { name: "Schon eingetragene Person wählen" }).click();
  await fenster.getByRole("combobox").fill("Monika");
  await fenster.getByRole("option", { name: /Monika Muster/ }).click();
  await fenster.getByRole("radio", { name: "Ja" }).check();
  await fenster.getByLabel("Ort der Hochzeit").fill("Neudorf");
  for (const zu of [() => page.keyboard.press("Escape"), () => fenster.getByRole("button", { name: "Abbrechen" }).click()]) {
    await zu();
    await frage(page).getByRole("button", { name: "Weiter bearbeiten" }).click();
    // Beim Ausblenden nähme die Frage das nächste Esc noch selbst entgegen.
    await expect(frage(page)).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await frage(page).getByRole("button", { name: "Hinzufügen" }).click();
  await expect(fenster).toHaveCount(0);
  await expect(page.getByRole("article").getByRole("link", { name: /^Monika/ }).first()).toBeVisible();
});

test("Rückfragen am Handy: der rote Knopf steht unten", async ({ page, isMobile }) => {
  test.skip(!isMobile, "nur am Handy");
  await page.goto("./#/person/p_peter/bearbeiten");
  await page.getByRole("button", { name: "Person löschen" }).click();
  const y = async (name: string) => (await frage(page).getByRole("button", { name, exact: true }).boundingBox())!.y;
  expect(await y("Löschen")).toBeGreaterThan(await y("Abbrechen"));
  await frage(page).getByRole("button", { name: "Abbrechen" }).click();
  await oeffneAbschnitt(page, "Name");
  await page.getByLabel("Vorname", { exact: true }).fill("Petrus");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  expect(await y("Verwerfen")).toBeGreaterThan(await y("Weiter bearbeiten"));
  expect(await y("Weiter bearbeiten")).toBeGreaterThan(await y("Speichern"));
});

test("Große Bäume am Handy: „Rückgängig“ ist zu sehen, daneben tippen schließt das Menü „Ansicht“", async ({ page, isMobile }) => {
  test.skip(!isMobile, "nur am Handy");
  await aendereNamen(page);
  for (const adresse of ["./#/baum/p_friedrich?gross=1", "./#/baum/alle"]) {
    await page.goto(adresse);
    await expect(rueckgaengig(page)).toHaveCount(1);
    // Wirklich obenauf, nicht nur im Dokument.
    await rueckgaengig(page).click({ trial: true });
    await pruefeLesbarkeit(page);
    await page.getByRole("button", { name: "Ansicht", exact: true }).click();
    const menue = (await page.getByRole("dialog", { name: "Ansicht" }).boundingBox())!;
    // Am Rand neben dem Menü, denn es reicht fast bis unten.
    await page.mouse.click(2, menue.y + 100);
    await expect(page.getByRole("dialog", { name: "Ansicht" })).toHaveCount(0);
    await expect(page.getByRole("complementary")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Hinweis schließen" }).filter({ visible: true }).first().click();
  await expect(rueckgaengig(page)).toHaveCount(0);
});

test("„Nur in diesem Browser“ steht am Handy auf „Mehr“ und „Einstellungen“ nur einmal", async ({ browser }, info) => {
  test.skip(info.project.name !== "handy", "nur am Handy");
  const eigener = await browser.newContext(info.project.use);
  await eigener.route(/google/, (anfrage) => anfrage.abort());
  const page = await eigener.newPage();
  await page.goto("./");
  await page.getByRole("button", { name: "Leer beginnen" }).click();
  await expect(page.getByRole("heading", { name: "Hier beginnt dein Stammbaum" })).toBeVisible();
  for (const seite of ["mehr", "einstellungen"]) {
    await page.goto(`./#/${seite}`);
    await expect(page.getByText("Nur in diesem Browser").filter({ visible: true })).toHaveCount(1);
  }
  await eigener.close();
});

test("Im Stammbaum steht „Zurück zu …“ nur einmal, und „Zuletzt besucht“ kommt nach dem Schließen des Hinweises wieder", async ({ page, isMobile }) => {
  test.skip(isMobile, "nur am PC");
  await page.goto("./#/baum/p_friedrich");
  await expect(page.getByRole("heading", { name: "Stammbaum von Friedrich Muster" })).toBeAttached();
  await page.goto("./#/baum/p_peter");
  const weg = page.getByRole("navigation", { name: "Weg" });
  await expect(weg.getByRole("button", { name: "Zurück zum Stammbaum von Friedrich Muster" })).toBeVisible();
  await expect(weg.getByRole("link", { name: "Zurück zu Friedrich Muster" })).toHaveCount(0);

  await aendereNamen(page);
  const spur = weg.getByRole("list", { name: "Zuletzt besucht" });
  await expect(spur).toBeHidden();
  await weg.getByRole("button", { name: "Hinweis schließen" }).click();
  await expect(rueckgaengig(page)).toHaveCount(0);
  await expect(spur).toBeVisible();
});

test("Ganzer Stammbaum am PC: Details von Anfang an, auch nach der Suche; Zurücksetzen bleibt bei der ausgewählten Person", async ({ page, isMobile }) => {
  test.skip(isMobile, "nur am PC");
  await page.goto("./#/baum/alle");
  const details = page.getByRole("complementary", { name: /^Details zu/ });
  await expect(details).toHaveAccessibleName(/Friedrich Muster/);
  const bild = page.getByRole("group", { name: /^Ganzer Stammbaum/ });
  await expect(bild.locator("[data-verfolgt] path").first()).toBeAttached();
  await page.getByRole("button", { name: "Im Baum suchen" }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Ignaz");
  await page.getByRole("dialog").getByRole("option", { name: /Ignaz/ }).click();
  await expect(details).toHaveAccessibleName(/Ignaz/);
  await page.getByRole("button", { name: "Ansicht zurücksetzen" }).click();
  await expect(details).toHaveAccessibleName(/Ignaz/);
  await expect(bild.locator("[data-person]").filter({ hasText: "Ignaz" }).first()).toBeInViewport({ ratio: 0.99 });
});

test("Zeichenerklärung nennt am PC die Pfeile an den Ecken", async ({ page, isMobile }) => {
  test.skip(isMobile, "nur am PC");
  await page.goto("./#/baum/p_peter");
  await page.getByRole("button", { name: "Zeichenerklärung" }).click();
  await expect(page.getByRole("list", { name: "Zeichenerklärung" }).getByText(/hier geht es/).first()).toBeVisible();
});

test("Nur das Begräbnis bekannt: Das Fenster hat auch dafür Felder", async ({ page }) => {
  await page.goto("./#/person/p_anna/bearbeiten?abschnitt=leben");
  await page.getByRole("button", { name: "Tod entfernen" }).click();
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await page.getByRole("button", { name: /^Begraben/ }).click();
  const fenster = page.getByRole("dialog");
  await expect(fenster.getByRole("heading", { name: "Tod und Begräbnis von Anna Beispiel" })).toBeVisible();
  await expect(fenster.getByLabel("Datum des Begräbnisses")).toHaveValue("12.1.1919");
  await pruefeLesbarkeit(page);
  await fenster.getByLabel("Datum des Begräbnisses").fill("13.1.1919");
  await fenster.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("button", { name: /^Begraben.*13\. Jänner 1919/ })).toBeVisible();
});
