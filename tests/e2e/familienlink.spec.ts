import { expect, test } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

test("Familien-Link: erstellen, ohne Anmeldung lesen, abschalten", async ({ page, context, browser }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);

  await page.goto("./#/teilen");
  await expect(page.getByLabel(/^Mindestens/)).toHaveValue(/^\w+-\w+-\w+-\w+-\d\d$/);
  await page.getByLabel(/^Mindestens/).fill("Haus-Baum-Wiese-12");
  const schalter = page.getByRole("switch", { name: /^Geschichte von/ }).first();
  const wer = (await schalter.getAttribute("aria-label"))!.replace(/^Geschichte von | freigeben$/g, "");
  await schalter.click();
  // Alle übrigen auf einmal, die heiklen nur einzeln.
  await page.getByRole("button", { name: "Alle auswählen" }).click();
  await expect(page.getByRole("alertdialog", { name: /Geschichten? freigeben\?/ })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Auswählen", exact: true }).click();
  await expect(page.getByRole("button", { name: "Alle auswählen" })).toBeDisabled();
  await page.getByRole("button", { name: "Alle abwählen" }).click();
  await expect(page.getByText(/Freigegeben: 0 von/)).toBeVisible();
  await page.getByRole("switch", { name: `Geschichte von ${wer} freigeben` }).click();
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.")).toBeVisible({ timeout: 15_000 });
  // Oben im Kasten und gleich unter der Meldung.
  await expect(page.getByRole("button", { name: "Link kopieren" })).toHaveCount(2);
  await expect(page.getByRole("link", { name: "WhatsApp" }).first()).toHaveAttribute("href", /Hier%20ist%20unser%20Stammbaum%20zum%20Ansehen.*%23%2Ff%2Fd\d+$/);
  await expect(page.getByRole("img", { name: "QR-Code mit dem Link" })).toBeVisible();
  await pruefeLesbarkeit(page);
  const adresse = await page.getByText(/#\/f\/d\d+$/).innerText();

  // Im Drive liegt nichts Lesbares.
  const datei = google.finde("familien-link.bin")[0]!;
  expect(datei.offen).toBe(true);
  expect(datei.roh!.includes("Muster")).toBe(false);
  expect(google.finde("stammbaum.json")[0]!.offen).toBeUndefined();

  const fremdes = await browser.newContext(test.info().project.use);
  await google.richteEin(fremdes);
  const gast = await fremdes.newPage();
  const angemeldet: string[] = [];
  gast.on("request", (r) => {
    if (r.url().includes("accounts.google.com") || r.headers().authorization) angemeldet.push(r.url());
  });
  await gast.goto(adresse);
  await expect(gast.getByRole("heading", { level: 1, name: "Willkommen in der Familie" })).toBeVisible();
  await pruefeLesbarkeit(gast);
  await gast.getByLabel("Passwort").fill("falsch-falsch");
  await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
  await expect(gast.getByRole("alert")).toContainText("passt nicht", { timeout: 15_000 });
  await gast.getByLabel("Passwort").fill("haus baum wiese 12");
  await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible({ timeout: 15_000 });
  await pruefeLesbarkeit(gast);
  await (await suchfeld(gast)).fill("Peter Mus");
  await gast.getByRole("option", { name: /Peter Muster/ }).click();
  await expect(gast).toHaveURL(/#\/baum\//);
  await expect(gast.getByRole("button", { name: /hinzufügen/ })).toHaveCount(0);
  await gast.goto(adresse.replace(/#.*/, "#/"));
  await expect(gast.getByRole("heading", { level: 1, name: "Hallo Peter!" })).toBeVisible({ timeout: 15_000 });

  // Freigegebene Geschichte ist da, ändern geht nirgends.
  await (await suchfeld(gast)).fill(wer);
  await gast.getByRole("option").first().click();
  await expect(gast.getByRole("heading", { name: "Lebensgeschichte" })).toBeVisible();
  await expect(gast.getByRole("link", { name: "Bearbeiten", exact: true })).toHaveCount(0);
  await expect(gast.getByRole("button", { name: /hinzufügen|Heirat|Notiz/ })).toHaveCount(0);
  await pruefeLesbarkeit(gast);
  const person = gast.url();
  // Neue Links zeigen von Lebenden das Geburtsdatum, sonst nichts dazu.
  await (await suchfeld(gast)).fill("Peter Mus");
  await gast.getByRole("option", { name: /Peter Muster/ }).first().click();
  await expect(gast.getByText("Hier zeigt der Link nur Name, Foto, Geburtsdatum und Verwandtschaft.")).toBeVisible();
  await page.getByRole("switch", { name: "Geburtsdaten von Lebenden zeigen" }).click();
  await page.getByRole("button", { name: "Änderungen übernehmen" }).click();
  await expect(page.getByText("Der Link zeigt jetzt den neuesten Stand.")).toBeVisible({ timeout: 15_000 });
  await gast.reload();
  await expect(gast.getByText("Hier zeigt der Link nur Name, Foto und Verwandtschaft.")).toBeVisible({ timeout: 15_000 });
  // Den Kalender gibt es für Gäste nie, auch nicht über die Adresse.
  await gast.goto(gast.url().replace(/#.*/, "#/geburtstage"));
  await expect(gast.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(gast.getByRole("heading", { name: "Geburtstagskalender" })).toHaveCount(0);
  await expect(gast.getByRole("link", { name: "Geburtstagskalender" })).toHaveCount(0);
  await gast.goto(`${person}/bearbeiten`);
  await expect(gast.getByRole("heading", { level: 1, name: "Hallo Peter!" })).toBeVisible();
  expect(angemeldet).toEqual([]);

  // Ein Lesezeichen auf die Seite führt auch in einem neuen Fenster wieder hierher.
  const zweites = await fremdes.newPage();
  await zweites.goto(adresse.replace(/#.*/, ""));
  await expect(zweites.getByRole("heading", { level: 1, name: "Hallo Peter!" })).toBeVisible({ timeout: 15_000 });

  // Was am Link umgestellt, aber nicht übernommen ist, gilt nicht; das sagt die App vor dem Weggehen.
  await page.getByRole("switch", { name: "Gäste können Ergänzungen vorschlagen" }).click();
  await page.getByRole("link", { name: /^Start(seite)?$/ }).filter({ visible: true }).first().click();
  await expect(page.getByRole("alertdialog", { name: "Änderungen speichern?" })).toContainText("Die Änderungen am Link sind noch nicht übernommen");
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  // Speichern geht gleich in der Rückfrage und führt dann weiter.
  await page.getByRole("link", { name: /^Start(seite)?$/ }).filter({ visible: true }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Speichern" }).click();
  await expect(page).not.toHaveURL(/teilen/);
  await page.goto("./#/teilen");
  await expect(page.getByRole("switch", { name: "Gäste können Ergänzungen vorschlagen" })).not.toBeChecked();
  await page.getByRole("button", { name: "Link abschalten" }).click();
  await page.getByRole("button", { name: "Abschalten", exact: true }).click();
  await expect(page.getByText("Der Link ist abgeschaltet.")).toBeVisible();
  expect(google.finde(/^familien-link/)).toHaveLength(0);
  await gast.reload();
  await expect(gast.getByRole("alert")).toContainText("gilt nicht mehr");
  await fremdes.close();
});

test("Familien-Link folgt Änderungen nach fünf Minuten Ruhe, auch denen von anderen", async ({ page, context }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.clock.install();
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/teilen");
  const schalter = page.getByRole("switch", { name: /^Geschichte von/ }).first();
  const wer = (await schalter.getAttribute("aria-label"))!.replace(/^Geschichte von | freigeben$/g, "");
  await schalter.click();
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.")).toBeVisible({ timeout: 15_000 });
  const freigegeben = () => Object.values((JSON.parse(google.finde("familien-link.json")[0]!.inhalt) as { texte: Record<string, string> }).texte);
  const ersterText = freigegeben()[0]!;
  const stand = () => (JSON.parse(google.finde("familien-link.json")[0]!.inhalt) as { fassung: string }).fassung;
  const fassung = () => google.finde("stammbaum.json")[0]!.headRevisionId!;
  const speichereNotiz = async (text: string) => {
    const vorher = fassung();
    await page.goto("./#/personen");
    await page.getByRole("main").getByRole("link", { name: new RegExp(`^${wer}`) }).first().click();
    await page.getByRole("link", { name: "Bearbeiten", exact: true }).first().click();
    await oeffneAbschnitt(page, "Lebensgeschichte");
    await page.getByRole("textbox", { name: "Lebensgeschichte" }).fill(text);
    await page.getByRole("button", { name: "Speichern und schließen" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: wer })).toBeVisible();
    await expect.poll(async () => { await page.clock.fastForward(1000); return fassung(); }).not.toBe(vorher);
  };
  const erste = stand();
  await speichereNotiz("Erste Fassung.");
  await page.clock.fastForward(4 * 60_000);
  // Eine weitere Änderung: Das Warten beginnt von vorn.
  await speichereNotiz("Zweite Fassung.");
  await page.clock.fastForward(4 * 60_000);
  expect(stand()).toBe(erste);
  await page.clock.fastForward(2 * 60_000);
  await expect.poll(stand, { timeout: 15_000 }).toBe(fassung());

  // Die geänderte Geschichte geht erst nach einem Ja hinaus.
  expect(freigegeben()).toEqual([ersterText]);
  await page.goto("./#/");
  await expect(page.getByText("Eine Lebensgeschichte wurde geändert.", { exact: false })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Durchsehen" }).click();
  const geaendert = page.getByRole("region", { name: "Geänderte Lebensgeschichten" });
  await geaendert.getByText(wer).first().click();
  await expect(geaendert.getByText("Zweite Fassung.")).toBeVisible();
  await expect(geaendert.getByText(ersterText)).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Jetzt aktualisieren" }).click();
  // Nichts freigegeben: Die Meldung sagt, dass Gäste noch die frühere Fassung sehen.
  await expect(page.getByText("nur 1 geänderte Lebensgeschichte noch in der früheren Fassung")).toBeVisible({ timeout: 15_000 });
  expect(freigegeben()).toEqual([ersterText]);
  if (process.env.BILDER) { await geaendert.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.BILDER}/${test.info().project.name}-3-geschichten.png` }); }
  await geaendert.getByRole("button", { name: /^Für Gäste freigeben/ }).click();
  await expect(geaendert.getByText("Neue Fassung ausgewählt")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Änderungen übernehmen" }).click();
  await expect(geaendert).toBeHidden({ timeout: 15_000 });
  expect(freigegeben()).toEqual(["Zweite Fassung."]);
  await page.goto("./#/");
  await expect(page.getByRole("link", { name: "Durchsehen" })).toHaveCount(0);

  // Jemand anderer hat vor einer Stunde gespeichert, als hier die App zu war.
  const datei = google.finde("stammbaum.json")[0]!;
  const baum = JSON.parse(datei.inhalt) as { meta: { geaendert: string } };
  baum.meta.geaendert = new Date(Date.now() - 3_600_000).toISOString();
  google.aendere(datei.id, JSON.stringify(baum));
  await page.goto("./");
  await page.reload();
  await expect.poll(stand, { timeout: 15_000 }).toBe(fassung());
});

test("Zweig teilen: eigener Link zeigt nur die Nachkommen, der andere bleibt", async ({ page, context, browser, isMobile }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/teilen");
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.")).toBeVisible({ timeout: 15_000 });
  // Oben im Kasten und gleich unter der Meldung.
  await expect(page.getByRole("button", { name: "Link kopieren" })).toHaveCount(2);

  await page.goto("./#/zusammen");
  await page.getByPlaceholder("Zweig ab …").fill("Peter Mus");
  await page.getByRole("option", { name: /^Peter Muster/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Zweig Peter Muster teilen" })).toBeVisible();
  const zahl = page.getByText(/^Der Link zeigt \d+ Person/);
  const vorher = await zahl.innerText();
  const schalter = page.getByRole("switch", { name: /Eltern, Großeltern/ });
  await schalter.click();
  await expect(zahl).not.toHaveText(vorher);
  await schalter.click();
  await expect(zahl).toHaveText(vorher);
  await page.getByLabel(/^Mindestens/).fill("Zweig-Baum-Wiese-34");
  await page.getByRole("radio", { name: /^Auch Lebensdaten/ }).check();
  await expect(page.getByRole("button", { name: "Person ausnehmen" })).toBeVisible();
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.")).toBeVisible({ timeout: 15_000 });
  // Oben im Kasten und gleich unter der Meldung.
  await expect(page.getByRole("button", { name: "Link kopieren" })).toHaveCount(2);
  await pruefeLesbarkeit(page);
  expect(google.finde(/^familien-link.*bin$/)).toHaveLength(2);

  const fremdes = await browser.newContext(test.info().project.use);
  await google.richteEin(fremdes);
  const gast = await fremdes.newPage();
  await gast.goto(await page.getByText(/#\/f\/d\d+$/).innerText());
  await gast.getByLabel("Passwort").fill("zweig baum wiese 34");
  await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible({ timeout: 15_000 });
  const suche = await suchfeld(gast);
  await suche.fill("Johann Muster");
  await expect(gast.getByRole("option", { name: /^Johann Muster/ })).toHaveCount(0);
  await suche.fill("Peter Mus");
  await gast.getByRole("option", { name: /^Peter Muster/ }).first().click();
  await expect(gast).toHaveURL(/#\/baum\//);
  // Peter lebt; seine Lebensdaten zeigt nur dieser Link.
  await gast.goto(gast.url().replace("/baum/", "/person/"));
  await expect(gast.getByText("28. Juni 1960", { exact: false }).first()).toBeVisible();

  // Die Seite für Bearbeiter gibt es für Gäste nicht, und „Das bin ich nicht“ gilt auch nach dem Neuladen.
  await gast.goto(gast.url().replace(/#.*/, "#/bearbeiter"));
  await expect(gast).toHaveURL(/#\/$/);
  await gast.getByRole("button", { name: "Das bin ich nicht" }).click();
  await gast.reload();
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible({ timeout: 15_000 });
  await gast.getByRole("button", { name: "Ich stehe nicht drin oder schaue nur" }).click();
  await expect(gast.getByRole("link", { name: "Zum Stammbaum" })).toBeVisible();
  await expect(gast.getByRole("heading", { name: "Wen suchst du?" })).toBeVisible({ visible: !isMobile });
  await expect(gast.getByRole("link", { name: "Datenschutz" })).toBeVisible({ visible: !isMobile });
  await pruefeLesbarkeit(gast);
  await gast.getByRole("button", { name: "Doch meinen Namen suchen" }).click();
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible();
  await fremdes.close();

  // Abschalten trifft nur den Zweig.
  await page.getByRole("button", { name: "Link abschalten" }).click();
  await page.getByRole("button", { name: "Abschalten", exact: true }).click();
  await expect(page.getByText("Der Link ist abgeschaltet.")).toBeVisible();
  expect(google.finde(/^familien-link/).map((d) => d.name).sort()).toEqual(["familien-link.bin", "familien-link.json"]);
});

test("Familien-Link gleich nach dem Einlesen geöffnet: wartet, bis der Stammbaum in Drive liegt", async ({ page, context }) => {
  const google = new FalschesGoogle();
  await google.richteEin(context);
  // Langsames Netz: Die Datei ist noch unterwegs, wenn die Seite schon offen ist.
  await context.route("https://www.googleapis.com/upload/**", async (r) => {
    await new Promise((weiter) => setTimeout(weiter, 1500));
    await r.fallback();
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(page.getByText("31 Personen · 10 Familien")).toBeVisible();
  await page.goto("./#/teilen");
  await expect(page.getByRole("heading", { level: 1, name: "Familien-Link" })).toBeVisible();
  expect(google.finde("stammbaum.json")).toHaveLength(0);
  await expect(page.getByRole("button", { name: "Link erstellen" })).toBeVisible({ timeout: 10_000 });
});
