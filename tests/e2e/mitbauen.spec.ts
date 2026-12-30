import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { Briefkasten, CODE } from "./briefkasten";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

const BILDER = process.env.BILDER;
const bild = async (seite: Page, name: string) => void (BILDER && (await seite.screenshot({ path: `${BILDER}/${name}-${test.info().project.name}.png` })));

test("Mitbauen: Gast füllt Lücken im Baum, sieht sie gestrichelt, Eigentümer übernimmt mit einem Klick", async ({ page, context, browser }) => {
  test.setTimeout(60_000);
  const handy = test.info().project.name === "handy";
  // Ignaz ohne Geburtsdatum, damit es auch diese Lücke gibt.
  const ged = readFileSync("tests/fixtures/familie-muster.ged", "utf8").replace(/2 DATE \(angeblich um die Franzosenzeit\)\r?\n/, "");
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles({ name: "muster.ged", mimeType: "text/plain", buffer: Buffer.from(ged) });
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/teilen");
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByLabel("Code des Briefkastens")).toHaveCount(0);
  await page.getByLabel(/^Mindestens/).fill("Haus-Baum-Wiese-12");
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.")).toBeVisible({ timeout: 15_000 });
  const adresse = await page.getByText(/#\/f\/d\d+$/).innerText();

  const fremdes = await browser.newContext(test.info().project.use);
  await google.richteEin(fremdes);
  await kasten.richteEin(fremdes);
  const gast = await fremdes.newPage();
  await gast.goto(adresse);
  await gast.getByLabel("Passwort").fill("haus baum wiese 12");
  await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
  // Sonst trifft es manchmal noch das Suchfeld im Menü, und das führt zur Person statt zum Baum.
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible({ timeout: 15_000 });
  await (await suchfeld(gast)).fill("Peter Mus");
  await gast.getByRole("option", { name: /Peter Muster/ }).click();
  await expect(gast).toHaveURL(/#\/baum\//);
  const zu = async (name: string) => {
    await gast.goto(adresse.replace(/#.*/, "#/"));
    await (await suchfeld(gast)).fill(name);
    await gast.getByRole("option", { name: new RegExp(`^${name}`) }).first().click();
    await gast.getByRole("main").getByRole("link", { name: "Stammbaum", exact: true }).click();
    await expect(gast).toHaveURL(/#\/baum\/./);
  };

  // Die Lücke antippen und ausfüllen.
  await zu("Johann Muster");
  await expect(gast.getByRole("button", { name: /^Mutter hinzufügen/ }).first()).toBeVisible();
  await bild(gast, "1-luecke");
  await gast.getByRole("button", { name: /^Mutter hinzufügen/ }).first().click();
  const fenster = gast.getByRole("dialog", { name: "Mutter eintragen" });
  await expect(fenster.getByLabel("Dein Name")).toHaveValue("Peter Muster");
  await fenster.getByRole("button", { name: "Abschicken" }).click();
  await expect(fenster.getByRole("alert")).toContainText("Vornamen oder Nachnamen");
  await fenster.getByLabel("Vorname", { exact: true }).fill("Berta");
  await fenster.getByLabel("Nachname bei der Geburt").fill("Testmann");
  await fenster.getByLabel("Geburtsdatum").fill("um 1840");
  await fenster.getByLabel("Dein Name").fill("Tante Maria");
  await pruefeLesbarkeit(gast);
  await bild(gast, "2-fenster");
  await fenster.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByText("Danke! Dein Eintrag wird jetzt geprüft.")).toBeVisible();
  const eigenes = gast.getByRole("button", { name: /Berta Testmann.*von dir, wird geprüft/s }).first();
  await expect(eigenes).toBeVisible();
  await expect(gast.getByRole("button", { name: /^Mutter hinzufügen/ })).toHaveCount(0);
  await pruefeLesbarkeit(gast);
  await expect(gast.getByText("Danke! Dein Eintrag")).toHaveCount(0, { timeout: 10_000 });
  await bild(gast, "3-gestrichelt");
  await eigenes.click();
  await expect(gast.getByRole("dialog", { name: "Berta Testmann" })).toContainText("Das siehst vorerst nur du");
  await gast.getByRole("button", { name: "Schließen", exact: true }).click();
  // Nach dem Neuladen noch da, zählt aber nicht als Person im Stammbaum.
  await gast.reload();
  await expect(eigenes).toBeVisible({ timeout: 15_000 });
  await gast.goto(adresse.replace(/#.*/, "#/"));
  await expect(gast.getByText(/· 31 Personen|31 Personen/).first()).toBeVisible({ timeout: 15_000 });

  // Ein fehlendes Datum, und in der Familienansicht am Handy auch Geschwister.
  await zu("Ignaz Muster");
  await gast.getByRole("button", { name: "Geburtsdatum", exact: true }).click();
  await gast.getByRole("dialog").getByLabel("Geburtsdatum").fill("1850");
  await gast.getByRole("dialog").getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByLabel("Von dir, wird geprüft")).toContainText("Geburtsdatum: 1850");
  await expect(gast.getByRole("button", { name: "Geburtsdatum", exact: true })).toHaveCount(0);
  if (handy) {
    await gast.getByRole("button", { name: "Geschwister hinzufügen" }).click();
    const wer = gast.getByRole("dialog", { name: "Geschwister eintragen" });
    await wer.getByLabel("Vorname", { exact: true }).fill("Zita");
    await wer.getByRole("button", { name: "Abschicken" }).click();
    await expect(wer.getByRole("alert")).toContainText("wer das ist");
    await wer.getByRole("radio", { name: "Schwester" }).check();
    await wer.getByRole("button", { name: "Abschicken" }).click();
    await gast.getByRole("button", { name: "1 Geschwister" }).click();
    await expect(gast.getByRole("button", { name: /Zita Muster/ })).toBeVisible();
  }

  // Fotos: höchstens drei, der Gast sieht sie bei sich.
  await gast.getByRole("link", { name: "Personenseite" }).click();
  await gast.getByRole("link", { name: "Etwas ergänzen oder berichtigen" }).click();
  await gast.getByRole("button", { name: "Fotos", exact: true }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await gast.locator('input[type="file"][multiple]').setInputFiles([1, 2, 3, 4].map((n) => ({ name: `${n}.png`, mimeType: "image/png", buffer: png })));
  await expect(gast.getByText("Höchstens 3 Fotos auf einmal.", { exact: true })).toBeVisible();
  await expect(gast.getByRole("img", { name: /^Foto \d zu/ })).toHaveCount(3);
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("heading", { level: 1, name: "Vielen Dank!" })).toBeVisible();
  await expect(gast.getByRole("img", { name: /^Dein Foto/ })).toHaveCount(3);
  await pruefeLesbarkeit(gast);
  const briefe = () => [...kasten.speicher.daten].filter(([k]) => k.startsWith("brief:"));
  expect(briefe()).toHaveLength(handy ? 4 : 3);
  expect(briefe().map(([, v]) => Buffer.from(v.wert).toString("latin1")).join()).not.toMatch(/Berta|Testmann|Maria/);

  // Der Eigentümer: Die Lücke ist schon angehakt, ein Klick genügt.
  await page.goto("./#/ergaenzungen");
  await page.getByRole("link", { name: "Antwort zu Johann Muster ansehen" }).click();
  await expect(page.getByRole("checkbox", { name: /Berta Testmann/ })).toBeChecked();
  await pruefeLesbarkeit(page);
  await bild(page, "4-pruefen");
  await page.getByRole("button", { name: "1 Angabe übernehmen" }).click();
  // Es warten noch andere Antworten: Weiter geht es mit einem Klick, und zur Person auch.
  await expect(page.getByRole("link", { name: "Nächste Antwort" })).toBeFocused();
  await pruefeLesbarkeit(page);
  await bild(page, "4b-naechste");
  await page.getByRole("link", { name: "Zu Johann Muster" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Johann Muster/ })).toBeVisible();
  await expect(page.getByText("Berta Testmann").first()).toBeVisible();
  await page.goto("./#/ergaenzungen");
  await expect(page.getByRole("heading", { name: "Neu in der Familie" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Tante Maria bei Johann Muster: Mutter")).toBeVisible();
  // Während der Briefkasten geleert wird, ist der Knopf blass.
  await expect(page.getByRole("button", { name: "Eintrag von Tante Maria entfernen" })).toBeEnabled({ timeout: 15_000 });
  await pruefeLesbarkeit(page);
  await page.goto("./#/teilen");
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  await expect(page.getByText("Der Link zeigt jetzt den neuesten Stand.")).toBeVisible({ timeout: 15_000 });

  // Danach sehen es alle, und beim Gast ist es nicht mehr gestrichelt.
  await gast.goto(adresse.replace(/#.*/, "#/"));
  await gast.reload();
  await expect(gast.getByRole("heading", { name: "Neu in der Familie" })).toBeVisible({ timeout: 15_000 });
  await expect(gast.getByText("Tante Maria hat bei Johann Muster ergänzt: Mutter")).toBeVisible();
  await pruefeLesbarkeit(gast);
  await gast.getByRole("heading", { name: "Neu in der Familie" }).scrollIntoViewIfNeeded();
  await bild(gast, "5-neu-in-der-familie");
  await zu("Johann Muster");
  await expect(gast.getByText("Berta Testmann").first()).toBeVisible();
  await expect(gast.getByText("von dir, wird geprüft")).toHaveCount(0);

  // Verlässt der Gast den Link, bleibt nichts davon auf dem Gerät.
  const gemerkt = () => gast.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("beitraege-")).length);
  expect(await gemerkt()).toBe(1);
  await gast.goto(adresse.replace(/#.*/, "#/mehr"));
  await gast.getByRole("button", { name: "Verlassen", exact: true }).first().click();
  expect(await gemerkt()).toBe(0);
  await fremdes.close();
});
