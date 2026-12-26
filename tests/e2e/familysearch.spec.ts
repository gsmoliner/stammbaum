import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("FamilySearch: vorausgefüllte Suche in neuem Fenster, nur bei Verstorbenen", async ({ page, context }) => {
  await context.route("https://www.familysearch.org/**", (r) => r.fulfill({ contentType: "text/html", body: "Suche" }));
  await page.goto("./#/person/p_johann");
  const knopf = page.getByRole("link", { name: "Bei FamilySearch suchen" });
  await expect(knopf).toHaveAccessibleDescription(/kostenlosem Konto/);
  await pruefeLesbarkeit(page);
  const [fenster] = await Promise.all([context.waitForEvent("page"), knopf.click()]);
  await fenster.waitForURL(/familysearch\.org/);
  const angaben = new URL(fenster.url()).searchParams;
  expect([angaben.get("q.givenName"), angaben.get("q.surname"), angaben.get("q.anyPlace")]).toEqual(["Johann", "Muster", "Kärnten, Österreich"]);
  await fenster.close();

  // Karl hat Eltern und Ehefrau; das Häkchen gilt für alle Personen und bleibt nach dem Neuladen.
  await page.goto("./#/person/p_karl");
  const wahl = page.getByRole("checkbox", { name: "Eltern und Ehepartner mitsuchen" });
  await expect(wahl).toBeChecked();
  await expect(knopf).toHaveAttribute("href", /fatherGivenName=Johann.*motherGivenName=Theresia.*spouseGivenName=Maria/);
  await pruefeLesbarkeit(page);
  await wahl.uncheck();
  await expect(knopf).not.toHaveAttribute("href", /father|mother|spouse/);
  await page.reload();
  await expect(wahl).not.toBeChecked();
  // Der Mann lebt vielleicht noch: Gertrude wird ohne ihn gesucht.
  await page.goto("./#/person/p_gertrude");
  await expect(knopf).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /mitsuchen/ })).toHaveCount(0);

  await page.goto("./#/person/p_peter");
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await expect(knopf).toHaveCount(0);
  // Die frühere Seite gibt es nicht mehr; ein altes Lesezeichen führt auf die Startseite.
  await page.goto("./#/wikitree/p_johann");
  await expect(page).toHaveURL(/#\/$/);
});
