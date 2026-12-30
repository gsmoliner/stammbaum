import { expect, test } from "@playwright/test";
import funde from "../fixtures/funde-muster.json" with { type: "json" };
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

interface Baum { personen: Record<string, { vorname: string; nachname: string; notiz?: string; vertraulich?: string; kirchenbuch?: object[] }> }

test("Funde: einlesen, übernehmen, später, verwerfen, von Hand zuordnen", async ({ page, context }) => {
  test.setTimeout(90_000);
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  const namen = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as Baum).personen).map((p) => `${p.vorname} ${p.nachname}`);

  await page.goto("./#/ergaenzungen");
  await page.getByRole("link", { name: "Funde ansehen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Funde aus der Recherche" })).toBeVisible();
  const datei = page.getByLabel("Datei mit den Funden");
  const lies = (inhalt: object | string) => datei.setInputFiles({ name: "funde.json", mimeType: "application/json", buffer: Buffer.from(typeof inhalt === "string" ? inhalt : JSON.stringify(inhalt)) });
  await lies("0 HEAD");
  await expect(page.getByRole("alert")).toContainText("keine Datei mit Funden");
  // Dazu jemand, den der Stammbaum so nicht kennt, und ein Eintrag ohne Quelle.
  const mehr = {
    ...funde,
    bekannte: { ...funde.bekannte, fremd: { vorname: "Franzl", nachname: "Beispil", geschlecht: "m", geburt: "1800" } },
    funde: [...funde.funde, { ...funde.funde[0], id: "franz-vater", zu: "fremd", vorname: "Urban", nachname: "Beispiel" }, { id: "ohne", zu: "johann", rolle: "vater", vorname: "X", sicherheit: "sicher" }],
  };
  await lies(mehr);
  await expect(page.getByText("Eingelesen: 4 neue Vorfahren und 2 Angaben, 1 Bild mit Abschrift.")).toBeVisible();
  await page.getByText("Nicht angenommen: 1").click();
  await expect(page.getByText("ohne: Quelle fehlt")).toBeVisible();
  await expect(page.getByRole("heading", { name: "4 neue Vorfahren und 2 Angaben zu 3 Personen" })).toBeVisible();
  await expect(page.getByText("0 von 6 entschieden")).toBeVisible();
  // Wo die Quelle dem Stammbaum widerspricht, steht oben.
  const zeilen = page.getByRole("main").getByRole("listitem").filter({ hasText: /neuer? Vorfahr|Angabe/ });
  await expect(zeilen.first()).toContainText("Theresia Muster");
  await expect(zeilen.first().getByText("Abweichung").filter({ visible: true })).toHaveCount(1);
  await expect(zeilen.last().getByText("Abweichung")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Johann Muster.*3 neue Vorfahren/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Theresia Muster.*2 Angaben/ })).toBeVisible();
  await expect(zeilen.getByText("Sicher", { exact: true })).toHaveCount(0);
  await pruefeLesbarkeit(page);
  // Bis hierher steht nichts davon im Stammbaum.
  expect(namen()).toHaveLength(31);

  await page.getByRole("link", { name: /^J?.*Johann Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Funde zu Johann Muster" })).toBeVisible();
  const lorenz = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Lorenz Muster" }) });
  await expect(lorenz).toContainText("Vater von Johann Muster");
  await expect(lorenz.getByText("Neue Person", { exact: true })).toBeVisible();
  await expect(lorenz.getByText("Fund sicher", { exact: true })).toBeVisible();
  await expect(lorenz.getByRole("link", { name: /Taufbuch Beispielbach/ })).toHaveAttribute("href", /^https:\/\/data\.matricula-online\.eu/);
  await expect(page.getByText("Zu entscheiden, sobald Lorenz Muster übernommen ist.")).toBeHidden();
  await pruefeLesbarkeit(page);
  await lorenz.getByRole("checkbox", { name: /Beruf/ }).uncheck();
  await lorenz.getByRole("checkbox", { name: /Lebensgeschichte von/ }).uncheck();
  await lorenz.getByRole("button", { name: "Übernehmen" }).click();
  // Damit kommt der Großvater an die Reihe.
  const matthias = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Matthias Muster" }) });
  await expect(matthias).toContainText("Fund unsicher");
  await expect.poll(() => namen()).toContain("Lorenz Muster");
  const gespeichert = () => google.finde("stammbaum.json")[0]!.inhalt;
  expect(gespeichert()).toContain("Quelle (Recherche, sicher): Taufbuch Beispielbach");
  expect(gespeichert()).not.toContain("Keuschler");
  expect(Object.values((JSON.parse(gespeichert()) as Baum).personen).find((p) => p.vorname === "Lorenz")!.kirchenbuch).toMatchObject([{ link: "https://data.matricula-online.eu/de/beispiel/taufbuch-41" }]);
  await matthias.getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByText(/Matthias Muster.*Verworfen/)).toBeVisible();
  const agnes = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Agnes Vorlage" }) });
  await agnes.getByRole("button", { name: "Später" }).click();
  await expect(page.getByText(/Agnes Vorlage.*Später/)).toBeVisible();
  await page.getByText(/Agnes Vorlage.*Später/).click();
  await pruefeLesbarkeit(page);

  // Rückgängig: Der Fund steht wieder zur Wahl.
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(lorenz.getByRole("button", { name: "Übernehmen" })).toBeVisible();
  await expect.poll(() => namen()).not.toContain("Lorenz Muster");
  await lorenz.getByRole("button", { name: "Übernehmen" }).click();
  await expect(page.getByText(/Lorenz Muster.*Übernommen/)).toBeVisible();

  // Entscheidungen gelten auf jedem Gerät und überstehen ein neues Einlesen. Erst neu laden, wenn alles gesichert ist.
  await expect.poll(() => namen()).toContain("Lorenz Muster");
  await page.reload();
  await expect(page.getByText(/Matthias Muster.*Verworfen/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Weiter zu Theresia Muster" }).click();
  await expect(page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Angabe zu Theresia Muster" }) }).getByText("Abweichung", { exact: true })).toBeVisible();
  await expect(page.getByText("Hinweis", { exact: true })).toBeVisible();
  const bisher = page.getByRole("checkbox", { name: /Geburtsdatum/ });
  await expect(bisher).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: /Taufdatum/ })).toBeChecked();
  await page.getByRole("button", { name: "Link merken" }).click();
  await expect(page.getByText(/Hinweis zu Theresia.*Übernommen/)).toBeVisible();
  await page.getByRole("link", { name: "Alle Funde" }).click();
  await lies(mehr);
  await expect(page.getByText("Eingelesen: Nichts Neues, 1 Bild mit Abschrift.")).toBeVisible();
  await expect(page.getByText("3 von 6 entschieden · 1 für später")).toBeVisible();
  await expect(page.getByRole("link", { name: /Theresia Muster.*noch 1 von 2/ })).toBeVisible();

  await page.getByRole("link", { name: /Franzl Beispil/ }).click();
  await expect(page.getByRole("heading", { name: "Wer ist das im Stammbaum?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Übernehmen" })).toHaveCount(0);
  await pruefeLesbarkeit(page);
  await page.getByRole("combobox", { name: "Person suchen" }).or(page.getByPlaceholder("Name eingeben …")).last().fill("Franz Beispiel");
  await page.getByRole("option", { name: /Franz Beispiel/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Funde zu Franz Beispiel" })).toBeVisible();
  await page.getByRole("button", { name: "Übernehmen" }).click();
  await expect.poll(() => namen()).toContain("Urban Beispiel");
  await pruefeLesbarkeit(page);
  // Ohne Netz ändert sich nichts.
  await page.goto("./#/funde");
  await page.getByRole("link", { name: /Theresia Muster/ }).click();
  google.netz = false;
  await page.getByRole("button", { name: "Übernehmen" }).click();
  await expect(page.getByRole("alert")).toContainText("Es hat sich nichts geändert", { timeout: 30_000 });
});

test("Funde: lange Liste zeigt zuerst zehn Personen", async ({ page, context }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/funde");
  const nummern = Array.from({ length: 12 }, (_, i) => i + 1);
  const viele = {
    ...funde,
    bekannte: Object.fromEntries(nummern.map((n) => [`b${n}`, { vorname: `Person${n}`, nachname: "Erfunden", geschlecht: "m", geburt: "1800" }])),
    funde: nummern.map((n) => ({ ...funde.funde[0], id: `f${n}`, zu: `b${n}` })),
  };
  await page.getByLabel("Datei mit den Funden").setInputFiles({ name: "funde.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(viele)) });
  await expect(page.getByRole("heading", { name: "12 neue Vorfahren zu 12 Personen" })).toBeVisible();
  const zeilen = page.getByRole("link", { name: /Erfunden/ });
  await expect(zeilen).toHaveCount(10);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Alle 12 anzeigen" }).click();
  await expect(zeilen).toHaveCount(12);
  await expect(zeilen.nth(10)).toBeFocused();
  // Nach einer Person steht die Liste wieder so da wie vorher.
  await zeilen.nth(11).click();
  await page.getByRole("link", { name: "Alle Funde" }).click();
  await expect(zeilen).toHaveCount(12);
});

test("Funde: Bild aus dem Kirchenbuch mit Abschrift", async ({ page, context }, info) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/funde");
  await page.getByLabel("Datei mit den Funden").setInputFiles("tests/fixtures/funde-muster.json");
  await expect(page.getByText(/^Eingelesen: .*1 Bild mit Abschrift/)).toBeVisible();
  // Das Bild liegt für sich, sonst müsste es bei jeder Entscheidung mit.
  expect(google.finde("fund-2026-12~johann-taufe.json")).toHaveLength(1);
  expect(google.finde("funde.json")[0]!.inhalt).not.toContain("base64");

  await page.getByRole("link", { name: /^J?.*Johann Muster/ }).click();
  const vorschau = page.getByRole("button", { name: /^Eintrag mit Abschrift ansehen/ });
  // Geladen wird erst, was in Sicht kommt.
  const quelle = page.getByRole("link", { name: /Taufbuch Beispielbach/ });
  await quelle.scrollIntoViewIfNeeded();
  await expect(vorschau).toHaveCount(1);
  await pruefeLesbarkeit(page);
  await page.screenshot({ path: info.outputPath("karte.png"), fullPage: true });
  await vorschau.click();
  const fenster = page.getByRole("dialog", { name: "Taufbuch Beispielbach 1868, Nr. 7" });
  await expect(fenster).toContainText("Im Buch steht als Tauftag der 15. März");
  await expect(fenster).toContainText("Seine Eltern sind Lorenz Muster");
  await expect(fenster).toContainText("Bei [?] ist die Schrift nicht sicher zu lesen.");
  await expect(fenster.getByRole("img", { name: "Foto des Eintrags" })).toBeVisible();
  await expect(fenster.getByRole("link", { name: "Im Kirchenbuch ansehen, neues Fenster" })).toHaveAttribute("href", /taufbuch-41$/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath("fenster.png") });
  await pruefeLesbarkeit(page);
  const mutter = fenster.getByRole("button", { name: /Mutter/ });
  await mutter.click();
  await expect(mutter).toHaveAttribute("aria-pressed", "true");
  // Die gewählte Stelle ist schon groß; der Knopf bietet dann nicht noch einmal „Vergrößern“ an.
  await expect(fenster.getByRole("button", { name: "Verkleinern" })).toHaveAttribute("aria-pressed", "true");
  await pruefeLesbarkeit(page);
  await page.screenshot({ path: info.outputPath("gewaehlt.png") });
  // Ein Tipp ins Bild neben die Felder: zuerst wieder das ganze Bild, dann die Stelle groß, dann zurück.
  const flaeche = fenster.locator("[data-bildflaeche]");
  const breite = () => flaeche.evaluate((e) => e.getBoundingClientRect().width / e.parentElement!.clientWidth);
  const rahmen = flaeche.locator("..");
  const tippe = async () => {
    // Eine sichtbare Stelle ohne Feld suchen.
    const stelle = await rahmen.evaluate((r) => {
      const { left, top, width, height } = r.getBoundingClientRect();
      for (let y = 0.9; y > 0.05; y -= 0.05) for (let x = 0.9; x > 0.05; x -= 0.05) {
        const [px, py] = [left + width * x, top + height * y];
        const da = document.elementFromPoint(px, py);
        if (da && r.contains(da) && !da.closest("[data-feld]")) return { x: px, y: py };
      }
      throw new Error("keine freie Stelle");
    });
    await page.mouse.click(stelle.x, stelle.y);
  };
  await tippe();
  await expect(mutter).toHaveAttribute("aria-pressed", "false");
  await expect.poll(breite).toBeCloseTo(1, 1);
  await expect(fenster.getByRole("button", { name: "Vergrößern" })).toHaveAttribute("aria-pressed", "false");
  await tippe();
  await expect(fenster.getByRole("button", { name: "Verkleinern" })).toBeVisible();
  await expect.poll(breite).toBeCloseTo(2.2, 1);
  await expect.poll(() => rahmen.evaluate((r) => r.scrollLeft)).toBeGreaterThan(0);
  await tippe();
  await expect.poll(breite).toBeCloseTo(1, 1);
  await page.keyboard.press("Escape");
  await expect(vorschau).toBeFocused();

  // Der Text handelt vom Sohn, also kommt er in dessen Lebensgeschichte und nicht zum neuen Vater.
  const lorenz = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Lorenz Muster" }) });
  await expect(lorenz.getByRole("checkbox", { name: /Lebensgeschichte von Johann Muster/ })).toBeChecked();
  await lorenz.getByRole("button", { name: "Übernehmen" }).click();
  const leute = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as Baum).personen);
  const geschichte = (vorname: string) => leute().find((p) => p.vorname === vorname && p.nachname === "Muster")?.notiz ?? "";
  await expect.poll(() => geschichte("Johann")).toContain("Nr. 7, in heutigem Deutsch:\nJohann wurde am 14. März 1868 geboren");
  expect(geschichte("Lorenz")).toBe("");
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect.poll(() => geschichte("Johann")).not.toContain("heutigem Deutsch");

  // Fehlt das Bild in Drive, bleibt der Fund bedienbar.
  google.dateien = google.dateien.filter((d) => !d.name.startsWith("fund-"));
  await page.reload();
  await expect(quelle).toBeVisible({ timeout: 15_000 });
  await quelle.scrollIntoViewIfNeeded();
  await expect(page.getByText("Das Bild dazu liegt nicht mehr in Google Drive.")).toBeVisible();
  await expect(page.getByText("Ein Text aus dem Kirchenbuch liegt nicht mehr in Google Drive und kommt nicht mit.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Übernehmen" }).first()).toBeEnabled();
});

