import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const dialog = (page: Page) => page.getByRole("dialog");
const familie = (page: Page) => page.getByRole("main");
const oeffne = (page: Page) => page.getByRole("button", { name: "Art der Elternschaft" }).click();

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
  if (!isMobile) await page.getByRole("button", { name: "Ansicht", exact: true }).click();
  await page.getByRole("switch", { name: "Stief-, Adoptiv- und Pflegeeltern zeigen" }).click();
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
  await expect(dialog(page).getByLabel("Verhältnis zum Kind")).toHaveValue("offen");
  await pruefeLesbarkeit(page);
  await dialog(page).getByLabel("Vorname").fill("Berta");
  await dialog(page).getByLabel("Nachname").fill("Vorbild");
  const hinzu = dialog(page).getByRole("button", { name: "Hinzufügen", exact: true });
  await dialog(page).getByLabel("Verhältnis zum Kind").selectOption({ label: "Leibliche Mutter" });
  await hinzu.click();
  await expect(dialog(page).getByRole("alert")).toHaveText("Bitte wähle noch, wer der Vater dazu ist.");
  await expect(dialog(page).getByRole("alert")).toBeInViewport();
  await dialog(page).getByRole("radio", { name: "Weiß ich nicht" }).first().check();
  await hinzu.click();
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

const eltern = (page: Page) => familie(page).locator("section").filter({ has: page.getByRole("heading", { name: "Eltern", exact: true }) }).last();
const weitere = (page: Page) => familie(page).locator("section").filter({ has: page.getByRole("heading", { name: "Weitere Eltern", exact: true }) }).last();
const bild = (page: Page, name: string) => (process.env.BILDER ? page.screenshot({ path: `${process.env.BILDER}/${name}-${test.info().project.name}.png` }) : undefined);

/** Bei Thomas ist Ingrid die Stiefmutter, die leibliche Mutter kommt über „Weitere Mutter“ dazu. */
async function leiblicheMutter(page: Page, vater: string) {
  await page.goto("./#/person/p_thomas");
  await oeffne(page);
  await dialog(page).getByLabel("Ingrid Muster ist").selectOption("stief");
  await pruefeLesbarkeit(page);
  await bild(page, "1-art-der-elternschaft");
  await dialog(page).getByRole("button", { name: "Weitere Mutter" }).click();
  await dialog(page).getByLabel("Verhältnis zum Kind").selectOption({ label: "Leibliche Mutter" });
  await dialog(page).getByRole("radiogroup", { name: "Wer ist der Vater dazu?" }).getByRole("radio", { name: vater }).check();
  await dialog(page).getByLabel("Vorname").fill("Berta");
  await dialog(page).getByLabel("Nachname").fill("Vorbild");
  await pruefeLesbarkeit(page);
  await bild(page, vater === "Weiß ich nicht" ? "2b-ohne-vater" : "2-weitere-mutter");
  await dialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
}

test("Leibliche Mutter neben der Stiefmutter: steht mit dem Vater im Baum, „Rückgängig“ nimmt es zurück", async ({ page }) => {
  await leiblicheMutter(page, "Friedrich Muster");
  await expect(eltern(page).getByRole("link")).toHaveText([/Friedrich Muster/, /Berta Vorbild/]);
  await expect(weitere(page).getByRole("link")).toHaveText([/Ingrid Muster.*Stiefmutter/]);
  await expect(page.getByText("Im Baum stehen jetzt Friedrich Muster und Berta Vorbild").filter({ visible: true }).first()).toBeVisible();
  await pruefeLesbarkeit(page);
  await bild(page, "3-personenseite");
  await page.goto("./#/baum/p_thomas");
  // Am Handy ist es die Familie mit Links, am Computer der gezeichnete Baum. Der Hinweis oben nennt dieselben Namen.
  const imBaum = page.locator("[data-person]").or(familie(page).getByRole("link"));
  await expect(imBaum.filter({ hasText: "Berta Vorbild", visible: true }).first()).toBeVisible();
  await expect(imBaum.filter({ hasText: "Friedrich Muster", visible: true }).first()).toBeVisible();
  await bild(page, "4-baum");
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).first().click();
  await page.goto("./#/person/p_thomas");
  await expect(eltern(page).getByRole("link")).toHaveText([/Friedrich Muster/, /Ingrid Muster.*Stiefmutter/]);
});

