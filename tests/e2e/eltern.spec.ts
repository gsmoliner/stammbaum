import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const dialog = (page: Page) => page.getByRole("dialog");
const familie = (page: Page) => page.getByRole("main");
const oeffne = (page: Page) => page.getByRole("button", { name: "Leiblich, adoptiv, Stief- oder Pflegeeltern" }).click();

/** Peter: Die zweite Frau des Vaters ist seine Stiefmutter. */
async function stiefmutter(page: Page) {
  await page.goto("./#/person/p_peter");
  await oeffne(page);
  await dialog(page).getByLabel("Schon eingetragenes Paar").selectOption("f_friedrich2");
  await expect(dialog(page).getByLabel("Ingrid Muster ist")).toHaveValue("stief");
}

test("Stiefmutter eintragen: Personenseite, Baum, ganzer Stammbaum, Schalter", async ({ page, isMobile }) => {
  await stiefmutter(page);
  await pruefeLesbarkeit(page);
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(familie(page).getByRole("link", { name: /Ingrid Muster.*Stiefmutter/ })).toBeVisible();
  await pruefeLesbarkeit(page);

  await page.goto("./#/baum/p_peter");
  await expect(page.getByText("Stiefmutter").first()).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.goto("./#/baum/alle");
  await expect(page.getByText("Stiefmutter").first()).toBeVisible();

  await page.goto("./#/baum/p_peter");
  const schalter = isMobile
    ? page.getByRole("switch", { name: "Stief-, Adoptiv- und Pflegeeltern zeigen" })
    : page.getByRole("button", { name: "Stief-, Adoptiv- und Pflegeeltern zeigen" });
  await schalter.click();
  await expect(page.getByText("Stiefmutter")).toHaveCount(0);
  await expect(familie(page).getByText("Gertrude").first()).toBeVisible();
  // Das Gerät merkt sich die Wahl, die Personenseite zeigt die Angabe trotzdem.
  await page.goto("./#/baum/alle");
  await expect(page.getByText("Friedrich Muster").first()).toBeVisible();
  await expect(page.getByText("Stiefmutter")).toHaveCount(0);
  await page.goto("./#/person/p_peter");
  await expect(page.getByText("Stiefmutter").first()).toBeVisible();
});

test("Adoptiveltern im Baum, leibliche Mutter dazu, danach getauscht und wieder gelöst", async ({ page }) => {
  await page.goto("./#/person/p_thomas");
  await oeffne(page);
  await dialog(page).getByLabel("Friedrich Muster ist").selectOption({ label: "Adoptivvater" });
  await dialog(page).getByLabel("Ingrid Muster ist").selectOption({ label: "Adoptivmutter" });
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("link", { name: /Friedrich Muster.*Adoptivvater/ })).toBeVisible();

  await oeffne(page);
  await dialog(page).getByRole("button", { name: "Weitere Mutter" }).click();
  await expect(dialog(page).getByLabel("Verhältnis zum Kind")).toHaveValue("");
  await pruefeLesbarkeit(page);
  await dialog(page).getByLabel("Vorname").fill("Berta");
  await dialog(page).getByLabel("Nachname").fill("Vorbild");
  await dialog(page).getByRole("button", { name: /hinzufügen|Speichern/i }).last().click();
  await expect(page.getByRole("link", { name: /Berta Vorbild.*Mutter/ })).toBeVisible();

  await oeffne(page);
  await dialog(page).getByRole("radio", { name: /Berta/ }).check();
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Adoptiveltern" })).toBeVisible();

  await oeffne(page);
  await dialog(page).getByRole("button", { name: "Weitere Eltern lösen" }).click();
  await dialog(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { name: "Adoptiveltern" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Berta Vorbild/ }).first()).toBeVisible();
});
