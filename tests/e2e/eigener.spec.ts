import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

// Diese Prüfungen laufen ohne Google; die Anmeldung prüft drive.spec.ts.
test.beforeEach(({ context }) => context.route(/google/, (anfrage) => anfrage.abort()));

const DATEI = "tests/fixtures/familie-muster.ged";
const titel = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const gespeichert = (page: Page) => expect(page.getByText("Nur in diesem Browser").filter({ visible: true }).first()).toBeVisible();

/** Gespeicherte Punkte der Prüfliste; dafür gibt es bewusst keine Anzeige „Gespeichert“. */
const offenePunkte = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((fertig) => {
        const anfrage = indexedDB.open("stammbaum");
        anfrage.onsuccess = () => {
          const liste = anfrage.result.transaction("stand").objectStore("stand").get("pruefliste");
          liste.onsuccess = () => {
            anfrage.result.close();
            fertig(liste.result.length);
          };
        };
      }),
  );

async function lies(page: Page, zusatz = "") {
  await page.goto("./");
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  const text = (await readFile(DATEI, "utf8")).replace("0 TRLR", `${zusatz}0 TRLR`);
  await page.getByLabel("Datei").setInputFiles({ name: "muster.ged", mimeType: "", buffer: Buffer.from(text) });
}

/** Ohne den geführten Anfang gleich auf die Startseite. */
async function beginneLeer(page: Page) {
  await page.getByRole("button", { name: "Leer beginnen" }).click();
  await expect(titel(page, "Hier beginnt dein Stammbaum")).toBeVisible();
  await page.goto("./#/");
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
}