test("Mutter ohne Vater eingetragen: „Weiterer Vater“ bietet den schon eingetragenen an", async ({ page }) => {
  await leiblicheMutter(page, "Weiß ich nicht");
  // Der Vater soll nicht aus dem Baum rutschen, solange nur die Mutter dasteht.
  await expect(eltern(page).getByRole("link")).toHaveText([/Friedrich Muster/, /Ingrid Muster/]);
  await oeffne(page);
  await dialog(page).getByRole("button", { name: "Weiterer Vater" }).click();
  await pruefeLesbarkeit(page);
  await bild(page, "5-vater-nachtragen");
  await dialog(page).getByRole("button", { name: "Diese nehmen: Friedrich Muster" }).click();
  await expect(dialog(page).getByLabel("Verhältnis zum Kind")).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(eltern(page).getByRole("link")).toHaveText([/Friedrich Muster/, /Berta Vorbild/]);
  await expect(weitere(page).getByRole("link")).toHaveText([/Ingrid Muster.*Stiefmutter/]);
});

test("Schon eingetragenes Paar der leiblichen Eltern ist gleich für den Baum gewählt", async ({ page }) => {
  await page.goto("./#/person/p_thomas");
  await oeffne(page);
  await dialog(page).getByLabel("Ingrid Muster ist").selectOption("stief");
  await dialog(page).getByLabel("Schon eingetragenes Paar").selectOption("f_friedrich1");
  await expect(dialog(page).getByLabel("Gertrude Muster ist")).toHaveValue("");
  await expect(dialog(page).getByRole("radio", { name: /Gertrude/ })).toBeChecked();
});

