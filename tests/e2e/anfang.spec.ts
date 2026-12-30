import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ context }) => context.route(/google/, (anfrage) => anfrage.abort()));

const titel = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const frage = (page: Page, name: string) => expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
const liste = (page: Page) => page.getByRole("region", { name: "Erste Schritte" });

async function beginne(page: Page) {
  await page.goto("./");
  await page.getByRole("button", { name: "Leer beginnen" }).click();
  await expect(titel(page, "Hier beginnt dein Stammbaum")).toBeVisible();
}
async function trage(page: Page, vorname: string, nachname?: string) {
  await page.getByLabel("Vorname").fill(vorname);
  if (nachname) await page.getByLabel("Nachname bei Geburt").fill(nachname);
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByLabel(`${vorname}`, { exact: false }).first()).toBeAttached();
}

test("geführter Anfang bis zu den Großeltern, „Erste Schritte“ und Hinweise", async ({ page, isMobile }) => {
  await beginne(page);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Vornamen oder Nachnamen");
  await page.getByLabel("Vorname").fill("Hanna");
  await page.getByLabel("Nachname bei Geburt").fill("Muster");
  await page.getByText("Weiblich", { exact: true }).click();
  await page.getByLabel("Geburtsdatum").fill("um 1960");
  await page.getByLabel("Wie soll der Stammbaum heißen?").fill("Familie Probe");
  await page.getByRole("button", { name: "Weiter", exact: true }).click();

  await frage(page, "Hast du Partner und Kinder?");
  await page.getByLabel("Vorname").fill("Paul");
  await page.getByLabel("Nachname bei Geburt").fill("Beispiel");
  await expect(page.getByRole("group", { name: /verheiratet\?$/ }).getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByLabel("Ja", { exact: true }).check();
  await page.getByLabel("Datum der Hochzeit").fill("1985");
  await page.getByLabel("Wie hieß Hanna danach?").selectOption({ label: "Beispiel" });
  await pruefeLesbarkeit(page);
  await trage(page, "Paul");
  await page.getByRole("button", { name: "Kind", exact: true }).and(page.locator("[aria-pressed=true]")).waitFor();
  await expect(page.getByLabel("Anderer Elternteil")).toHaveValue(/^f_/);
  await trage(page, "Tom");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Weiter", exact: true }).click();

  await frage(page, "Wer sind deine Eltern?");
  await expect(page.getByLabel("Nachname bei Geburt")).toHaveValue("Muster");
  await trage(page, "Josef");
  // Angefangenes bleibt beim Berichtigen stehen und geht mit „Weiter“ nicht verloren.
  await page.getByLabel("Vorname").fill("Anna");
  await page.getByRole("group", { name: "Sind oder waren Josef und Anna verheiratet?" }).getByLabel("Ja", { exact: true }).check();
  await page.getByRole("link", { name: "Josef Muster bearbeiten" }).click();
  await expect(page).toHaveURL(/bearbeiten$/);
  await page.goBack();
  await expect(page.getByLabel("Vorname")).toHaveValue("Anna");
  await expect(page.getByLabel("Ja", { exact: true })).toBeChecked();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await frage(page, "Hast du Geschwister?");
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await frage(page, "Wer sind deine Großeltern?");
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Großmutter/ })).toHaveCount(2);
  await page.getByRole("button", { name: /Mutter von Anna/ }).click();
  await trage(page, "Rosa");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Fertig" }).click();

  await expect(titel(page, "Familie Probe")).toBeVisible();
  await expect(page.getByText("6 Personen · 3 Familien")).toBeVisible();
  await expect(liste(page)).toContainText("3 von 8 geschafft");
  await pruefeLesbarkeit(page);
  await liste(page).getByRole("checkbox", { name: "Familien-Link verschicken: erledigt" }).check();
  await page.reload();
  await expect(liste(page)).toContainText("4 von 8 geschafft");

  await liste(page).getByRole("button", { name: /^Urkunde oder Sterbebild/ }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Josef");
  await page.getByRole("option", { name: /Josef/ }).first().click();
  await expect(titel(page, "Josef Muster")).toBeVisible();
  await expect(page.getByText("geheiratet", { exact: true })).toBeVisible();
  await expect(page.getByText("Dokument hinzufügen")).toBeInViewport();
  const hinweis = page.getByRole("region", { name: "Kurzer Hinweis" });
  await expect(hinweis).toContainText("1 von 3");
  await pruefeLesbarkeit(page);
  await hinweis.getByRole("button", { name: "Hinweise schließen" }).click();
  await expect(hinweis).toBeHidden();

  await page.goto("./#/baum");
  await expect(hinweis).toContainText(isMobile ? "Tipp auf jemanden" : "Klick auf eine Person");
  await pruefeLesbarkeit(page);
  await hinweis.getByRole("button", { name: "Nächster Hinweis" }).click();
  await hinweis.getByRole("button", { name: "Nächster Hinweis" }).click();
  await hinweis.getByRole("button", { name: "Verstanden" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: /^Stammbaum von Hanna/ })).toBeAttached();
  await expect(hinweis).toBeHidden();

  await page.goto("./#/");
  await liste(page).getByRole("button", { name: "Ausblenden" }).click();
  await expect(liste(page)).toBeHidden();
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Noch einmal zeigen" }).click();
  await expect(liste(page)).toContainText("3 von 8 geschafft");
});

test("aufhören, bevor jemand eingetragen ist, und später weitermachen", async ({ page }) => {
  await beginne(page);
  await page.goto("./#/");
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Mit dir beginnen" }).click();
  await frage(page, "Wer bist du?");
});

test("Begonnenes übersteht Neuladen und wird beim Weggehen noch eingetragen", async ({ page }) => {
  await beginne(page);
  await page.getByLabel("Vorname").fill("Hanna");
  await page.getByRole("link", { name: /^Start(seite)?$/ }).filter({ visible: true }).first().click();
  await expect(page.getByRole("alertdialog", { name: "Eingaben verwerfen?" })).toContainText("Du bist noch nicht eingetragen.");
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await page.getByLabel("Nachname bei Geburt").fill("Muster");
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await frage(page, "Hast du Partner und Kinder?");
  await page.getByLabel("Vorname").fill("Karl");
  await page.reload();
  await expect(page.getByLabel("Vorname")).toHaveValue("Karl");
  await page.getByRole("link", { name: /^Start(seite)?$/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/#\/$/);
  await page.goto("./#/personen");
  await expect(page.getByRole("main").getByRole("link", { name: /Karl/ })).toHaveCount(1);
  // Nur einmal, und das Feld ist danach wieder leer.
  await page.goto("./#/anfang/familie");
  await expect(page.getByLabel("Vorname")).toHaveValue("");
});

test("ein eingelesener Stammbaum zeigt nichts davon von selbst", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
  await expect(liste(page)).toBeHidden();
  await page.goto("./#/baum");
  await expect(page.getByText(/um Verwandte hinzuzufügen/).or(page.getByRole("navigation", { name: "Ansicht" })).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Kurzer Hinweis" })).toBeHidden();
});

test("Höfe: Ohne einen einzigen Hof steht dort, wie einer entsteht", async ({ page }) => {
  await beginne(page);
  await page.goto("./#/hoefe");
  await expect(titel(page, "Höfe")).toBeVisible();
  await expect(page.getByText(/^Hier erscheint jeder Hof/)).toBeVisible();
});
