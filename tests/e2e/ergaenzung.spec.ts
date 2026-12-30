import { expect, test, type Page } from "@playwright/test";
import { Briefkasten, CODE } from "./briefkasten";
import { FalschesGoogle } from "./google";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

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
  await (await suchfeld(page)).fill(name);
  await page.getByRole("option", { name: new RegExp(name) }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(name) })).toBeVisible();
}

/** Am PC steckt der Punkt unter „Mehr“. */
async function oeffneBitte(page: Page) {
  if (!test.info().project.use.isMobile) await page.getByRole("main").getByRole("button", { name: "Mehr", exact: true }).click();
  await page.getByRole("link", { name: "Um Ergänzung bitten" }).click();
}

test("Ergänzung: bitten, ohne Anmeldung ausfüllen, prüfen, übernehmen", async ({ page, context, browser }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await beginne(page, google);

  await oeffnePerson(page, "Peter Muster");
  await oeffneBitte(page);
  await page.getByLabel("Code des Briefkastens").fill("zu-kurz");
  await page.getByRole("button", { name: "Code anzeigen" }).click();
  await expect(page.getByLabel("Code des Briefkastens")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("alert")).toContainText("mindestens 20 Zeichen, eingegeben sind 7");
  await page.getByText("Für den Betreuer der App").click();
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
  // Eine zweite Antwort ersetzt die erste; das steht da, wenn das Formular wieder leer beginnt.
  const spaeter = await fremdes.newPage();
  await spaeter.goto(adresse);
  await expect(spaeter.getByText("Eine neue Antwort ersetzt die alte.")).toBeVisible();
  await expect(spaeter.getByLabel("Ausbildung")).toHaveValue("");
  await pruefeLesbarkeit(spaeter);
  await spaeter.close();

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
  // Ausgewähltes geht beim Weggehen nicht wortlos verloren.
  await ausbildung.uncheck();
  await page.getByRole("link", { name: /Peter Muster/ }).first().click();
  const verwerfen = page.getByRole("alertdialog", { name: "Eingaben verwerfen?" });
  await expect(verwerfen).toContainText("noch nicht übernommen");
  await verwerfen.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(ausbildung).not.toBeChecked();
  await ausbildung.check();
  // Bricht es ab, ist nichts halb eingetragen, und der zweite Versuch trägt nichts doppelt ein.
  google.netz = false;
  await page.getByRole("button", { name: "3 Angaben übernehmen" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Es hat sich nichts geändert" })).toBeVisible({ timeout: 15_000 });
  google.netz = true;
  await page.getByRole("button", { name: "3 Angaben übernehmen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Peter Muster/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Musterschule")).toBeVisible();
  await expect.poll(() => Object.values(gespeichert(google).personen).some((p) => p.vorname === "Neukind")).toBe(true);
  expect(Object.values(gespeichert(google).personen).filter((p) => p.vorname === "Neukind")).toHaveLength(1);
  expect(Object.values(gespeichert(google).personen).find((p) => p.ausbildung === "Musterschule")?.medienIds).toHaveLength(1);

  await page.goto("./#/ergaenzungen");
  await page.getByRole("link", { name: /Peter Muster noch einmal ansehen/ }).click();
  // Beim zweiten Durchsehen lägen die Fotos sonst doppelt da.
  await expect(page.getByRole("checkbox", { name: "Foto 1 übernehmen" })).not.toBeChecked();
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
  await oeffneBitte(page);
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("alert")).toContainText("keinen Briefkasten");
  await expect(page.getByRole("link", { name: "Die App an der richtigen Adresse öffnen" })).toHaveAttribute("href", /^https:\/\/alois-ahnenbuch\.pages\.dev\/#\/bitten\//);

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

test("Ergänzung: fehlende Verwandte vorschlagen, prüfen, vor Gästen verbergen", async ({ page, context, browser }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await beginne(page, google);
  await oeffnePerson(page, "Peter Muster");
  await oeffneBitte(page);
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await page.getByRole("button", { name: "Link erstellen" }).click();
  const adresse = await page.getByText(/#\/e\/[\w-]{22}$/).innerText();

  const fremdes = await browser.newContext(test.info().project.use);
  await kasten.richteEin(fremdes);
  const gast = await fremdes.newPage();
  await gast.goto(adresse);
  await gast.getByRole("button", { name: "Person vorschlagen" }).click();
  const bruder = gast.getByRole("group", { name: "Fehlende Person", exact: true });
  await bruder.getByLabel("Vorname").fill("Neubruder");
  await bruder.getByLabel("Nachname").fill("Muster");
  await expect(bruder.getByRole("checkbox", { name: "aus einer anderen Beziehung" })).toHaveCount(0);
  await gast.getByRole("button", { name: "Person vorschlagen" }).click();
  const tochter = gast.getByRole("group", { name: "Fehlende Person 2" });
  await tochter.getByLabel("Wer ist das für dich?").selectOption("Tochter");
  await tochter.getByLabel("Vorname").fill("Stilltochter");
  await tochter.getByLabel("Woher weißt du das?").fill("selbst erzählt");
  await tochter.getByLabel("Tochter aus einer anderen Beziehung").check();
  await tochter.getByLabel("Vertraulich dazu").fill("Bitte nicht weitersagen");
  await pruefeLesbarkeit(gast);
  await gast.reload();
  await expect(gast.getByLabel("Vertraulich dazu").nth(1)).toHaveValue("Bitte nicht weitersagen");
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("heading", { level: 1, name: "Vielen Dank!" })).toBeVisible();
  await fremdes.close();

  await page.goto("./#/ergaenzungen");
  await page.getByRole("link", { name: "Antwort zu Peter Muster ansehen" }).click();
  const [a, b] = [page.getByRole("checkbox", { name: /Neubruder/ }), page.getByRole("checkbox", { name: /Stilltochter/ })];
  // Neue Personen sind nie vorgewählt.
  await expect(a).not.toBeChecked();
  await expect(b).not.toBeChecked();
  await expect(page.getByText("Vertraulich: Bitte nicht weitersagen")).toBeVisible();
  const zeile = page.getByRole("listitem").filter({ hasText: "Stilltochter" });
  await expect(zeile.getByLabel("Gäste mit dem Familien-Link sehen diese Person")).not.toBeChecked();
  await expect(zeile).toContainText("aus einer anderen Beziehung");
  await pruefeLesbarkeit(page);
  await a.check();
  await b.check();
  await page.getByRole("button", { name: "2 Angaben übernehmen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Peter Muster/ })).toBeVisible();
  await expect.poll(() => Object.values(gespeichert(google).personen).filter((p) => /Neubruder|Stilltochter/.test(p.vorname)).length).toBe(2);

  await oeffnePerson(page, "Stilltochter");
  await expect(page.getByText("Gäste sehen diese Person nicht.")).toBeVisible();
  await expect(page.getByText("Bitte nicht weitersagen")).toContainText("Woher: selbst erzählt");
  await pruefeLesbarkeit(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Bitte nicht weitersagen")).toBeHidden();
  await page.emulateMedia({ media: null });
  const id = page.url().split("/").at(-1)!;
  await page.goto(`./#/buch/${id}`);
  await expect(page.getByText(/kommt daher in kein Buch/)).toBeVisible();
  await page.goto(`./#/teilen/${id}`);
  await expect(page.getByText("Gäste sehen diese Person nicht")).toBeVisible();
  await page.goto("./#/teilen");
  await expect(page.getByText(/ist 1 Person im ganzen Stammbaum/)).toBeVisible();

  await page.goto(`./#/person/${id}/bearbeiten`);
  await oeffneAbschnitt(page, "Vertrauliches und Gäste");
  await expect(page.getByLabel("Vertrauliche Notiz")).toHaveValue(/Bitte nicht weitersagen/);
  await page.getByRole("switch", { name: "Gäste sehen diese Person" }).click();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  // Gespeichert führt dorthin zurück, wo man vorher war.
  await expect(page.getByRole("heading", { level: 1, name: "Familien-Link" })).toBeVisible();
  await expect(page.getByText(/ist 1 Person im ganzen Stammbaum/)).toHaveCount(0);
  await page.goto(`./#/person/${id}`);
  await expect(page.getByText("Bitte nicht weitersagen")).toBeVisible();
  await expect(page.getByText("Gäste sehen diese Person nicht.")).toHaveCount(0);
});

test("Ergänzung: Name nach der Heirat, bei neuer und bei eingetragener Hochzeit", async ({ page, context, browser }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await beginne(page, google);
  const fremdes = await browser.newContext(test.info().project.use);
  await kasten.richteEin(fremdes);
  const gast = await fremdes.newPage();
  const bitte = async (name: string, code = false) => {
    await oeffnePerson(page, name);
    await oeffneBitte(page);
    if (code) {
      await page.getByLabel("Code des Briefkastens").fill(CODE);
      await page.getByRole("button", { name: "Verbinden" }).click();
    }
    await page.getByRole("button", { name: "Link erstellen" }).click();
    await gast.goto(await page.getByText(/#\/e\/[\w-]{22}$/).innerText());
  };
  const schickeUndPruefe = async (name: string) => {
    await pruefeLesbarkeit(gast);
    await gast.getByRole("button", { name: "Abschicken" }).click();
    await expect(gast.getByRole("heading", { level: 1, name: "Vielen Dank!" })).toBeVisible();
    await page.goto("./#/ergaenzungen");
    await page.getByRole("link", { name: `Antwort zu ${name} ansehen` }).click();
  };
  const namen = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as { personen: Record<string, { vorname: string; namen?: { name: string; anlass: string; datum?: { text: string } }[] }> }).personen);

  // Hochzeit steht schon da: eine eigene Frage, die nichts darüber verrät.
  await bitte("Edith Beispiel", true);
  const frage = gast.getByLabel("Dein Nachname nach der Hochzeit", { exact: true });
  await expect(frage).toHaveValue("");
  await expect(frage.locator("option:checked")).toHaveText("Weiß ich nicht");
  await expect(gast.getByRole("button", { name: "Hochzeit eintragen" })).toHaveCount(0);
  await frage.selectOption({ label: "Neuer Name" });
  const frei = gast.getByLabel("Dein Nachname nach der Hochzeit: neuer Name");
  await frei.fill("Neuname");
  await gast.reload();
  await expect(frei).toHaveValue("Neuname");
  await schickeUndPruefe("Edith Beispiel");
  await expect(page.getByRole("checkbox", { name: /Nachname nach der Hochzeit.*Neuname/ })).toBeChecked();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "1 Angabe übernehmen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Edith Neuname, geb\.\s/ })).toBeVisible();
  await expect.poll(() => namen().find((p) => p.vorname === "Edith")?.namen).toMatchObject([{ name: "Neuname", anlass: "heirat" }]);

  // Neue Hochzeit: Frage für beide, der Name des anderen steht zur Wahl.
  await bitte("Rosa Muster");
  await expect(gast.getByLabel(/nach der Hochzeit/)).toHaveCount(0);
  await gast.getByRole("button", { name: "Hochzeit eintragen" }).click();
  const hochzeit = gast.getByRole("group", { name: "Partnerin oder Partner" });
  await hochzeit.getByLabel("Vorname").fill("Emil");
  await hochzeit.getByLabel("Nachname", { exact: true }).fill("Probe");
  await hochzeit.getByLabel("Datum der Hochzeit").fill("1958");
  await hochzeit.getByLabel("Dein Nachname danach").selectOption("Probe");
  await hochzeit.getByLabel("Nachname von Emil danach").selectOption("Probe-Muster");
  await schickeUndPruefe("Rosa Muster");
  const [paar, emil] = [page.getByRole("checkbox", { name: /^Hochzeit.*Emil Probe/ }), page.getByRole("checkbox", { name: /nach der Hochzeit, Emil.*Probe-Muster/ })];
  await expect(emil).toBeChecked();
  await paar.uncheck();
  await expect(emil).not.toBeChecked();
  await expect(emil).toBeDisabled();
  await expect(page.getByText("Geht nur zusammen mit der Hochzeit darüber.")).toBeVisible();
  await paar.check();
  await expect(emil).toBeChecked();
  await page.getByRole("button", { name: "3 Angaben übernehmen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Rosa Probe, geb\.\s/ })).toBeVisible();
  await expect.poll(() => ["Rosa", "Emil"].map((v) => namen().find((p) => p.vorname === v)?.namen?.map((n) => [n.name, n.datum?.text]))).toEqual([[["Probe", "1958"]], [["Probe-Muster", "1958"]]]);
  await fremdes.close();
});
