import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const weg = (page: Page) => page.getByRole("list", { name: "Lebensweg" });

test("„Geboren“ im Kopf öffnet Datum und Ort; Rückgängig geht", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_andreas");
  const geboren = weg(page).getByRole("button", { name: /^Geboren/ });
  const stift = geboren.locator("svg").last();
  // Mit der Maus erscheint der Stift erst beim Darüberfahren, am Handy steht er immer da.
  await expect(stift).toHaveCSS("opacity", isMobile ? "1" : "0");
  if (!isMobile) {
    await geboren.hover();
    await expect(stift).toHaveCSS("opacity", "1");
  }
  await geboren.click();
  const dialog = page.getByRole("dialog", { name: /^Geburt von Andreas/ });
  await expect(dialog.getByLabel("Geburtsort")).toHaveValue("Beispielbach");
  await dialog.getByLabel("Geburtsdatum").fill("4.5.1962");
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(geboren).toContainText("4. Mai 1962");
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(geboren).not.toContainText("Mai");
});

test("Fehlt etwas, steht dort „+ Geburtsdatum“ und „+ Geburtsort“", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  const geboren = weg(page).getByRole("button", { name: /^Geboren/ });
  const dialog = page.getByRole("dialog");
  await geboren.click();
  await dialog.getByLabel("Geburtsdatum").fill("");
  await dialog.getByLabel("Geburtsort").fill("");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(geboren).toContainText("+ Geburtsdatum");
  await pruefeLesbarkeit(page);
  await geboren.click();
  await expect(dialog.getByLabel("Geburtsdatum")).toBeFocused();
  await page.keyboard.type("um 1961");
  await page.keyboard.press("Enter");
  await expect(geboren).toContainText("um 1961");
  await expect(geboren).toContainText("+ Geburtsort");
});

test("„Heute“ fragt „Lebt“ oder „Verstorben“, auch ohne Datum, und es geht zurück", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  const dialog = page.getByRole("dialog");
  await weg(page).getByRole("button", { name: /^Heute/ }).click();
  await expect(dialog.getByRole("button", { name: "Lebt" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByLabel("Sterbedatum")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Verstorben" }).click();
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Als verstorben eingetragen").filter({ visible: true }).first()).toBeVisible();
  const gestorben = weg(page).getByRole("button", { name: /^Gestorben/ });
  await expect(gestorben).toContainText("+ Sterbedatum");
  await gestorben.click();
  await dialog.getByLabel("Sterbeort").fill("Musterdorf");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(gestorben).toContainText("Musterdorf");
  // Hier ginge etwas verloren, daher die Rückfrage.
  await gestorben.click();
  await dialog.getByRole("button", { name: "Lebt" }).click();
  await page.getByRole("alertdialog", { name: "Angaben zum Tod entfernen?" }).getByRole("button", { name: "Entfernen" }).click();
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(weg(page).getByRole("button", { name: /^Heute/ })).toBeVisible();
});
