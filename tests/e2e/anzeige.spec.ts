import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const SEITEN = [
  "", "person/p_maria", "person/p_maria/bearbeiten", "baum/p_friedrich", "baum/p_friedrich?gross=1", "baum/alle", "personen", "verwandt/p_peter/p_rosa",
  "aelteste/p_peter", "faecher/p_peter", "zeitleiste/p_friedrich", "diashow/p_friedrich", "karte", "luecken", "buch", "orte", "verlauf", "teilen", "mehr", "daten", "anzeige",
];
const grund = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// Größte Schrift zugleich mit jedem Farbprofil: Kontrast, Klickflächen und kein seitliches Rollen.
for (const farben of ["warm", "wald", "alpenblau", "weinrot", "lavendel", "foto", "dunkel", "nacht", "kontrast"]) {
  test(`Anzeige ${farben}, sehr groß: alle Seiten lesbar`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
    await page.addInitScript((f) => localStorage.setItem("anzeige", JSON.stringify({ farben: f, groesse: "sehrgross" })), farben);
    for (const seite of SEITEN) {
      await test.step(seite || "Startseite", async () => {
        await page.goto(`./#/${seite}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await pruefeLesbarkeit(page);
      });
    }
  });
}

test("Anzeige: wählen wirkt sofort, bleibt nach dem Neuladen, Druck bleibt hell", async ({ page }) => {
  await page.goto("./#/anzeige");
  const schrift = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(await schrift()).toBe(18);
  const hell = await grund(page);
  await page.getByRole("radio", { name: /^Groß/ }).check();
  await page.getByRole("radio", { name: /^Dunkel/ }).check();
  expect(await schrift()).toBeCloseTo(21.6);
  await expect.poll(() => grund(page)).not.toBe(hell);
  const dunkel = await grund(page);
  await page.reload();
  await expect(page.getByRole("radio", { name: /^Dunkel/ })).toBeChecked();
  expect(await grund(page)).toBe(dunkel);
  await page.emulateMedia({ media: "print" });
  expect(await grund(page)).toBe("rgb(255, 255, 255)");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim())).toBe("#23291f");
  await page.emulateMedia({ media: "screen", colorScheme: "light" });
  await page.getByRole("radio", { name: /^Wie mein Gerät/ }).check();
  await expect.poll(() => grund(page)).toBe(hell);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => grund(page)).toBe(dunkel);
});

test("Datenschutz: ohne Anmeldung lesbar und verlinkt", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem("beispiel"));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Was ist das?" })).toBeVisible();
  await pruefeLesbarkeit(page);
  const fremde: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) fremde.push(r.url());
  });
  await page.getByRole("link", { name: "Datenschutz" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Datenschutz" })).toBeVisible();
  await pruefeLesbarkeit(page);
  expect(fremde).toEqual([]);
  await page.getByRole("link", { name: /Zur App/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Willkommen" })).toBeVisible();
});

test("Altes Foto tönt die Bildnisse, und eine falsch kopierte Adresse wird aufgeräumt", async ({ page }) => {
  await page.goto("./*#/person/p_maria");
  await expect(page.getByRole("heading", { level: 1, name: /Maria/ })).toBeVisible();
  expect(new URL(page.url()).pathname).not.toContain("*");
  expect(page.url()).toContain("#/person/p_maria");
  await page.goto("./#/anzeige");
  await page.getByRole("radio", { name: /^Altes Foto/ }).check();
  const filter = await page.evaluate(() => {
    const bild = document.body.appendChild(Object.assign(new Image(), { className: "bildnis" }));
    return getComputedStyle(bild).filter;
  });
  expect(filter).toBe("sepia(0.55)");
});
