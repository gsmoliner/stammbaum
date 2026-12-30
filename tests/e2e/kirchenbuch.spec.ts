import { expect, test } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Kirchenbuch: Links eintragen, ansehen, entfernen", async ({ page }) => {
  await page.goto("./#/person/p_maria");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const knopf = page.getByRole("link", { name: "Im Kirchenbuch ansehen" });
  await expect(knopf).toHaveCount(0);

  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Kirchenbuch");
  await page.getByRole("button", { name: "Link hinzufügen" }).click();
  const erster = page.getByRole("group", { name: "Kirchenbuch 1" });
  await erster.getByLabel("Bezeichnung").fill("Taufe 1887, Musterdorf");
  await pruefeLesbarkeit(page);
  // Ohne brauchbaren Link wird nichts still verworfen.
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("alert")).toContainText("Internetadresse");
  await erster.getByLabel("Link", { exact: true }).fill("data.matricula-online.eu/de/beispiel/taufbuch-41/?pg=7");
  await page.getByRole("button", { name: "Link hinzufügen" }).click();
  await page.getByRole("group", { name: "Kirchenbuch 2" }).getByLabel("Link", { exact: true }).fill("https://data.matricula-online.eu/de/beispiel/sterbebuch-3/");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();

  await expect(knopf).toHaveCount(2);
  await expect(knopf.first()).toHaveAttribute("href", "https://data.matricula-online.eu/de/beispiel/taufbuch-41/?pg=7");
  await expect(page.getByText("Taufe 1887, Musterdorf")).toBeVisible();
  await pruefeLesbarkeit(page);
  await knopf.first().scrollIntoViewIfNeeded();
  if (process.env.BILDER) await page.screenshot({ path: `${process.env.BILDER}/${test.info().project.name}-ansehen.png` });

  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Kirchenbuch");
  await page.getByRole("button", { name: "Taufe 1887, Musterdorf entfernen" }).click();
  if (process.env.BILDER) await page.screenshot({ path: `${process.env.BILDER}/${test.info().project.name}-bearbeiten.png` });
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(knopf).toHaveCount(1);
});
