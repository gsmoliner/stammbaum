import { expect, test, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

const BASIS = "http://localhost:4173/stammbaum/";
const titel = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const inhalt = (google: FalschesGoogle) => google.finde("stammbaum.json")[0]?.inhalt ?? "";

async function beginne(page: Page, google: FalschesGoogle) {
  await page.goto(BASIS);
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("fotos-8.json").length).toBe(1);
}

async function neuePerson(page: Page, vorname: string) {
  await page.goto(`${BASIS}#/`);
  await page.getByRole("main").getByRole("button", { name: "Person hinzufügen" }).click();
  await page.getByRole("button", { name: "Ohne Verbindung hinzufügen" }).click();
  await page.getByLabel("Vorname").fill(vorname);
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(titel(page, vorname)).toBeVisible();
}

const foto = (page: Page) =>
  page.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 60, height: 40 });
    c.getContext("2d")!.fillRect(0, 0, 60, 40);
    return c.toDataURL("image/jpeg").split(",")[1]!;
  }).then((d) => ({ name: "Enkelfoto.jpg", mimeType: "image/jpeg", buffer: Buffer.from(d, "base64") }));

test("Einladen, mitbearbeiten, wechseln, ausladen und vom Gerät entfernen", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  const opa = new FalschesGoogle();
  await opa.richteEin(context);
  await beginne(page, opa);
  await page.goto(`${BASIS}#/zusammen`);
  await page.getByRole("link", { name: "Bearbeiter einladen" }).click();
  await page.getByLabel("E-Mail-Adresse des Google-Kontos").fill("enkel");
  await page.getByRole("button", { name: "Einladen" }).click();
  await expect(page.getByRole("alert")).toContainText("ganze E-Mail-Adresse");
  await page.getByLabel("E-Mail-Adresse des Google-Kontos").fill("enkel@example.org");
  await page.getByRole("button", { name: "Einladen" }).click();
  await expect(page.getByRole("heading", { name: /^Eingeladen/ })).toBeVisible();
  await pruefeLesbarkeit(page);
  const adresse = await page.getByText(/#\/gemeinsam\//).innerText();
  // Passwörter und Schlüssel im Ordner gehen Bearbeiter nichts an.
  expect(opa.dateien.filter((d) => d.bearbeiter.length).map((d) => d.name).sort()).toEqual([...Array.from({ length: 8 }, (_, i) => `fotos-${i + 1}.json`), "stammbaum.json"]);

  // Der Enkel hat schon einen eigenen Stammbaum im eigenen Drive.
  const zweiter = await browser.newContext(test.info().project.use);
  const enkel = new FalschesGoogle("enkel@example.org", opa);
  await enkel.richteEin(zweiter);
  const seite = await zweiter.newPage();
  await beginne(seite, enkel);
  await neuePerson(seite, "Testperson");
  await expect.poll(() => inhalt(enkel)).toContain("Testperson");

  await seite.goto(adresse);
  await expect(titel(seite, "Gemeinsam am Stammbaum")).toBeVisible();
  await pruefeLesbarkeit(seite);
  await seite.getByRole("button", { name: "Mit Google anmelden" }).click();
  enkel.hoechstens = 3;
  await seite.getByRole("button", { name: "Dateien auswählen" }).click();
  await expect(seite.getByText("6 Dateien fehlen noch.")).toBeVisible();
  await pruefeLesbarkeit(seite);
  enkel.hoechstens = Infinity;
  await seite.getByRole("button", { name: "Dateien auswählen" }).click();
  await expect(titel(seite, "Unser Ahnenbuch")).toBeVisible();
  await expect(seite.getByText("31 Personen · 10 Familien")).toBeVisible();

  // Was er ändert, liegt beim Eigentümer, samt Foto; sein eigener Stammbaum bleibt unberührt.
  await neuePerson(seite, "Neuling");
  const datei = await foto(seite);
  await seite.getByLabel(/^Foto hinzufügen/).first().setInputFiles(datei);
  await expect.poll(() => inhalt(opa), { timeout: 15_000 }).toContain("Neuling");
  await expect.poll(() => opa.finde(/^fotos-\d/).flatMap((d) => Object.keys((JSON.parse(d.inhalt) as { fotos: object }).fotos)).length, { timeout: 15_000 }).toBe(1);
  await expect.poll(() => enkel.finde("Enkelfoto.jpg").length, { timeout: 15_000 }).toBe(1);
  expect(inhalt(enkel)).not.toContain("Neuling");
  expect(inhalt(opa)).not.toContain("Testperson");
  expect(opa.finde("stammbaum.json")).toHaveLength(1);

  // Beide ändern gleichzeitig: Es kommt beides an.
  await neuePerson(page, "Vom Opa");
  await expect.poll(() => inhalt(opa), { timeout: 15_000 }).toContain("Vom Opa");
  await expect.poll(() => inhalt(opa)).toContain("Neuling");
  await neuePerson(seite, "Noch jemand");
  await expect.poll(() => ["Neuling", "Vom Opa", "Noch jemand"].filter((n) => inhalt(opa).includes(n)).length, { timeout: 15_000 }).toBe(3);

  await seite.goto(`${BASIS}#/einstellungen`);
  await expect(seite.getByText("Geöffnet ist der gemeinsame Stammbaum von opa.")).toBeVisible();
  await expect(seite.getByRole("button", { name: "Verbindung trennen" })).toHaveCount(0);
  await pruefeLesbarkeit(seite);
  await seite.getByRole("button", { name: "Zum eigenen Stammbaum" }).click();
  await expect(seite.getByText("32 Personen · 10 Familien")).toBeVisible();
  await seite.goto(adresse);
  await expect(titel(seite, "Du arbeitest hier schon mit")).toBeVisible();
  await seite.getByRole("button", { name: "Öffnen" }).click();
  await expect(seite.getByText("34 Personen · 10 Familien")).toBeVisible();

  // Ausgeladen: nichts mehr ändern, aber auch nichts verlieren.
  await page.goto(`${BASIS}#/bearbeiter`);
  await page.getByRole("button", { name: "enkel@example.org ausladen" }).click();
  await page.getByRole("button", { name: "Ausladen", exact: true }).click();
  await expect(page.getByText("Noch niemand außer dir.")).toBeVisible();
  expect(opa.dateien.some((d) => d.bearbeiter.length)).toBe(false);
  await seite.reload();
  await expect(seite.getByText("für dich nicht mehr freigegeben").filter({ visible: true }).first()).toBeVisible();

  // Entfernen führt zurück zum eigenen, danach ist auf dem Gerät nichts mehr.
  for (const danach of ["32 Personen · 10 Familien", "Willkommen"]) {
    await seite.goto(`${BASIS}#/einstellungen`);
    await seite.getByRole("button", { name: "Von diesem Gerät entfernen" }).click();
    await pruefeLesbarkeit(seite);
    await seite.getByRole("button", { name: "Entfernen", exact: true }).click();
    await expect(seite.getByText(danach)).toBeVisible();
  }
  expect(inhalt(enkel)).toContain("Testperson");
  await seite.getByRole("button", { name: "Mit Google anmelden" }).click();
  await expect(seite.getByText("32 Personen · 10 Familien")).toBeVisible();
  await zweiter.close();
});

test("Entfernen geht nur, wenn alles in Google Drive liegt", async ({ page, context }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await beginne(page, google);
  await page.goto(`${BASIS}#/einstellungen`);
  const knopf = page.getByRole("button", { name: "Von diesem Gerät entfernen" });
  await expect(knopf).toBeEnabled({ timeout: 15_000 });
  google.netz = false;
  await neuePerson(page, "Ungesichert");
  await page.goto(`${BASIS}#/einstellungen`);
  await expect(knopf).toBeDisabled();
  await expect(page.getByText("Das geht erst, wenn alles in Google Drive gesichert ist.")).toBeVisible();
});
