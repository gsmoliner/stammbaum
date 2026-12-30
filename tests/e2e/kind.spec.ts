import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const BILDER = process.env.BILDER;
const bild = async (page: Page, name: string) => void (BILDER && (await page.screenshot({ path: `${BILDER}/${name}-${test.info().project.name}.png` })));
const seite = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const eltern = (page: Page) => page.getByRole("main").locator("section").filter({ has: page.getByRole("heading", { name: "Eltern", exact: true }) }).last();
const kindknopf = (page: Page) => page.getByRole("main").getByRole("button", { name: "Kind", exact: true }).last();

test("Kind mit jemand anderem: Mutter gleich mit eintragen, danach „nicht verheiratet“", async ({ page }) => {
  await page.goto("./#/person/p_walter");
  await kindknopf(page).click();
  const fenster = page.getByRole("dialog");
  await expect(fenster.getByRole("radiogroup", { name: "Mit wem hat Walter Beispiel dieses Kind?" })).toBeVisible();
  await expect(fenster.getByRole("radio", { name: "Helga Beispiel" })).toBeChecked();
  await fenster.getByLabel("Vorname", { exact: true }).fill("Nora");
  await bild(page, "1-mit-wem");
  await fenster.getByRole("radio", { name: "Jemand anderer" }).check();
  await expect(fenster.getByText("Nicht bekannt? Lass die Felder leer.")).toBeVisible();
  await fenster.getByLabel("Vorname der Mutter").fill("Carla");
  await fenster.getByLabel("Nachname der Mutter").fill("Neuhaus");
  await expect(fenster.getByRole("radio", { name: "Nein" })).toBeChecked();
  await pruefeLesbarkeit(page);
  await bild(page, "2-jemand-anderer");
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(fenster).toBeHidden();
  await expect(page.getByRole("main").getByText("nicht verheiratet").first()).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: /Nora/ }).first().click();
  await expect(seite(page, /Nora/)).toBeVisible();
  await expect(eltern(page).getByRole("link")).toHaveText([/Walter Beispiel/, /Carla Neuhaus/]);
});

test("Ohne Namen bekommt jedes Kind seine eigene Familie, eine schon eingetragene Person geht auch", async ({ page }) => {
  await page.goto("./#/person/p_walter");
  const fenster = page.getByRole("dialog");
  for (const vorname of ["Anton", "Berta"]) {
    await kindknopf(page).click();
    await fenster.getByLabel("Vorname", { exact: true }).fill(vorname);
    await fenster.getByRole("radio", { name: "Jemand anderer" }).check();
    await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
    await expect(fenster).toBeHidden();
  }
  // Mehrere Möglichkeiten: Zuerst wählen, nichts gilt stillschweigend.
  await kindknopf(page).click();
  await expect(fenster.getByRole("radio", { name: "Noch nicht eingetragen, wie bei Anton" })).toBeVisible();
  await expect(fenster.getByRole("radio").first()).toBeFocused();
  await fenster.getByLabel("Nachname", { exact: true }).fill("");
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(fenster.getByRole("alert")).toHaveText(["Bitte wähle noch, wer der andere Elternteil ist.", "Bitte zumindest einen Vornamen oder Nachnamen eingeben."]);
  await fenster.getByLabel("Vorname", { exact: true }).fill("Cäsar");
  await expect(fenster.getByRole("alert")).toHaveText("Bitte wähle noch, wer der andere Elternteil ist.");
  await pruefeLesbarkeit(page);
  await fenster.getByRole("radio", { name: "Jemand anderer" }).check();
  await fenster.getByRole("button", { name: "Ist schon eingetragen" }).click();
  await page.keyboard.type("Sabine");
  await fenster.getByRole("option", { name: /Sabine/ }).first().click();
  await expect(fenster.getByRole("button", { name: "Andere Person wählen" })).toBeVisible();
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(fenster).toBeHidden();

  await page.getByRole("main").getByRole("link", { name: /Anton/ }).first().click();
  await expect(seite(page, /Anton/)).toBeVisible();
  await page.getByRole("button", { name: "Mutter", exact: true }).click();
  await expect(fenster).not.toContainText("Gilt auch für");
  await fenster.getByLabel("Vorname", { exact: true }).fill("Dora");
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(eltern(page).getByRole("link")).toHaveCount(2);
  await page.goto("./#/person/p_walter");
  await page.getByRole("main").getByRole("link", { name: /Berta/ }).first().click();
  await expect(seite(page, /Berta/)).toBeVisible();
  await expect(eltern(page).getByRole("link")).toHaveCount(1);
});

