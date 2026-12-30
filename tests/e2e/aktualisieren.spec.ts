import { expect, test, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

const neueFassung = (page: Page) =>
  page.route(/\?fassung=/, (r) => r.fulfill({ contentType: "text/html", body: '<script type="module" src="/stammbaum/assets/index-neu.js"></script>' }));
/** Bleibt nach dem Neuladen nicht stehen. */
const markiere = (page: Page) => page.evaluate(() => void Object.assign(window, { alt: true }));
const alteSeite = (page: Page) => page.evaluate(() => "alt" in window);

test("Neue Version: Hinweis erscheint von selbst, der Knopf lädt neu", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.clock.install();
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Gleiche Fassung: kein Hinweis. Vorspringen statt ablaufen lassen: Sonst liefe auch die Frist der Abfrage in Sekunden-
  // bruchteilen ab, und sie bräche ab, bevor die Antwort da ist.
  await Promise.all([page.waitForResponse(/\?fassung=/), page.clock.fastForward(11 * 60_000)]);
  await expect(page.getByText("Neue Version da")).toHaveCount(0);
  await neueFassung(page);
  // Kurz vorher noch etwas getan: Dann bleibt es beim Hinweis.
  await page.clock.fastForward(6 * 60_000);
  await page.keyboard.press("Shift");
  await page.clock.fastForward(5 * 60_000);
  const hinweis = page.getByRole("complementary", { name: "Neue Version" });
  await expect(hinweis).toBeVisible();
  await pruefeLesbarkeit(page);
  await Promise.all([page.waitForEvent("load"), hinweis.getByRole("button", { name: "Aktualisieren" }).click()]);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("Beim Öffnen und in Ruhe lädt die App von selbst neu, aber nicht in Schleife", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.clock.install();
  await neueFassung(page);
  let geladen = 0;
  page.on("load", () => geladen++);
  await page.goto("./");
  await expect.poll(() => geladen).toBe(2);
  // Hier kommt immer wieder die alte Fassung: ein Versuch, dann nur der Hinweis.
  await expect(page.getByRole("complementary", { name: "Neue Version" })).toBeVisible();
  await page.clock.fastForward(30 * 60_000);
  await page.waitForTimeout(500);
  expect(geladen).toBe(2);
  await page.clock.fastForward(31 * 60_000);
  await expect.poll(() => geladen).toBe(3);
});

test("Nie mitten in einer Eingabe: Text, Fenster und Formular halten das Neuladen auf", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.clock.install();
  await page.goto("./#/luecken");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const frage = page.getByRole("textbox").first();
  await frage.fill("Wann war die Hochzeit?");
  await neueFassung(page);
  await markiere(page);
  const warte = async () => {
    await page.clock.fastForward(20 * 60_000);
    await page.waitForTimeout(500);
  };
  await warte();
  await expect(page.getByRole("complementary", { name: "Neue Version" })).toBeVisible();
  expect(await alteSeite(page)).toBe(true);
  await expect(frage).toHaveValue("Wann war die Hochzeit?");
  await frage.fill("");

  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await warte();
  expect(await alteSeite(page)).toBe(true);
  await page.keyboard.press("Escape");

  await page.goto("./#/einstellungen");
  await warte();
  expect(await alteSeite(page)).toBe(true);
  // Zurück auf einer Seite zum Ansehen und in Ruhe klappt es.
  await page.goto("./#/personen");
  await page.clock.fastForward(20 * 60_000);
  // Fällt die Abfrage mitten ins Neuladen, bricht sie ab: dann noch einmal fragen.
  await expect.poll(() => alteSeite(page).catch(() => true)).toBe(false);
});

test("Mit ungesicherten Änderungen wartet die App, bis Google Drive sie hat", async ({ page, context }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.clock.install();
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  google.netz = false;
  await page.goto("./#/einstellungen");
  await page.getByLabel("Titel", { exact: true }).fill("Musters Ahnen");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await page.goto("./#/personen");
  await neueFassung(page);
  await markiere(page);
  await page.clock.fastForward(20 * 60_000);
  await expect(page.getByRole("complementary", { name: "Neue Version" })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await alteSeite(page)).toBe(true);

  google.netz = true;
  await expect.poll(async () => {
    await page.clock.fastForward(31_000);
    return alteSeite(page).catch(() => false);
  }).toBe(false);
  expect(google.finde("stammbaum.json")[0]!.inhalt).toContain("Musters Ahnen");
});

test("Nach dem Wechsel steht kurz „Die App wurde aktualisiert“", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const meldung = page.getByText("Die App wurde aktualisiert");
  await expect(meldung).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("fassung", "/stammbaum/assets/index-alt.js"));
  await page.reload();
  await expect(meldung).toBeInViewport({ ratio: 1 });
  await pruefeLesbarkeit(page);
  await expect(meldung).toHaveCount(0, { timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(meldung).toHaveCount(0);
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
  await page.goto("./#/einstellungen");
  const knopf = page.getByRole("button", { name: "Aktualisieren" }).filter({ visible: true }).first();
  await Promise.all([page.waitForEvent("load"), knopf.click()]);

  google.netz = false;
  await page.goto("./#/einstellungen");
  await page.getByLabel("Titel", { exact: true }).fill("Musters Ahnen");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await page.goto("./#/einstellungen");
  await knopf.click();
  const frage = page.getByRole("alertdialog");
  await expect(frage).toContainText("noch nicht in Google Drive", { timeout: 15_000 });
  // Der Browser fragt nicht noch einmal, und die Änderung ist noch da.
  page.on("dialog", () => { throw new Error("Doppelte Nachfrage"); });
  await Promise.all([page.waitForEvent("load"), frage.getByRole("button", { name: "Aktualisieren" }).click()]);
  await page.goto("./#/einstellungen");
  await expect(page.getByLabel("Titel", { exact: true })).toHaveValue("Musters Ahnen");
});
