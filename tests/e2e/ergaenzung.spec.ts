import { expect, test, type Page } from "@playwright/test";
import { Briefkasten, CODE } from "./briefkasten";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

// Kleinstes gültiges PNG.
const BILD = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

async function beginne(page: Page, google: FalschesGoogle) {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde(/^stammbaum-.*\.ged$/).length).toBe(1);
}

const gespeichert = (google: FalschesGoogle) =>
  JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as { personen: Record<string, { vorname: string; nachname: string; beruf?: string; ausbildung?: string; medienIds: string[] }> };

async function oeffnePerson(page: Page, name: string) {
  await page.goto("./#/");
  await page.getByRole("main").getByRole("combobox").fill(name);
  await page.getByRole("option", { name: new RegExp(name) }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(name) })).toBeVisible();
}

test("Ergänzung: bitten, ohne Anmeldung ausfüllen, prüfen, übernehmen", async ({ page, context, browser }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await beginne(page, google);

  await oeffnePerson(page, "Peter Muster");
  await page.getByRole("link", { name: "Um Ergänzung bitten" }).click();
  await page.getByLabel("Code des Briefkastens").fill("zu-kurz");
  await page.getByRole("button", { name: "Code anzeigen" }).click();
  await expect(page.getByLabel("Code des Briefkastens")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("alert")).toContainText("mindestens 20 Zeichen, eingegeben sind 7");
  await page.getByText("Code vergessen?").click();
  await pruefeLesbarkeit(page);
  await page.getByLabel("Code des Briefkastens").fill("falscher-code-0123456789");
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("alert")).toContainText("passt nicht");
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("heading", { name: "Was gefragt wird" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Der Link ist bereit" })).toBeVisible();
  await pruefeLesbarkeit(page);
  const adresse = await page.getByText(/#\/e\/[\w-]{22}$/).innerText();
  const geheim = adresse.slice(-22);

  // Beim Betreiber liegt weder ein Name noch das Geheimnis aus dem Link.
  const dort = [...kasten.speicher.daten].map(([k, v]) => k + Buffer.from(v.wert).toString("latin1")).join();
  expect(dort).not.toMatch(/Peter|Muster/);
  expect(dort).not.toContain(geheim);

  const fremdes = await browser.newContext(test.info().project.use);
  await kasten.richteEin(fremdes);
  const gast = await fremdes.newPage();
  const fremde: string[] = [];
  gast.on("request", (r) => {
    if (!r.url().startsWith("http://localhost") && !/^(blob|data):/.test(r.url())) fremde.push(r.url());
  });
  await gast.goto(adresse);
  await expect(gast.getByRole("heading", { level: 1, name: "Hallo Peter!" })).toBeVisible();
  await pruefeLesbarkeit(gast);
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("alert")).toContainText("nichts ausgefüllt");
  await gast.getByLabel("Ausbildung").fill("Musterschule");
  await gast.getByRole("button", { name: "Kind eintragen" }).click();
  const kind = gast.getByRole("group", { name: "Kind" });
  await kind.getByLabel("Vorname").fill("Neukind");
  await kind.getByLabel("Geburtsdatum").fill("4.5.2020");
  await gast.getByLabel("Foto dazugeben").setInputFiles({ name: "bild.png", mimeType: "image/png", buffer: BILD });
  await expect(gast.getByRole("img", { name: /^Foto 1/ })).toBeVisible();
  await gast.getByLabel("Möchtest du sonst noch etwas sagen?").fill("Schöne Grüße");
  // Neuladen verliert den Text nicht.
  await gast.reload();
  await expect(gast.getByLabel("Ausbildung")).toHaveValue("Musterschule");
  await gast.getByLabel("Foto dazugeben").setInputFiles({ name: "bild.png", mimeType: "image/png", buffer: BILD });
  await expect(gast.getByRole("img", { name: /^Foto 1/ })).toBeVisible();
  await pruefeLesbarkeit(gast);
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("heading", { level: 1, name: "Vielen Dank!" })).toBeVisible();
  await pruefeLesbarkeit(gast);
  expect(fremde).toEqual([]);

  await page.goto("./#/ergaenzungen");
  await expect(page.getByRole("link", { name: "Antwort zu Peter Muster ansehen" })).toBeVisible();
  // Abgeholt heißt: in Drive, und beim Betreiber ist nichts mehr.
  await expect.poll(() => kasten.speicher.daten.size).toBe(0);
  expect(google.finde(/^ergaenzung-.*\.bin$/)).toHaveLength(1);
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Antwort zu Peter Muster ansehen" }).click();
  await expect(page.getByText("Schöne Grüße")).toBeVisible();
  const ausbildung = page.getByRole("checkbox", { name: /Ausbildung/ });
  await expect(ausbildung).toBeChecked();
  // Ein neues Kind neben vorhandenen könnte doppelt sein und ist daher nicht vorgewählt.
  const neukind = page.getByRole("checkbox", { name: /Neukind/ });
  const vorgewaehlt = await neukind.isChecked();
  if (!vorgewaehlt) await neukind.check();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "3 Angaben übernehmen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Peter Muster/ })).toBeVisible();
  await expect(page.getByText("Musterschule")).toBeVisible();
  await expect.poll(() => Object.values(gespeichert(google).personen).some((p) => p.vorname === "Neukind")).toBe(true);
  expect(Object.values(gespeichert(google).personen).find((p) => p.ausbildung === "Musterschule")?.medienIds.length).toBeGreaterThan(0);

  await page.goto("./#/ergaenzungen");
  await expect(page.getByRole("link", { name: /Peter Muster noch einmal ansehen/ })).toBeVisible();
  await gast.reload();
  await expect(gast.getByRole("heading", { level: 1, name: "Dieser Link gilt nicht mehr" })).toBeVisible();
  await fremdes.close();
});

test("Ergänzung: zurückziehen, und ohne Briefkasten eine klare Meldung", async ({ page, context }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await beginne(page, google);
  await oeffnePerson(page, "Peter Muster");
  await page.getByRole("link", { name: "Um Ergänzung bitten" }).click();
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("alert")).toContainText("noch keinen Briefkasten");

  await kasten.richteEin(context);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Der Link ist bereit" })).toBeVisible();
  const adresse = await page.getByText(/#\/e\/[\w-]{22}$/).innerText();
  await page.getByRole("link", { name: "Alle Bitten ansehen" }).click();
  await page.getByRole("button", { name: "Bitte an Peter Muster zurückziehen" }).click();
  await page.getByRole("button", { name: "Zurückziehen", exact: true }).click();
  await expect.poll(() => kasten.speicher.daten.size).toBe(0);
  await expect(page.getByRole("heading", { name: "Neue Antworten" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Warten auf Antwort" })).toHaveCount(0);
  await page.goto(adresse);
  await expect(page.getByRole("heading", { level: 1, name: "Dieser Link gilt nicht mehr" })).toBeVisible();
});
