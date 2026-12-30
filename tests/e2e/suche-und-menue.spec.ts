import { expect, test, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Suche: Rufname steht beim Treffer, bei vielen steht, wie viele es sind, das Kreuz leert das Feld", async ({ page }) => {
  await page.goto("./");
  const feld = await suchfeld(page);
  await feld.fill("Mizzi");
  await expect(page.getByRole("option", { name: "„Mizzi“ neu eintragen" })).toBeVisible();
  await expect(page.getByRole("option")).toHaveCount(2);
  await expect(page.getByRole("option").first()).toContainText("genannt Mizzi");
  await feld.fill("Muster");
  await expect(page.getByRole("option")).toHaveCount(13);
  await expect(page.getByText(/^Die ersten 12 von \d+\./)).toBeInViewport({ ratio: 1 });
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Suche leeren" }).click();
  await expect(feld).toHaveValue("");
  await expect(feld).toBeFocused();
  await expect(page.getByRole("button", { name: "Suche leeren" })).toHaveCount(0);
});

test("Startseite: Treffer schweben über dem Inhalt, Esc und ein Klick daneben schließen sie", async ({ page, isMobile }) => {
  test.skip(isMobile, "Am Handy öffnet die Suche ein Fenster.");
  await page.goto("./");
  const karte = page.getByRole("region", { name: "Stammbaum" });
  const vorher = (await karte.boundingBox())!.y;
  const feld = await suchfeld(page);
  await feld.fill("Muster");
  await expect(page.getByRole("option")).toHaveCount(13);
  expect((await karte.boundingBox())!.y).toBe(vorher);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(feld).toHaveValue("Muster");
  // Zugeklappt wählt die Eingabetaste niemanden aus.
  await page.keyboard.press("Enter");
  await expect(karte).toBeVisible();
  await feld.click();
  await page.getByRole("option", { name: /^Peter Muster/ }).or(page.getByRole("option").first()).first().click();
  await expect(page.getByRole("button", { name: "Suche leeren" })).toHaveCount(0);
  // Beim Zurückgehen ist die Suche noch offen, ein Klick daneben schließt sie.
  await page.goBack();
  await expect(page.getByRole("option")).toHaveCount(13);
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page.getByRole("option")).toHaveCount(0);
});

test("Alle Personen: Nachname und Hof gelten zugleich, „Alle anzeigen“ hebt beide auf", async ({ page }) => {
  await page.goto("./#/person/p_peter/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByLabel("Vulgoname (Hofname)").fill("Hofbauer");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Peter Muster/ })).toBeVisible();
  await page.goto("./#/personen");
  const [name, hof] = [page.getByLabel("Nachname", { exact: true }), page.getByLabel("Vulgoname (Hof)")];
  await name.selectOption("Muster");
  await expect(page.getByRole("link", { name: /Mizzi/ })).toContainText("genannt Mizzi");
  await hof.selectOption("Hofbauer");
  await expect(name).toHaveValue("Muster");
  await expect(page.getByText("1 Person", { exact: true })).toBeVisible();
  // Angeboten wird nur, was zusammenpasst.
  await expect(name.getByRole("option")).toHaveText(["Alle Nachnamen", "Muster (1)"]);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Alle anzeigen" }).click();
  await expect(name).toHaveValue("");
  await expect(hof).toHaveValue("");
});

const aktiv = (page: Page) => page.getByRole("navigation", { name: "Hauptmenü" }).filter({ visible: true }).locator('[aria-current="page"]');

test("Menü: auf jeder Unterseite ist genau ein Punkt hervorgehoben", async ({ page, isMobile }) => {
  for (const [adresse, pc, handy] of [
    ["/", "Startseite", "Start"], ["/baum/alle", "Stammbaum", "Baum"], ["/poster", "Stammbaum", "Baum"], ["/personen", "Alle Personen", "Personen"],
    ["/person/p_peter", "Alle Personen", "Personen"], ["/aelteste/p_peter", "Alle Personen", "Personen"], ["/vorlesen/p_peter", "Alle Personen", "Personen"],
    ["/orte", "Karte der Orte", "Mehr"], ["/vulgonamen", "Höfe", "Mehr"], ["/hof/Hofbauer", "Höfe", "Mehr"], ["/mehr", undefined, "Mehr"],
    ["/faecher/p_peter", "Schaubilder", "Mehr"], ["/anzeige", "Einstellungen", "Mehr"], ["/einstellungen", "Einstellungen", "Mehr"],
  ]) {
    await page.goto(`./#${adresse}`);
    const erwartet = isMobile ? handy : pc;
    if (erwartet) await expect(aktiv(page), adresse).toHaveText([erwartet]);
  }
});

test("Einstellungen: ein Link springt gleich zum richtigen Abschnitt", async ({ page }) => {
  await page.goto("./#/person/p_peter/bearbeiten");
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Peter Muster/ })).toBeVisible();
  await page.goto("./#/verlauf");
  await page.getByRole("main").getByRole("link", { name: "Einstellungen", exact: true }).click();
  // Im Beispiel gibt es kein Google Drive, deshalb die Sicherung auf dem Gerät.
  const abschnitt = page.getByRole("region", { name: "Sicherung auf diesem Gerät" });
  await expect(abschnitt).toBeFocused();
  await expect(abschnitt).toBeInViewport({ ratio: 0.9 });
  await expect(page.getByRole("heading", { level: 1, name: "Einstellungen" })).not.toBeInViewport();
  await pruefeLesbarkeit(page);
});
