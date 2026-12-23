import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const SEITEN = {
  Startseite: "./",
  Personenkarte: "./#/person/p_maria",
  "Person ohne Angaben": "./#/person/p_ignaz",
  Bearbeiten: "./#/person/p_maria/bearbeiten",
  Baum: "./#/baum/p_friedrich",
  "Baum mit leeren Feldern": "./#/baum/p_johann",
  "Ganzer Stammbaum": "./#/baum/alle",
  "Alle Personen": "./#/personen",
  Mehr: "./#/mehr",
  Daten: "./#/daten",
};

for (const [name, adresse] of Object.entries(SEITEN)) {
  test(`${name}: keine fremden Server, gut lesbar, kein seitliches Rollen`, async ({ page }) => {
    const fremd: string[] = [];
    const fehler: string[] = [];
    page.on("request", (anfrage) => {
      const url = new URL(anfrage.url());
      if (url.protocol.startsWith("http") && url.hostname !== "localhost") fremd.push(anfrage.url());
    });
    page.on("pageerror", (e) => fehler.push(e.message));

    await page.goto(adresse);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await pruefeLesbarkeit(page);
    expect(fremd).toEqual([]);
    expect(fehler).toEqual([]);
  });
}

async function suche(page: Page, text: string) {
  await page.getByRole("button", { name: /Schnellsuche|Person suchen/ }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("combobox").fill(text);
}

test("Suche verzeiht Tippfehler und führt zur Person", async ({ page }) => {
  await page.goto("./");
  await suche(page, "Freidrich");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
});

test("Bearbeiten: Datum wird gedeutet, gespeichert und lässt sich rückgängig machen", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  const datum = page.getByRole("group", { name: "Geburt" }).getByLabel("Datum");
  await datum.fill("um 1961");
  await expect(page.getByText("Verstanden als „um 1961“")).toBeVisible();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("* um 1961 · Beispielbach")).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByText("* 1962 · Beispielbach")).toBeVisible();
});

test("ungespeicherte Änderungen gehen nicht unbemerkt verloren", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Beruf").fill("Tischler");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("alertdialog", { name: "Änderungen verwerfen?" })).toBeVisible();
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(page.getByLabel("Beruf")).toHaveValue("Tischler");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten" })).toBeVisible();
});

test("Kind hinzufügen, danach löschen und wiederherstellen", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Kind", exact: true }).click();
  await page.getByLabel("Vorname").fill("Lena");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("link", { name: /Lena Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lena Muster" })).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByRole("button", { name: "Person löschen" }).click();
  await page.getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Familie Muster" })).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await suche(page, "Lena");
  await expect(page.getByRole("option", { name: /Lena Muster/ })).toBeVisible();
});

test("Baum: leeres Feld ergänzt den Vater, neue Mitte lässt sich wählen", async ({ page }) => {
  await page.goto("./#/baum/p_johann");
  await page.getByRole("button", { name: "Vater hinzufügen für Johann Muster" }).click();
  await page.getByLabel("Vorname").fill("Matthias");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("button", { name: /^Matthias Muster/ }).click();
  await page.getByRole("button", { name: "In die Mitte stellen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Matthias Muster" })).toBeVisible();
  await page.getByRole("button", { name: "Vergrößern" }).click();
  await page.getByRole("button", { name: "Ansicht zurücksetzen" }).click();
});

test("Alle Personen: nach Nachname filtern, der Filter bleibt beim Zurückgehen", async ({ page }) => {
  await page.goto("./#/personen");
  await expect(page.getByText("31 Personen")).toBeVisible();
  await page.getByLabel("Nachname").selectOption("Muster");
  await expect(page.getByText("31 Personen")).toBeHidden();
  await page.getByRole("link", { name: /Friedrich Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Nachname")).toHaveValue("Muster");
});

test("Ganzer Stammbaum: alle sind da, von dort zum Zweig einer Person", async ({ page }) => {
  await page.goto("./#/baum/alle?person=p_johann");
  const bild = page.getByRole("group", { name: /^Ganzer Stammbaum/ });
  await expect(bild.locator("button[aria-pressed]")).toHaveCount(31);
  await bild.getByRole("button", { name: /^Johann Muster/ }).click();
  await page.getByRole("button", { name: "Nur diesen Zweig zeigen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Johann Muster" })).toBeVisible();
});
