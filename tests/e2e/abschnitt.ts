import { expect, type Page } from "@playwright/test";

/** Wechselt beim Bearbeiten den Abschnitt; am Handy geht es über die Liste. */
export async function oeffneAbschnitt(page: Page, name: string) {
  const liste = page.getByRole("navigation", { name: "Abschnitte" });
  const alle = page.getByRole("button", { name: "Alle Abschnitte" });
  await expect(liste.or(alle)).toBeVisible();
  if (await alle.isVisible()) await alle.click();
  await liste.getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
}
