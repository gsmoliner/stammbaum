import { expect, test as basis, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

const test = basis.extend<{ google: FalschesGoogle }>({
  google: async ({ context }, nutze) => {
    const google = new FalschesGoogle();
    await google.richteEin(context);
    await nutze(google);
  },
});

const DATEI = "tests/fixtures/familie-muster.ged";
const titel = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const status = (page: Page, text: string | RegExp) => expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
const inDrive = (google: FalschesGoogle) => {
  const datei = google.finde("stammbaum.json")[0];
  return datei && (JSON.parse(datei.inhalt) as { meta: { titel: string }; personen: Record<string, { vorname: string }> });
};
const vornamen = (google: FalschesGoogle) => Object.values(inDrive(google)?.personen ?? {}).map((p) => p.vorname);

async function beginneMitMuster(page: Page, google: FalschesGoogle) {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await status(page, "Du bist als opa@example.org angemeldet");
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles(DATEI);
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(titel(page, "Unser Stammbaum")).toBeVisible();
  await expect.poll(() => vornamen(google).length).toBe(31);
}

async function neuePerson(page: Page, vorname: string) {
  await page.goto("./#/");
  await page.getByRole("main").getByRole("button", { name: "Person hinzufügen" }).click();
  await page.getByLabel("Vorname").fill(vorname);
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(titel(page, vorname)).toBeVisible();
}

test("anmelden, einlesen, ändern: alles liegt in Drive samt erster Sicherung", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await neuePerson(page, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  expect(google.finde("Stammbaum")).toHaveLength(1);
  expect(google.finde("stammbaum.json")).toHaveLength(1);
  await expect.poll(() => google.finde(/^stammbaum-.*\.(json|ged)$/).length).toBe(2);
  await page.goto("./#/daten");
  await status(page, "Verbunden mit opa@example.org");
  await expect(page.getByRole("button", { name: /^Sicherung vom .* wiederherstellen$/ })).toBeVisible();
  await pruefeLesbarkeit(page);
});

test("zweites Gerät lädt den Stand, Änderungen kommen beim ersten an", async ({ page, google, browser }) => {
  await beginneMitMuster(page, google);
  const zweites = await browser.newContext();
  await google.richteEin(zweites);
  const handy = await zweites.newPage();
  await handy.goto("http://localhost:4173/stammbaum/");
  await handy.getByRole("button", { name: "Mit Google anmelden" }).click();
  await status(handy, "31 Personen · 10 Familien");
  await neuePerson(handy, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  await page.reload();
  await status(page, "32 Personen · 10 Familien");
  await zweites.close();
});

test("abgelaufene Anmeldung: weiterarbeiten, dann wieder verbinden", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  google.gueltig = false;
  await neuePerson(page, "Lena");
  await status(page, "Nur in diesem Browser gespeichert.");
  expect(vornamen(google)).not.toContain("Lena");
  await page.getByRole("button", { name: "Wieder verbinden" }).filter({ visible: true }).first().click();
  await expect.poll(() => vornamen(google)).toContain("Lena");
});

test("ohne Internet bleibt alles erhalten und wird nachgereicht", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  google.netz = false;
  await neuePerson(page, "Lena");
  await status(page, "Google Drive nicht erreichbar.");
  google.netz = true;
  await page.getByRole("button", { name: "Erneut versuchen" }).filter({ visible: true }).first().click();
  await expect.poll(() => vornamen(google)).toContain("Lena");
});

test("andere Fassung in Drive: nichts wird überschrieben, der Nutzer entscheidet", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  const datei = google.finde("stammbaum.json")[0]!;
  const fremd = JSON.parse(datei.inhalt) as { meta: { titel: string } };
  google.aendere(datei.id, JSON.stringify({ ...fremd, meta: { ...fremd.meta, titel: "Von anderswo" } }));
  await neuePerson(page, "Lena");
  const frage = page.getByRole("alertdialog", { name: "In Google Drive liegt eine andere Fassung" });
  await expect(frage).toBeVisible();
  expect(inDrive(google)?.meta.titel).toBe("Von anderswo");
  await frage.getByRole("button", { name: "Andere Fassung laden" }).click();
  await expect(frage).toBeHidden();
  await page.goto("./#/");
  await expect(titel(page, "Von anderswo")).toBeVisible();
  await neuePerson(page, "Berta");
  await expect.poll(() => vornamen(google)).toContain("Berta");
  expect(vornamen(google)).not.toContain("Lena");
});

test("Sicherung wiederherstellen, der jetzige Stand wird vorher gesichert", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await expect.poll(() => google.finde(/^stammbaum-.*\.json$/).length).toBe(1);
  await neuePerson(page, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  await page.goto("./#/daten");
  await page.getByRole("button", { name: /^Sicherung vom .* wiederherstellen$/ }).click();
  await page.getByRole("button", { name: "Wiederherstellen", exact: true }).click();
  await expect.poll(() => vornamen(google)).not.toContain("Lena");
  expect(google.finde(/^stammbaum-.*\.json$/).some((d) => d.inhalt.includes("Lena"))).toBe(true);
  await page.goto("./#/");
  await status(page, "31 Personen · 10 Familien");
});

test("gelöschte Datei: es entsteht kein zweiter Stammbaum", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  google.finde("stammbaum.json")[0]!.trashed = true;
  await page.reload();
  await status(page, "Der Stammbaum liegt nicht mehr in Google Drive.");
  expect(google.finde("stammbaum.json")).toHaveLength(0);
  await expect(titel(page, "Unser Stammbaum")).toBeVisible();
});

test("Freigabe-Test läuft durch", async ({ page, google }) => {
  await page.goto("./#/freigabe-test");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByLabel("E-Mail-Adresse des zweiten Kontos").fill("zwei@example.org");
  await page.getByRole("button", { name: "Testordner anlegen und freigeben" }).click();
  await status(page, "Für zwei@example.org freigegeben");
  await page.getByRole("button", { name: "a) Ordner wählen" }).click();
  await status(page, "Neue Datei im Ordner anlegen");
  await status(page, "Dateien im Ordner sehen: 2 sichtbar");
  await page.getByRole("button", { name: "b) Dateien wählen" }).click();
  await status(page, "Ordner von „test-neu.json“ sichtbar: ja");
  await page.getByRole("button", { name: "Nachsehen" }).click();
  await status(page, "3 Dateien sichtbar, davon 1 vom zweiten Konto angelegt");
  await status(page, "„test-daten.json“ lesen: Änderung vom zweiten Konto ist da");
  await expect(page.getByText("✗")).toHaveCount(0);
  expect(google.finde("test-neu.json")).toHaveLength(1);
  await pruefeLesbarkeit(page);
});
