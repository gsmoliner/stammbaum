import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Fehlt ein Teil, weil eine neue Version online ging, lädt die App einmal von selbst neu", async ({ page }) => {
  let geladen = 0;
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  page.on("load", () => geladen++);
  // Cloudflare antwortet auf alte Dateinamen mit der Startseite.
  await page.route("**/assets/Kette-*.js", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.route(/\?fassung=/, (r) => r.fulfill({ contentType: "text/html", body: '<script type="module" src="/stammbaum/assets/index-neu.js"></script>' }));
  await page.evaluate(() => void (window.location.hash = "#/kette"));
  // Der Fehler bleibt hier auch danach: ein Versuch, dann steht die Seite mit den Knöpfen da.
  await expect(page.getByRole("heading", { level: 1, name: "Hier ist etwas schiefgegangen" })).toBeVisible();
  expect(geladen).toBe(1);
  expect(page.url()).toContain("#/kette");
});

test("Lädt eine Ansicht nicht, steht eine ruhige deutsche Seite da, und Neuladen hilft", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Wie nach einer neuen Version: Der alte Teil der App liegt nicht mehr am Server.
  await page.route("**/assets/Kette-*.js", (route) => route.abort());
  await page.evaluate(() => void (window.location.hash = "#/kette"));
  await expect(page.getByRole("heading", { level: 1, name: "Hier ist etwas schiefgegangen" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.unroute("**/assets/Kette-*.js");
  await page.getByRole("button", { name: "Neu laden" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Händedruck-Kette" })).toBeVisible();
});