test("einlesen mit Vorschau, Prüfliste abhaken, nach dem Neuladen ist alles noch da", async ({ page }) => {
  await page.goto("./");
  await expect(titel(page, "Willkommen")).toBeVisible();
  await pruefeLesbarkeit(page);

  await lies(page, "0 @I99@ INDI\r\n1 NAME Vinzenz /Allein/\r\n1 BIRT\r\n2 DATE 31 FEB 1900\r\n");
  await expect(page.getByRole("heading", { name: "Vorschau" })).toBeVisible();
  await page.getByRole("button", { name: /nicht als Datum erkannt/ }).click();
  await expect(page.getByText("Geburt: „31 FEB 1900“")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByLabel("Name des Stammbaums").fill("Unsere Familie");
  await page.getByRole("button", { name: "32 Personen übernehmen" }).click();
  await expect(titel(page, "Unsere Familie")).toBeVisible();

  await page.reload();
  await expect(titel(page, "Unsere Familie")).toBeVisible();
  await page.goto("./#/pruefliste");
  await page.getByRole("button", { name: /nicht als Datum erkannt/ }).click();
  await pruefeLesbarkeit(page);
  const offen = await offenePunkte(page);
  await page.getByRole("button", { name: "Erledigt" }).click();
  await expect(page.getByRole("button", { name: /nicht als Datum erkannt/ })).toHaveCount(0);
  await expect.poll(() => offenePunkte(page)).toBe(offen - 1);
  await page.reload();
  await expect(titel(page, "Prüfliste")).toBeVisible();
  await expect(page.getByRole("button", { name: /nicht als Datum erkannt/ })).toHaveCount(0);
});

test("beim Einlesen wählen, bei wem der Stammbaum beginnt", async ({ page }) => {
  await lies(page);
  const wahl = page.getByRole("group", { name: "Bei wem soll der Stammbaum beginnen?" });
  await expect(wahl.getByRole("radio", { checked: true })).toHaveCount(1);
  await wahl.getByRole("button", { name: "Andere Person suchen" }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Ignaz");
  await page.keyboard.press("Enter");
  await expect(wahl.getByRole("radio", { name: /Ignaz/ })).toBeChecked();
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
  await page.goto("./#/baum");
  await expect(page.getByRole("heading", { level: 1, name: /^Stammbaum von Ignaz/ })).toBeVisible();
});

test("falsche Datei wird freundlich abgelehnt", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles({ name: "x.ahn", mimeType: "", buffer: Buffer.from("AHNX") });
  await expect(page.getByRole("alert")).toContainText("Endung „.ged“");
});

test("leer beginnen, Person anlegen, neu laden", async ({ page }) => {
  await page.goto("./");
  await beginneLeer(page);
  await page.goto("./#/baum");
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
  await page.getByRole("main").getByRole("button", { name: "Person hinzufügen" }).click();
  await page.getByLabel("Vorname").fill("Lena");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(titel(page, "Lena")).toBeVisible();
  // Absichtlich ohne Warten: Beim Schließen darf nichts verloren gehen.
  await page.reload();
  await expect(titel(page, "Lena")).toBeVisible();
  await page.goto("./#/mehr");
  await gespeichert(page);
});

test("ersetzen fragt nach und lässt sich rückgängig machen", async ({ page }) => {
  await page.goto("./");
  await beginneLeer(page);
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Selten gebraucht" }).click();
  await page.getByRole("link", { name: "Datei einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles(DATEI);
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await page.getByRole("button", { name: "Ersetzen" }).click();
  await expect(page.getByText("31 Personen · 10 Familien")).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByText("0 Personen · 0 Familien")).toBeVisible();
});

test("heruntergeladene Datei entspricht der eingelesenen", async ({ page }) => {
  await lies(page);
  await page.getByLabel("Name des Stammbaums").fill("Familie Muster");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(titel(page, "Familie Muster")).toBeVisible();
  await page.goto("./#/einstellungen");
  const laden = page.waitForEvent("download");
  await page.getByRole("button", { name: "Selten gebraucht" }).click();
  await page.getByRole("button", { name: "Datei herunterladen" }).click();
  const datei = await laden;
  expect(datei.suggestedFilename()).toMatch(/^stammbaum-\d{4}-\d\d-\d\d\.ged$/);
  const ohneVersion = (text: string) => text.replace(/^2 VERS .*$/m, "");
  expect(ohneVersion(await readFile(await datei.path(), "utf8"))).toBe(ohneVersion(await readFile(DATEI, "utf8")));
});

/** Legt in einem Fenster jemanden an, ohne dass das andere davon weiß. */
async function legeAn(fenster: Page, name: string) {
  await fenster.goto("./#/");
  await fenster.getByRole("main").getByRole("button", { name: "Person hinzufügen" }).click();
  const ohne = fenster.getByRole("button", { name: "Ohne Verbindung hinzufügen" });
  await expect(ohne.or(fenster.getByLabel("Vorname"))).toBeVisible();
  if (await ohne.isVisible()) await ohne.click();
  await fenster.getByLabel("Vorname").fill(name);
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(titel(fenster, name)).toBeVisible();
}
/** Playwright hält alle Fenster für aktiv; das Ereignis kommt sonst beim Wechseln vom Browser. */
const wechsleZu = (fenster: Page) => fenster.evaluate(() => void window.dispatchEvent(new Event("focus")));

test("zwei Fenster: nach dem Wechsel steht der neue Stand da, gleichzeitig Eingetragenes bleibt beides", async ({ page, context }) => {
  await page.goto("./");
  await beginneLeer(page);
  const zweites = await context.newPage();
  await zweites.goto("./");
  await expect(titel(zweites, "Unser Ahnenbuch")).toBeVisible();
  // Keines der beiden weiß vom anderen.
  await legeAn(zweites, "Anna");
  await legeAn(page, "Berta");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.goto("./#/personen");
  for (const name of ["Anna", "Berta"]) await expect(page.getByRole("main").getByRole("link", { name: new RegExp(name) }).first()).toBeVisible();
  await zweites.goto("./#/mehr");
  await wechsleZu(zweites);
  await zweites.goto("./#/personen");
  await expect(zweites.getByRole("main").getByRole("link", { name: /Berta/ }).first()).toBeVisible();
  await page.reload();
  for (const name of ["Anna", "Berta"]) await expect(page.getByRole("main").getByRole("link", { name: new RegExp(name) }).first()).toBeVisible();
});

test("zwei Fenster, dieselbe Angabe: Die App fragt, was gilt, und behält alles andere", async ({ page, context }) => {
  await page.goto("./");
  await beginneLeer(page);
  await legeAn(page, "Anna");
  await gespeichert(page);
  const adresse = `${new URL(page.url()).hash}/bearbeiten?abschnitt=beruf`;
  const zweites = await context.newPage();
  for (const fenster of [page, zweites]) {
    await fenster.goto(`./${adresse}`);
    await expect(fenster.getByLabel("Beruf", { exact: true })).toBeVisible();
  }
  await zweites.getByLabel("Beruf", { exact: true }).fill("Müllerin");
  await zweites.getByRole("textbox", { name: "Religion" }).fill("evangelisch");
  await zweites.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(titel(zweites, "Anna")).toBeVisible();
  // Das offene Formular tauscht nichts aus, sonst überschriebe es die andere Angabe still.
  await page.getByLabel("Beruf", { exact: true }).fill("Bäckerin");
  await wechsleZu(page);
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  const frage = page.getByRole("alertdialog", { name: "Was soll gelten?" });
  await expect(frage).toContainText("in zwei Fenstern");
  await pruefeLesbarkeit(page);
  await frage.getByRole("radio", { name: /Aus diesem Fenster/ }).check();
  await frage.getByRole("button", { name: "Übernehmen" }).click();
  await expect(frage).toBeHidden();
  await expect(page.getByText("Bäckerin").first()).toBeVisible();
  await expect(page.getByText("evangelisch").first()).toBeVisible();
  await wechsleZu(zweites);
  await expect(zweites.getByText("Bäckerin").first()).toBeVisible();
});

test("Beispiel ansehen und beenden lässt den eigenen Stammbaum unberührt", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Beispiel ansehen" }).click();
  await expect(titel(page, "Familie Muster")).toBeVisible();
  await page.goto("./#/mehr");
  await page.getByRole("button", { name: "Beispiel beenden" }).filter({ visible: true }).first().click();
  await expect(titel(page, "Willkommen")).toBeVisible();
});

test("zuletzt angesehene Personen schlägt das Suchfeld auch nach dem Neuladen vor", async ({ page }) => {
  await lies(page);
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
  const feld = await suchfeld(page);
  await feld.fill("Ignaz");
  await page.getByRole("option", { name: /Ignaz/ }).first().click();
  await expect(titel(page, "Ignaz Muster")).toBeVisible();
  await gespeichert(page);
  await page.goto("./#/");
  await page.reload();
  await (await suchfeld(page)).click();
  await expect(page.getByRole("option").first()).toContainText("Ignaz Muster");
});
