import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Lädt eine Ansicht nicht, steht eine ruhige deutsche Seite da, und Neuladen hilft", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Wie nach einer neuen Version: Der alte Teil der App liegt nicht mehr am Server.
  await page.route("**/assets/Zeitleiste-*.js", (route) => route.abort());
  await page.evaluate(() => void (window.location.hash = "#/zeitleiste"));
  await expect(page.getByRole("heading", { level: 1, name: "Hier ist etwas schiefgegangen" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.unroute("**/assets/Zeitleiste-*.js");
  await page.getByRole("button", { name: "Neu laden" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Zeitleiste von/ })).toBeVisible();
});
