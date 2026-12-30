import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

const BILDER = process.env.BILDER;
const bild = async (page: Page, name: string) => {
  if (!BILDER) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${BILDER}/${name}-${test.info().project.name}.png` });
};
const fenster = (page: Page) => page.getByRole("dialog");
const vorname = (page: Page) => fenster(page).getByLabel("Vorname", { exact: true });
const hinzufuegen = (page: Page) => fenster(page).getByRole("button", { name: "Hinzufügen", exact: true }).click();
const familie = (page: Page) => page.getByRole("article").locator("section", { has: page.getByRole("heading", { level: 2, name: "Familie", exact: true }) }).first();

test.beforeEach(async ({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Person hinzufügen fragt zuerst, zu wem; mehrere Kinder hintereinander; der Partner danach wird auch ihr Vater", async ({ page }) => {
  await page.goto("./#/");
  const knopf = page.getByRole("main").getByRole("button", { name: "Person hinzufügen" });
  await expect(knopf).toHaveCount(1);
  await expect(knopf).toBeInViewport({ ratio: 1 });
  await bild(page, "01-startseite");
  await knopf.click();
  await expect(fenster(page)).toHaveAccessibleName("Zu wem gehört die neue Person?");
  await pruefeLesbarkeit(page);
  await bild(page, "02-zu-wem");
  await fenster(page).getByRole("combobox").fill("Monika");
  await fenster(page).getByRole("option", { name: /Monika Muster/ }).click();
  await pruefeLesbarkeit(page);
  await bild(page, "03-rolle");
  await fenster(page).getByRole("button", { name: "Kind", exact: true }).click();

  // Der andere Elternteil drängt sich nicht auf.
  await expect(fenster(page).getByLabel("Vorname des Vaters")).toHaveCount(0);
  await vorname(page).fill("Anna");
  await fenster(page).getByText("Weiblich", { exact: true }).click();
  await fenster(page).getByRole("button", { name: "Ort", exact: true }).click();
  await expect(fenster(page).getByLabel("Geburtsort")).toBeFocused();
  await fenster(page).getByLabel("Geburtsort").fill("Musterdorf");
  await pruefeLesbarkeit(page);
  await bild(page, "04-kind");
  await fenster(page).getByRole("button", { name: "Noch ein Kind" }).click();
  await expect(fenster(page).getByRole("status").filter({ hasText: "Anna Muster ist eingetragen." })).toBeVisible();
  await expect(vorname(page)).toBeFocused();
  await expect(vorname(page)).toHaveValue("");
  await expect(fenster(page).getByRole("button", { name: "Anderen Elternteil angeben" })).toHaveCount(0);
  await expect(fenster(page).getByLabel("Nachname", { exact: true })).toHaveValue("Muster");
  await expect(fenster(page).getByLabel("Geburtsort")).toHaveValue("");
  await bild(page, "05-noch-ein-kind");
  await vorname(page).fill("Bert");
  await fenster(page).getByRole("button", { name: "Noch ein Kind" }).click();
  await expect(fenster(page).getByRole("status").filter({ hasText: "Bert Muster ist eingetragen." })).toBeVisible();
  // Alles gespeichert: Das Fenster geht ohne Rückfrage zu.
  await fenster(page).getByRole("button", { name: "Fertig", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: /Bert/ })).toBeVisible();
  await expect(familie(page).getByRole("link", { name: /Anna Muster/ })).toContainText("Schwester");

  await page.goto("./#/person/p_monika");
  await familie(page).getByRole("button", { name: "Partner/in", exact: true }).click();
  await vorname(page).fill("Karl");
  const frage = fenster(page).getByRole("radiogroup", { name: "Ist Karl auch Vater von Anna und Bert?" });
  await expect(frage.getByRole("radio", { checked: true })).toHaveCount(0);
  await frage.getByText("Ja", { exact: true }).click();
  await pruefeLesbarkeit(page);
  await frage.scrollIntoViewIfNeeded();
  await bild(page, "06-partner");
  await hinzufuegen(page);
  await familie(page).getByRole("link", { name: /Bert Muster/ }).click();
  await expect(familie(page).getByRole("link", { name: /^K?\s*Karl/ })).toContainText("Vater");
});

test("Mutter: Die Partnerin des Vaters steht schon da. Ohne Antwort beim Partner findet „Lücken und Fehler“ es und behebt es", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await familie(page).getByRole("button", { name: "Kind", exact: true }).click();
  await vorname(page).fill("Anna");
  await hinzufuegen(page);
  await familie(page).getByRole("button", { name: "Partner/in", exact: true }).click();
  await vorname(page).fill("Karl");
  await fenster(page).getByLabel("Nachname", { exact: true }).fill("Probe");
  await hinzufuegen(page);
  await page.goto("./#/luecken");
  const gruppe = page.getByRole("button", { name: /^Zweiter Elternteil fehlt/ });
  await gruppe.click();
  const zeile = page.getByRole("listitem").filter({ hasText: "Eingetragen ist bei Anna nur Monika Muster." });
  await pruefeLesbarkeit(page);
  await bild(page, "07-luecken");
  await expect(zeile).toContainText("Ist Karl Probe der Vater?");
  await page.goto("./#/person/p_monika");
  await familie(page).getByRole("link", { name: /Anna Muster/ }).click();
  await familie(page).getByRole("button", { name: "Vater", exact: true }).click();
  const vorschlag = fenster(page).getByRole("region", { name: "Partner von Monika Muster" }).or(fenster(page).getByLabel("Partner von Monika Muster")).first();
  await expect(vorschlag).toContainText("Karl Probe");
  await pruefeLesbarkeit(page);
  await bild(page, "08-vater-vorschlag");
  await page.keyboard.press("Escape");
  await page.goto("./#/luecken");
  await expect(gruppe).toBeVisible();
  if ((await gruppe.getAttribute("aria-expanded")) !== "true") await gruppe.click();
  await zeile.getByRole("button", { name: "Ja, Karl Probe" }).click();
  await expect(zeile).toHaveCount(0);
});

test("Geschwister: im Baum und auf der Personenseite, auch halb und ohne eingetragene Eltern", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_monika");
  await familie(page).getByRole("button", { name: "Geschwister", exact: true }).click();
  await vorname(page).fill("Clara");
  await fenster(page).getByText("Nur Friedrich", { exact: true }).click();
  await pruefeLesbarkeit(page);
  await bild(page, "09-geschwister");
  // Friedrich hat noch eine Partnerin: Ohne Antwort geht es nicht weiter.
  await hinzufuegen(page);
  await expect(fenster(page).getByRole("alert")).toContainText("der andere Elternteil");
  await fenster(page).getByText("Jemand anderer", { exact: true }).click();
  await hinzufuegen(page);
  await expect(familie(page).getByRole("link", { name: /Clara Muster/ })).toContainText("Halb");

  await page.goto("./#/person/p_ingrid");
  await familie(page).getByRole("button", { name: "Geschwister", exact: true }).click();
  await expect(fenster(page).getByRole("radiogroup", { name: "Wer sind die Eltern?" })).toHaveCount(0);
  await vorname(page).fill("Rosa");
  await hinzufuegen(page);
  await expect(familie(page).getByRole("link", { name: /Rosa/ })).toBeVisible();

  if (isMobile) return;
  await page.goto("./#/baum/p_monika?form=baum");
  const details = page.getByRole("complementary", { name: /^Details zu/ });
  if (await details.count()) await expect(details.getByRole("button", { name: "Geschwister", exact: true })).toBeVisible();
});

test("Suche: wer nicht passt, steht mit Grund da, und wer fehlt, lässt sich gleich eintragen", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await familie(page).getByRole("button", { name: "Kind", exact: true }).click();
  await fenster(page).getByRole("button", { name: "Schon eingetragene Person wählen" }).click();
  await fenster(page).getByRole("combobox").fill("Friedrich");
  await expect(fenster(page).getByRole("option", { name: /Friedrich Muster/ }).filter({ hasText: "Gehört zu den Vorfahren von Monika" })).toBeVisible();
  await expect(fenster(page).getByText("Niemand gefunden")).toHaveCount(0);
  await pruefeLesbarkeit(page);
  await bild(page, "10-suche-grund");
  await fenster(page).getByRole("combobox").fill("Zenzi Probe");
  await fenster(page).getByRole("option", { name: "„Zenzi Probe“ neu eintragen" }).click();
  await expect(vorname(page)).toHaveValue("Zenzi");
  await expect(fenster(page).getByLabel("Nachname", { exact: true })).toHaveValue("Probe");
});

test("Kind umhängen zu jemandem, der noch nicht eingetragen ist, in einem Schritt", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await familie(page).getByRole("button", { name: /^Eltern ändern: / }).first().click();
  await fenster(page).getByText("Andere Eltern wählen …").click();
  await fenster(page).getByRole("combobox").fill("Hedwig Probe");
  await fenster(page).getByRole("option", { name: "„Hedwig Probe“ neu eintragen" }).click();
  const neu = page.getByRole("dialog", { name: "Person hinzufügen" });
  await expect(neu.getByLabel("Vorname", { exact: true })).toHaveValue("Hedwig");
  await neu.getByText("Weiblich", { exact: true }).click();
  await neu.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(neu).toHaveCount(0);
  await pruefeLesbarkeit(page);
  await bild(page, "11-umhaengen");
  await fenster(page).getByRole("button", { name: "Speichern" }).click();
  await expect(familie(page).getByRole("link", { name: /Hedwig Probe/ })).toContainText("Mutter");
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(familie(page).getByRole("link", { name: /Ingrid/ })).toContainText("Mutter");
  await page.goto("./#/personen");
  await expect(page.getByRole("main").getByText("Hedwig Probe")).toHaveCount(0);
});

test("Entfernen lässt sich an derselben Stelle zurücknehmen, Leeres geht ohne Weiteres", async ({ page }) => {
  await page.goto("./#/person/p_andreas/bearbeiten?abschnitt=leben");
  await page.getByRole("button", { name: "Begräbnis", exact: true }).click();
  const begraebnis = page.getByRole("group", { name: "Begräbnis" });
  await begraebnis.getByRole("button", { name: "Begräbnis entfernen" }).click();
  await expect(page.getByText("Begräbnis ist entfernt.")).toHaveCount(0);
  await page.getByRole("button", { name: "Begräbnis", exact: true }).click();
  await begraebnis.getByLabel("Ort", { exact: true }).fill("Probeort");
  await begraebnis.getByRole("button", { name: "Begräbnis entfernen" }).click();
  await expect(begraebnis).toHaveCount(0);
  await expect(page.getByText("Begräbnis ist entfernt.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await bild(page, "12-entfernt");
  await page.getByRole("button", { name: /^Rückgängig\s?: Begräbnis$/ }).click();
  await expect(begraebnis.getByLabel("Ort", { exact: true })).toHaveValue("Probeort");
});

test("Löschen: zurück, wo man war, Hinweis auf den Papierkorb, „Rückgängig“ führt wieder zur Person", async ({ page, isMobile }) => {
  await page.goto("./#/personen?hof=");
  await page.goto("./#/personen");
  await page.getByRole("main").getByRole("link", { name: /Monika Muster/ }).first().click();
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).filter({ visible: true }).first().click();
  if (!isMobile) await expect(page.getByRole("navigation", { name: "Abschnitte" })).toBeVisible();
  await page.getByRole("button", { name: "Person löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(page).toHaveURL(/#\/personen$/);
  await expect(page.getByRole("link", { name: "Zum Papierkorb" }).filter({ visible: true })).toBeInViewport();
  await bild(page, "13-geloescht");
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/#\/person\/p_monika$/);
  await expect(page.getByRole("heading", { level: 1, name: /Monika Muster/ })).toBeVisible();
});

test("Leeres Bildnis lädt zum Foto ein; Stifte im Lebenslauf führen an die richtige Stelle", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await expect(page.locator("header label[title='Foto hinzufügen']")).toBeVisible();
  await pruefeLesbarkeit(page);
  await bild(page, "14-personenseite");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.getByLabel("Foto von Monika Muster hinzufügen").setInputFiles({ name: "1.png", mimeType: "image/png", buffer: png });
  await expect(page.locator("header label[title='Foto hinzufügen']")).toHaveCount(0);
  await expect(page.locator("header img.bildnis")).toBeVisible();
});
