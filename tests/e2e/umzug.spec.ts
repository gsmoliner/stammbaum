import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

const ALT = "https://gsmoliner.github.io/stammbaum/";
const NEU = "https://alois-ahnenbuch.pages.dev/";

/** Liefert den gebauten Stand unter beiden Adressen aus. */
async function beideAdressen(context: BrowserContext) {
  await context.route(/^https:\/\/(gsmoliner\.github\.io|alois-ahnenbuch\.pages\.dev)\//, (route) => {
    const pfad = new URL(route.request().url()).pathname.replace(/^\/stammbaum/, "");
    // Die dauerhafte Anmeldung ist hier nicht eingerichtet.
    if (pfad.startsWith("/api/")) return route.fulfill({ status: 404 });
    return route.fulfill({ path: `dist${pfad === "/" ? "/index.html" : pfad}` });
  });
}

const personenzahl = (page: Page) => page.getByText("31 Personen · 10 Familien");

test("Umzug: ohne eigene Daten gleich weiter, die Seite bleibt erhalten", async ({ page, context }) => {
  await beideAdressen(context);
  await page.goto(`${ALT}#/f/abc123`);
  await expect(page).toHaveURL(`${NEU}#/f/abc123`);
  await page.goto(`${ALT}?hier`);
  await expect(page.getByRole("heading", { level: 1, name: "Willkommen" })).toBeVisible();
  expect(page.url()).toContain(ALT);
  await page.goto(ALT);
  await expect(page).toHaveURL(new RegExp(`^${NEU}`));
});

test("Umzug: zuerst alles in Google Drive, die Prüfliste zieht mit", async ({ page, context }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await beideAdressen(context);

  // Nur in diesem Browser eingelesen, wie vor der ersten Anmeldung.
  await page.goto(`${ALT}?hier`);
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(personenzahl(page)).toBeVisible();
  await page.goto(`${ALT}?hier#/mehr`);
  const anzahl = await page.getByRole("main").getByRole("link", { name: /^Prüfliste/ }).innerText();

  await page.goto(ALT);
  const leiste = page.getByRole("complementary", { name: "Umzug" });
  await expect(leiste).toContainText("noch etwas, das nicht in Google Drive ist");
  expect(page.url()).toContain(ALT);
  await pruefeLesbarkeit(page);
  await leiste.getByRole("button", { name: "In Google Drive speichern" }).click();
  await leiste.getByRole("button", { name: "Zur neuen Adresse" }).click();
  await expect(page).toHaveURL(`${NEU}#/`);
  expect(google.finde("stammbaum.json")).toHaveLength(1);

  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await expect(personenzahl(page)).toBeVisible();
  await page.goto(`${NEU}#/mehr`);
  await expect(page.getByRole("main").getByRole("link", { name: anzahl.trim() })).toBeVisible();

  // Beim nächsten Mal ohne Umweg, und Erledigtes kommt nicht zurück.
  await page.goto(`${ALT}#/personen`);
  await expect(page).toHaveURL(`${NEU}#/personen`);
  await expect(page.getByRole("heading", { level: 1, name: "Alle Personen" })).toBeVisible();
});
