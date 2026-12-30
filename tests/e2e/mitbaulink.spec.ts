import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { Briefkasten, CODE } from "./briefkasten";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

const BILDER = process.env.BILDER;
const bild = async (seite: Page, name: string, ganz = false) => void (BILDER && (await seite.screenshot({ path: `${BILDER}/${name}-${test.info().project.name}.png`, fullPage: ganz })));

test("Mitbau-Link: ganzer Zweig mit Foto, nichts kommt ohne Abnicken hinein, Geändertes einzeln", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  page.setDefaultTimeout(15_000);
  await google.richteEin(context);
  await kasten.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  const personen = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as { personen: Record<string, { vorname?: string; medienIds: string[] }> }).personen);

  // Ohne Namen und ohne Code kein Link.
  await page.goto("./#/teilen");
  const schalter = page.getByRole("switch", { name: "Geburtsdaten von Lebenden zeigen" });
  await expect(schalter).toBeChecked();
  await schalter.scrollIntoViewIfNeeded();
  await bild(page, "1-familien-link");
  await page.goto("./#/zusammen");
  await pruefeLesbarkeit(page);
  await bild(page, "0-teilen", true);
  await page.getByRole("link", { name: "Neuer Mitbau-Link" }).click();
  await expect(page.getByRole("button", { name: "Link erstellen" })).toBeDisabled();
  await page.getByLabel("Name", { exact: true }).fill("Martin");
  await expect(page.getByRole("button", { name: "Link erstellen" })).toBeDisabled();
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await page.getByLabel(/^Mindestens/).fill("Haus-Baum-Wiese-12");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/#\/teilen\/mitbau\/.+/);
  const adresse = await page.getByText(/#\/f\/d\d+$/).innerText();
  await pruefeLesbarkeit(page);
  await bild(page, "2-mitbau-link", true);
  // Der Code öffnet Briefkasten und Auswertung zugleich und darf nie hinaus.
  expect(adresse).not.toContain(CODE);
  for (const d of google.finde(/^mitbau-link/)) expect(d.inhalt).not.toContain(CODE);

  const fremdes = await browser.newContext(test.info().project.use);
  await google.richteEin(fremdes);
  await kasten.richteEin(fremdes);
  const gast = await fremdes.newPage();
  gast.setDefaultTimeout(15_000);
  await gast.goto(adresse);
  await gast.getByLabel("Passwort").fill("haus baum wiese 12");
  await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible({ timeout: 15_000 });
  await (await suchfeld(gast)).fill("Peter Mus");
  await gast.getByRole("option", { name: /Peter Muster/ }).click();
  await expect(gast).toHaveURL(/#\/baum\//);
  await gast.goto(adresse.replace(/#.*/, "#/"));
  await expect(gast.getByRole("heading", { name: "Hallo Martin, bau mit!" })).toBeVisible({ timeout: 15_000 });
  await pruefeLesbarkeit(gast);
  await bild(gast, "3-start-bruder");
  await (await suchfeld(gast)).fill("Johann Muster");
  await gast.getByRole("option", { name: /^Johann Muster/ }).first().click();
  const karte = gast.url();
  await gast.getByRole("main").getByRole("link", { name: "Stammbaum", exact: true }).click();

  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const trageEin = async (rolle: "Mutter" | "Vater", vorname: string, nachname: string, geburt: string, foto = false, verheiratet = "") => {
    await gast.getByRole("button", { name: new RegExp(`^${rolle} hinzufügen`) }).first().click();
    const fenster = gast.getByRole("dialog", { name: `${rolle} eintragen` });
    await expect(fenster.getByLabel("Dein Name")).toHaveCount(0);
    await fenster.getByLabel("Vorname", { exact: true }).fill(vorname);
    await fenster.getByLabel(/^Nachname/).fill(nachname);
    await fenster.getByLabel("Geburtsdatum").fill(geburt);
    if (foto) {
      await fenster.locator('input[type="file"][multiple]').setInputFiles({ name: "1.png", mimeType: "image/png", buffer: png });
      await expect(fenster.getByRole("img", { name: /^Foto 1 zu/ })).toBeVisible();
      await pruefeLesbarkeit(gast);
      await bild(gast, "4-eintragen");
    }
    await expect(fenster.getByRole("radio")).toHaveCount(verheiratet ? 3 : 0);
    if (verheiratet) {
      await fenster.getByLabel("Ja", { exact: true }).check();
      await fenster.getByLabel("Datum der Hochzeit").fill(verheiratet);
      await fenster.getByLabel(`Wie hieß ${vorname} danach?`).selectOption({ label: "Testmann" });
      await pruefeLesbarkeit(gast);
      await bild(gast, "4-heirat");
    }
    await fenster.getByRole("button", { name: "Abschicken" }).click();
    await expect(fenster).toHaveCount(0, { timeout: 15_000 });
  };
  await trageEin("Mutter", "Berta", "Testmann", "um 1840", true);
  // Am Handy führt das Kästchen gleich zu der Person.
  const kaestchen = (name: string) => { const wie = { name: new RegExp(`${name}.*von dir, wird geprüft`, "s") }; return gast.getByRole("button", wie).or(gast.getByRole("link", wie)).first(); };
  const berta = kaestchen("Berta Testmann");
  await expect(berta).toBeVisible();
  // Von der neuen Person aus weiter.
  const zuNeuer = async (name: RegExp) => {
    await gast.goto(adresse.replace(/#.*/, "#/personen"));
    await gast.getByRole("main").getByRole("link", { name }).first().click();
    await expect(gast.getByLabel("Von dir, wird geprüft")).toBeVisible();
  };
  await zuNeuer(/Berta Testmann/);
  await bild(gast, "5-neue-person-bruder");
  await gast.getByRole("main").getByRole("link", { name: "Stammbaum", exact: true }).click();
  await trageEin("Vater", "Zacharias", "Testmann", "1810");
  await trageEin("Mutter", "Xenia", "Quendler", "1815", false, "1838");
  await expect(kaestchen("Xenia Quendler")).toBeVisible();
  await pruefeLesbarkeit(gast);
  await expect(gast.getByText("Danke! Dein Eintrag")).toHaveCount(0, { timeout: 10_000 });
  await bild(gast, "6-zweig-bruder");
  // Nach dem Neuladen noch da.
  await gast.reload();
  await expect(kaestchen("Xenia Quendler")).toBeVisible({ timeout: 15_000 });

  // Eine Änderung an jemandem, den es schon gibt.
  await gast.goto(karte);
  await gast.getByRole("link", { name: "Etwas ergänzen oder berichtigen" }).click();
  await gast.getByRole("button", { name: "Beruf", exact: false }).first().click();
  await gast.getByRole("textbox", { name: "Beruf" }).fill("Seiltänzer");
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("heading", { level: 1, name: "Vielen Dank!" })).toBeVisible();

  // Der Eigentümer: Es steht nur gestrichelt da.
  await page.goto("./");
  await page.reload();
  await expect(page.getByText("Neu von Martin:")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/3 Personen, 1 Foto, (2 Angaben, 1 Änderung|3 Angaben)/).first()).toBeVisible();
  expect(personen()).toHaveLength(31);
  await pruefeLesbarkeit(page);
  await bild(page, "7-start-mutter");
  await page.getByRole("link", { name: "Neues von Martin ansehen" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Neu von Martin" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Foto von Berta Testmann" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await bild(page, "8-durchsehen");
  await bild(page, "8-durchsehen-ganz", true);
  await page.getByRole("checkbox", { name: /Xenia Quendler/ }).uncheck();
  await page.getByRole("link", { name: /^Start(seite)?$/ }).filter({ visible: true }).first().click();
  await expect(page.getByRole("alertdialog", { name: "Eingaben verwerfen?" })).toContainText("noch nicht übernommen");
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  // Bricht es ab, ist nichts eingetragen, und es lässt sich einfach wiederholen.
  google.netz = false;
  await page.getByRole("button", { name: /^2 Personen, 1 Foto.* übernehmen$/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Es hat sich nichts geändert" })).toBeVisible({ timeout: 20_000 });
  google.netz = true;
  await expect(page.getByRole("checkbox", { name: /^Zacharias Testmann/ })).toBeChecked();
  await page.getByRole("button", { name: /^2 Personen, 1 Foto.* übernehmen$/ }).click();
  await expect(page.getByRole("checkbox", { name: /^Zacharias Testmann/ })).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(() => personen().length, { timeout: 15_000 }).toBe(33);
  expect(personen().find((p) => p.vorname === "Berta")!.medienIds).toHaveLength(1);

  // Der Rest wartet weiter, gestrichelt im Stammbaum, und lässt sich ablehnen und wieder vorlegen.
  await expect(page.getByRole("checkbox", { name: /Xenia Quendler/ })).toBeVisible();
  await page.getByRole("checkbox", { name: /Xenia Quendler/ }).uncheck();
  await page.getByRole("button", { name: "Rest ablehnen" }).click();
  await page.getByRole("button", { name: "Ablehnen", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /Xenia Quendler/ })).toHaveCount(0, { timeout: 20_000 });
  if (await page.getByRole("checkbox").count()) {
    await page.getByRole("checkbox").first().check();
    await page.getByRole("button", { name: / übernehmen$/ }).click();
  }
  await expect(page.getByText("Alles durchgesehen.")).toBeVisible({ timeout: 20_000 });
  await page.goto("./#/ergaenzungen");
  await page.getByRole("button", { name: "Noch einmal vorlegen" }).click();
  await page.getByRole("link", { name: "Neues von Martin ansehen" }).click({ timeout: 20_000 });
  await expect(page.getByRole("checkbox", { name: /Xenia Quendler/ })).toBeChecked();
  await page.goto("./#/verlauf");
  await expect(page.getByText(/^Von Martin übernommen: 2 Personen, 1 Foto/).filter({ visible: true }).first()).toBeVisible();

  // Übernommenes ist beim Mitbauenden nicht mehr gestrichelt, und er baut an derselben Person weiter.
  await page.goto("./#/zusammen");
  await page.getByRole("link", { name: "Mitbau-Link für Martin" }).click();
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  await expect(page.getByText("Der Link zeigt jetzt den neuesten Stand.")).toBeVisible({ timeout: 15_000 });
  await gast.goto(adresse.replace(/#.*/, "#/personen"));
  await gast.reload();
  await gast.getByRole("main").getByRole("link", { name: /Zacharias Testmann/ }).first().click();
  await expect(gast.getByRole("heading", { level: 1, name: /Zacharias Testmann/ })).toBeVisible();
  await expect(gast.getByLabel("Von dir, wird geprüft")).toHaveCount(0);

  // Zurücknehmen kann er nur, was noch wartet.
  await zuNeuer(/Xenia Quendler/);
  // Die Hochzeit hängt an ihr und geht mit.
  await gast.getByRole("listitem").filter({ hasText: "Mutter: Xenia Quendler" }).getByRole("button", { name: "Zurücknehmen" }).click();
  await gast.getByRole("dialog").getByRole("button", { name: "Zurücknehmen" }).click();
  await expect(gast.getByLabel("Von dir, wird geprüft")).toHaveCount(0);
  await page.goto("./");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Neu von Martin:")).toHaveCount(0, { timeout: 20_000 });

  // Kind mit jemand anderem: Die Mutter und das „Nein“ kommen in einem mit.
  await gast.goto(karte);
  await gast.getByRole("main").getByRole("link", { name: "Stammbaum", exact: true }).click();
  await gast.getByRole("button", { name: /^Kind hinzufügen/ }).first().click();
  const kind = gast.getByRole("dialog", { name: "Kind eintragen" });
  await kind.getByRole("radio", { name: "Sohn" }).check();
  await kind.getByLabel("Vorname", { exact: true }).fill("Jakobus");
  await kind.getByRole("radio", { name: "Jemand anderer" }).check();
  await kind.getByLabel("Vorname der Mutter").fill("Ottilie");
  await kind.getByLabel("Nachname der Mutter").fill("Probst");
  await expect(kind.getByRole("radio", { name: "Nein" })).toBeChecked();
  await pruefeLesbarkeit(gast);
  await bild(gast, "9-kind-mit-jemand-anderem");
  await kind.getByRole("button", { name: "Abschicken" }).click();
  await expect(kind).toHaveCount(0, { timeout: 15_000 });
  await page.goto("./");
  await page.reload();
  await page.getByRole("link", { name: "Neues von Martin ansehen" }).first().click({ timeout: 20_000 });
  await expect(page.getByRole("checkbox", { name: /^Jakobus/ })).toBeChecked();
  await pruefeLesbarkeit(page);
  await bild(page, "10-kind-durchsehen");
  await page.getByRole("button", { name: / übernehmen$/ }).click();
  // Der vorhin wieder vorgelegte Beruf wartet weiter.
  await expect(page.getByRole("checkbox", { name: /Jakobus/ })).toHaveCount(0, { timeout: 20_000 });
  type Datei = { personen: Record<string, { vorname?: string; elternFamilieId?: string }>; familien: Record<string, { partner1Id?: string; partner2Id?: string; kinderIds: string[]; unverheiratet?: boolean }> };
  const neueFamilie = () => {
    const d = JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as Datei;
    const f = d.familien[Object.values(d.personen).find((p) => p.vorname === "Jakobus")?.elternFamilieId ?? ""];
    return f && { partner: [f.partner1Id, f.partner2Id].map((p) => d.personen[p ?? ""]?.vorname).sort(), kinder: f.kinderIds.length, unverheiratet: f.unverheiratet };
  };
  await expect.poll(neueFamilie, { timeout: 15_000 }).toEqual({ partner: ["Johann", "Ottilie"], kinder: 1, unverheiratet: true });

  // Einzeln abschalten.
  await page.goto("./#/zusammen");
  await page.getByRole("link", { name: "Mitbau-Link für Martin" }).click();
  await page.getByRole("button", { name: "Link abschalten" }).click();
  await page.getByRole("button", { name: "Abschalten", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Teilen und mitarbeiten" })).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => google.finde(/^mitbau-link/).length).toBe(0);
  await gast.reload();
  await expect(gast.getByRole("alert")).toContainText("gilt nicht mehr", { timeout: 15_000 });
  await fremdes.close();
});

for (const mitbau of [true, false]) {
  test(`Kind mit jemand anderem bei unbekanntem Geschlecht, ${mitbau ? "Mitbau-Link: zuerst Vater oder Mutter wählen" : "Familien-Link: Hinweis, wohin der Name gehört"}`, async ({ page, context, browser }) => {
    test.setTimeout(60_000);
    page.setDefaultTimeout(15_000);
    const google = new FalschesGoogle();
    const kasten = new Briefkasten();
    await google.richteEin(context);
    await kasten.richteEin(context);
    const ged = readFileSync("tests/fixtures/familie-muster.ged", "utf8").replace(/(0 @I20@ INDI[\s\S]*?)1 SEX M\r?\n/, "$1");
    await page.goto("./");
    await page.getByRole("button", { name: "Mit Google anmelden" }).click();
    await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
    await page.getByLabel("Datei").setInputFiles({ name: "muster.ged", mimeType: "text/plain", buffer: Buffer.from(ged) });
    await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
    await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
    if (mitbau) {
      await page.goto("./#/zusammen");
      await page.getByRole("link", { name: "Neuer Mitbau-Link" }).click();
      await page.getByLabel("Name", { exact: true }).fill("Martin");
    } else await page.goto("./#/teilen");
    await page.getByLabel("Code des Briefkastens").fill(CODE);
    await page.getByRole("button", { name: "Verbinden" }).click();
    await expect(page.getByLabel("Code des Briefkastens")).toHaveCount(0);
    await page.getByLabel(/^Mindestens/).fill("Haus-Baum-Wiese-12");
    await page.getByRole("button", { name: "Link erstellen" }).click();
    await expect(page.getByText("Der Link ist fertig.", { exact: false }).first()).toBeVisible();
    const adresse = await page.getByText(/#\/f\/d\d+$/).innerText();

    const fremdes = await browser.newContext(test.info().project.use);
    await google.richteEin(fremdes);
    await kasten.richteEin(fremdes);
    const gast = await fremdes.newPage();
    gast.setDefaultTimeout(15_000);
    await gast.goto(adresse);
    await gast.getByLabel("Passwort").fill("haus baum wiese 12");
    await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
    await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible();
    await (await suchfeld(gast)).fill("Walter Bei");
    await gast.getByRole("option", { name: /Walter Beispiel/ }).click();
    await gast.getByRole("button", { name: /^Kind hinzufügen/ }).first().press("Enter");
    const kind = gast.getByRole("dialog", { name: "Kind eintragen" });
    await kind.getByRole("radio", { name: "Sohn" }).check();
    await kind.getByLabel("Vorname", { exact: true }).fill("Jakobus");
    await kind.getByRole("radio", { name: "Jemand anderer" }).check();
    const wer = kind.getByRole("radiogroup", { name: "Der andere Elternteil ist" });
    if (!mitbau) {
      await expect(wer).toHaveCount(0);
      await expect(kind.getByText("Dann schreib den Namen unten bei „Woher weißt du das?“ dazu.")).toBeVisible();
      await pruefeLesbarkeit(gast);
      return fremdes.close();
    }
    await kind.getByLabel("Vorname des anderen Elternteils").fill("Ottilie");
    await kind.getByRole("button", { name: "Abschicken" }).click();
    await expect(kind.getByRole("alert")).toHaveText("Bitte wähle noch, ob der andere Elternteil Vater oder Mutter ist.");
    await wer.getByRole("radio", { name: "Mutter" }).check();
    // Der schon getippte Name bleibt.
    await expect(kind.getByLabel("Vorname der Mutter")).toHaveValue("Ottilie");
    await pruefeLesbarkeit(gast);
    await bild(gast, "11-anderer-elternteil");
    await kind.getByRole("button", { name: "Abschicken" }).click();
    await expect(kind).toHaveCount(0);
    await fremdes.close();
  });
}