test("Funde: reine Links zum Kirchenbuch gesammelt übernehmen", async ({ page, context }, info) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/funde");
  const link = (id: string, person: string, abweichend: string[] = []) => ({
    id, person, abweichend, sicherheit: "sicher", passt: ["Tag und Name stimmen überein"],
    quellen: [{ titel: `Taufbuch Musterdorf, ${id}`, link: `https://data.matricula-online.eu/de/beispiel/${id}` }],
  });
  const mitText = link("bild-1", "johann");
  Object.assign(mitText.quellen[0]!, { eintrag: "johann-taufe", textZu: "fund" });
  const datei = { ...funde, funde: [mitText, link("bild-2", "theresia"), link("bild-3", "johann", ["Das Alter passt nicht"]), link("bild-4", "johann")] };
  await page.getByLabel("Datei mit den Funden").setInputFiles({ name: "funde.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(datei)) });
  await expect(page.getByRole("heading", { name: "3 Links zum Kirchenbuch" })).toBeVisible();
  // Zwei der drei Links gehören zu derselben Person.
  await expect(page.getByText("Für 2 Personen, die schon im Stammbaum stehen.")).toBeVisible();
  await page.getByText("Links ansehen").click();
  await expect(page.getByRole("link", { name: "Taufbuch Musterdorf, bild-2, neues Fenster" })).toHaveAttribute("href", /bild-2$/);
  await expect(page.getByText("Taufbuch Musterdorf, bild-3")).toHaveCount(0);
  await pruefeLesbarkeit(page);
  await page.screenshot({ path: info.outputPath("links.png"), fullPage: true });

  const alle = page.getByRole("button", { name: "Alle Links übernehmen" });
  const links = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as Baum).personen).flatMap((p) => p.kirchenbuch ?? []);
  await expect(page.getByRole("checkbox", { name: "Text in heutigem Deutsch in die Lebensgeschichte mitnehmen" })).toBeChecked();
  await alle.click();
  await expect(page.getByText("3 Links zum Kirchenbuch übernommen.", { exact: true }).first()).toBeVisible();
  await expect(alle).toHaveCount(0);
  await expect.poll(() => links().length).toBe(3);
  expect(google.finde("stammbaum.json")[0]!.inhalt).toContain("bild-1, in heutigem Deutsch:");
  // Was widerspricht, wartet weiter auf eine eigene Entscheidung.
  await expect(page.getByText("3 von 4 entschieden")).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(alle).toBeVisible();
  await expect.poll(() => links().length).toBe(0);
});