test("Eltern ändern: vom Kind und von den Eltern aus umhängen, „Rückgängig“ stellt es wieder her", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await eltern(page).getByRole("button", { name: /^Eltern ändern: / }).click();
  const fenster = page.getByRole("dialog", { name: "Wer sind die Eltern von Monika Muster?" });
  await expect(fenster.getByRole("radio")).toHaveCount(6);
  await expect(fenster.getByRole("button", { name: "Speichern" })).toBeDisabled();
  await fenster.getByRole("radio", { name: /^Nur Friedrich Muster/ }).check();
  await pruefeLesbarkeit(page);
  await bild(page, "3-umhaengen");
  await fenster.getByRole("button", { name: "Speichern" }).click();
  await expect(eltern(page).getByRole("link")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Mutter", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(eltern(page).getByRole("link")).toHaveCount(2);

  await page.goto("./#/person/p_ingrid");
  await page.getByRole("button", { name: /^Falsch zugeordnet\? .*Friedrich/ }).last().click();
  await pruefeLesbarkeit(page);
  await bild(page, "4-von-den-eltern-aus");
  await page.getByRole("button", { name: "Eltern ändern bei Monika Muster" }).click();
  await fenster.getByRole("radio", { name: /Gertrude/ }).check();
  await fenster.getByRole("button", { name: "Speichern" }).click();
  await expect(fenster).toBeHidden();
  await page.goto("./#/person/p_monika");
  await expect(eltern(page).getByRole("link").filter({ hasText: "Gertrude" })).toBeVisible();
});

test("Kind beim falschen Bruder: zu ganz anderen Eltern umhängen", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  const fenster = page.getByRole("dialog", { name: /^Wer sind die Eltern von Andreas/ });
  const oeffne = () => eltern(page).getByRole("button", { name: /^Eltern ändern: / }).click();
  await oeffne();
  await fenster.getByRole("radio", { name: "Andere Eltern wählen …" }).check();
  await expect(fenster.getByRole("button", { name: "Speichern" })).toBeDisabled();
  // Mit einem Partner ist der gleich dabei.
  await fenster.getByRole("combobox").fill("Rudolf");
  await page.getByRole("option", { name: /^Rudolf/ }).first().click();
  await expect(fenster.getByRole("radio", { name: /^Edith/ })).toBeChecked();
  await pruefeLesbarkeit(page);
  await bild(page, "5-andere-eltern");
  await fenster.getByRole("button", { name: "Speichern" }).click();
  await expect(fenster).toBeHidden();
  await expect(eltern(page).getByRole("link")).toHaveText([/Rudolf/, /Edith/]);
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(eltern(page).getByRole("link")).toHaveText([/Walter/, /Helga/]);

  // Bei mehreren Partnern muss man wählen, ganz ohne Partner bleibt es bei einem Elternteil.
  await oeffne();
  await fenster.getByRole("radio", { name: "Andere Eltern wählen …" }).check();
  await fenster.getByRole("combobox").fill("Friedrich");
  await page.getByRole("option", { name: /^Friedrich/ }).first().click();
  await expect(fenster.getByRole("button", { name: "Speichern" })).toBeDisabled();
  await fenster.getByRole("radio", { name: /^Ingrid/ }).check();
  await expect(fenster.getByRole("button", { name: "Speichern" })).toBeEnabled();
  await fenster.getByRole("button", { name: "Andere Person wählen" }).click();
  await fenster.getByRole("combobox").fill("Josef");
  await page.getByRole("option", { name: /^Josef/ }).first().click();
  await expect(fenster).toContainText("Die Mutter kannst du danach bei Andreas eintragen.");
  await fenster.getByRole("button", { name: "Speichern" }).click();
  await expect(eltern(page).getByRole("link")).toHaveText([/Josef/]);
});