test("Wegweiser: von „Art der Elternschaft“ zum Umhängen, die gewählte Art bleibt", async ({ page }) => {
  await page.goto("./#/person/p_thomas");
  await oeffne(page);
  await dialog(page).getByLabel("Ingrid Muster ist").selectOption("stief");
  await dialog(page).getByRole("button", { name: "Eltern ändern" }).click();
  await expect(page.getByRole("dialog", { name: "Wer sind die Eltern von Thomas Muster?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(eltern(page).getByRole("link", { name: /Ingrid Muster.*Stiefmutter/ })).toBeVisible();
});

test("Weitere Mutter: beginnt bei der ersten Pflichtfrage und meldet alles Fehlende auf einmal", async ({ page }) => {
  await page.goto("./#/person/p_thomas");
  await oeffne(page);
  await dialog(page).getByRole("button", { name: "Weitere Mutter" }).click();
  const art = dialog(page).getByLabel("Verhältnis zum Kind");
  const vater = dialog(page).getByRole("radiogroup", { name: "Wer ist der Vater dazu?" });
  await expect(art).toBeFocused();
  await dialog(page).getByLabel("Nachname").fill("");
  await dialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
  const meldungen = dialog(page).getByRole("alert");
  await expect(meldungen).toHaveText(["Bitte wähle noch das Verhältnis zum Kind.", "Bitte wähle noch, wer der Vater dazu ist.", "Bitte zumindest einen Vornamen oder Nachnamen eingeben."]);
  await expect(art).toHaveAttribute("aria-invalid", "true");
  await expect(vater).toHaveAttribute("aria-invalid", "true");
  await expect(art).toBeFocused();
  await expect(meldungen.first()).toBeInViewport();
  await pruefeLesbarkeit(page);
  await bild(page, "6-alles-auf-einmal");
  // Jede Meldung geht, sobald ihre Frage beantwortet ist.
  await art.selectOption({ label: "Leibliche Mutter" });
  await expect(meldungen).toHaveCount(2);
  await vater.getByRole("radio", { name: "Weiß ich nicht" }).check();
  await dialog(page).getByLabel("Vorname").fill("Berta");
  await expect(meldungen).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
});

test("Vater nachtragen: auch beim Tippen und in der Suche ist der schon eingetragene wählbar", async ({ page }) => {
  await leiblicheMutter(page, "Weiß ich nicht");
  await oeffne(page);
  await dialog(page).getByRole("button", { name: "Weiterer Vater" }).click();
  await dialog(page).getByLabel("Vorname").fill("Friedrich");
  await dialog(page).getByLabel("Nachname").fill("Muster");
  const hinweis = dialog(page).getByRole("region", { name: "Schon im Stammbaum?" });
  await expect(hinweis.getByRole("button", { name: "Diese nehmen: Friedrich Muster" })).toBeVisible();
  await bild(page, "7-diese-nehmen");
  await dialog(page).getByRole("button", { name: "Schon eingetragene Person wählen" }).click();
  await dialog(page).getByLabel("Person suchen").fill("Friedrich");
  await dialog(page).getByRole("option", { name: /Friedrich Muster/ }).first().click();
  await expect(dialog(page).getByLabel("Verhältnis zum Kind")).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(eltern(page).getByRole("link")).toHaveText([/Friedrich Muster/, /Berta Vorbild/]);
  await page.goto("./#/personen");
  await expect(familie(page).getByRole("link", { name: /Friedrich Muster/ })).toHaveCount(1);
});

test("„Nicht verheiratet“ ist eine Antwort: beim zweiten Kind desselben Paares keine Hochzeitsfrage mehr", async ({ page }) => {
  await page.goto("./#/person/p_thomas");
  await oeffne(page);
  await dialog(page).getByLabel("Ingrid Muster ist").selectOption("stief");
  await dialog(page).getByRole("button", { name: "Weitere Mutter" }).click();
  await dialog(page).getByLabel("Verhältnis zum Kind").selectOption({ label: "Leibliche Mutter" });
  await dialog(page).getByRole("radio", { name: "Friedrich Muster" }).check();
  await dialog(page).getByLabel("Vorname").fill("Berta");
  await dialog(page).getByLabel("Nachname").fill("Vorbild");
  await dialog(page).getByRole("group", { name: /verheiratet\?$/ }).getByRole("radio", { name: "Nein" }).check();
  await dialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);

  await page.goto("./#/person/p_monika");
  await oeffne(page);
  await dialog(page).getByLabel("Ingrid Muster ist").selectOption("stief");
  await dialog(page).getByRole("button", { name: "Weitere Mutter" }).click();
  await dialog(page).getByLabel("Verhältnis zum Kind").selectOption({ label: "Leibliche Mutter" });
  await dialog(page).getByRole("radio", { name: "Friedrich Muster" }).check();
  // Diese Antwort gilt dem getippten Namen und darf nicht am schon eingetragenen Paar landen.
  await dialog(page).getByLabel("Vorname").fill("Berta");
  await dialog(page).getByLabel("Nachname").fill("Vorbild");
  const frage = dialog(page).getByRole("group", { name: /verheiratet\?$/ });
  await frage.getByRole("radio", { name: "Ja", exact: true }).check();
  await dialog(page).getByRole("button", { name: "Diese nehmen: Berta Vorbild" }).click();
  await expect(frage).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(eltern(page).getByRole("link")).toHaveText([/Friedrich Muster/, /Berta Vorbild/]);
  await page.goto("./#/person/p_thomas");
  await expect(familie(page).getByRole("button", { name: "nicht verheiratet" }).first()).toBeVisible();
});
