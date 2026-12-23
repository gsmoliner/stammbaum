import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

// Geburtstag von Johann Muster in den Musterdaten.
const GEBURT = { j: 1868, m: 3, t: 14 };

const SEITEN = {
  Startseite: "./",
  Personenkarte: "./#/person/p_maria",
  "Person ohne Angaben": "./#/person/p_ignaz",
  Bearbeiten: "./#/person/p_maria/bearbeiten",
  Baum: "./#/baum/p_friedrich",
  "Baum mit leeren Feldern": "./#/baum/p_johann",
  "Großer Baum": "./#/baum/p_friedrich?gross=1",
  "Ganzer Stammbaum": "./#/baum/alle",
  "Alle Personen": "./#/personen",
  Verwandtschaft: "./#/verwandt/p_peter/p_rosa",
  "Verwandtschaft über eine Ehe": "./#/verwandt/p_ingrid/p_rosa",
  Mehr: "./#/mehr",
  Daten: "./#/daten",
};

for (const [name, adresse] of Object.entries(SEITEN)) {
  test(`${name}: keine fremden Server, gut lesbar, kein seitliches Rollen`, async ({ page }) => {
    const fremd: string[] = [];
    const fehler: string[] = [];
    page.on("request", (anfrage) => {
      const url = new URL(anfrage.url());
      if (url.protocol.startsWith("http") && url.hostname !== "localhost") fremd.push(anfrage.url());
    });
    page.on("pageerror", (e) => fehler.push(e.message));

    await page.goto(adresse);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await pruefeLesbarkeit(page);
    expect(fremd).toEqual([]);
    expect(fehler).toEqual([]);
  });
}

async function suche(page: Page, text: string) {
  await page.getByRole("button", { name: /Schnellsuche|Person suchen/ }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("combobox").fill(text);
}

test("Suche verzeiht Tippfehler und führt zur Person", async ({ page }) => {
  await page.goto("./");
  await suche(page, "Freidrich");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
});

test("Bearbeiten: Datum wird gedeutet, gespeichert und lässt sich rückgängig machen", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  const datum = page.getByRole("group", { name: "Geburt" }).getByLabel("Datum");
  await datum.fill("um 1961");
  await expect(page.getByText("Verstanden als „um 1961“")).toBeVisible();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("* um 1961 · Beispielbach")).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByText("* 1962 · Beispielbach")).toBeVisible();
});

test("ungespeicherte Änderungen gehen nicht unbemerkt verloren", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Beruf").fill("Tischler");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("alertdialog", { name: "Änderungen verwerfen?" })).toBeVisible();
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(page.getByLabel("Beruf")).toHaveValue("Tischler");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten" })).toBeVisible();

  // Dasselbe mit dem Zurück-Knopf des Browsers.
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Beruf").fill("Tischler");
  await page.goBack();
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(page.getByLabel("Beruf")).toHaveValue("Tischler");
  await page.goBack();
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten" })).toBeVisible();
});

test("Kind hinzufügen, danach löschen und wiederherstellen", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Kind", exact: true }).click();
  await page.getByLabel("Vorname").fill("Lena");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("link", { name: /Lena Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lena Muster" })).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByRole("button", { name: "Person löschen" }).click();
  await page.getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Familie Muster" })).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await suche(page, "Lena");
  await expect(page.getByRole("option", { name: /Lena Muster/ })).toBeVisible();
});

test("Baum: leeres Feld ergänzt den Vater, neue Mitte lässt sich wählen", async ({ page }) => {
  await page.goto("./#/baum/p_johann?gross=1");
  await page.getByRole("button", { name: "Vater hinzufügen für Johann Muster" }).click();
  await page.getByLabel("Vorname").fill("Matthias");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("button", { name: /^Matthias Muster/ }).click();
  await page.getByRole("button", { name: "In die Mitte stellen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Matthias Muster" })).toBeVisible();
  await page.getByRole("button", { name: "Vergrößern" }).click();
  await page.getByRole("button", { name: "Ansicht zurücksetzen" }).click();
});

test("Alle Personen: nach Nachname filtern, der Filter bleibt beim Zurückgehen", async ({ page }) => {
  await page.goto("./#/personen");
  await expect(page.getByText("31 Personen")).toBeVisible();
  await page.getByLabel("Nachname").selectOption("Muster");
  await expect(page.getByText("31 Personen")).toBeHidden();
  await page.getByRole("main").getByRole("link", { name: /Friedrich Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Nachname")).toHaveValue("Muster");
});

test("Ganzer Stammbaum: alle sind da, von dort zum Zweig einer Person", async ({ page }) => {
  await page.goto("./#/baum/alle?person=p_johann");
  const bild = page.getByRole("group", { name: /^Ganzer Stammbaum/ });
  await expect(bild.locator("button[aria-pressed]")).toHaveCount(31);
  await bild.getByRole("button", { name: /^Johann Muster/ }).click();
  await page.getByRole("button", { name: "Nur diesen Zweig zeigen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Johann Muster" })).toBeVisible();
});

test("Heirat eintragen, dann die Verbindung lösen und aus dem Papierkorb zurückholen", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  await page.getByLabel("Vorname").fill("Emil");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("button", { name: "Heirat, Kinder, Notiz" }).last().click();
  const dialog = page.getByRole("dialog");
  await pruefeLesbarkeit(page);
  await dialog.getByRole("group", { name: "Heirat" }).getByLabel("Datum").fill("Mai 1990");
  await dialog.getByLabel("Notiz zur Familie").fill("Beim Tanzen kennengelernt.");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("geheiratet Mai 1990")).toBeVisible();
  await expect(page.getByText("Beim Tanzen kennengelernt.")).toBeVisible();

  await page.getByRole("button", { name: "Heirat, Kinder, Notiz" }).last().click();
  await dialog.getByRole("button", { name: /^Verknüpfung mit Emil/ }).click();
  await expect(dialog.getByText("Damit bleibt keine Verbindung übrig.")).toBeVisible();
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("geheiratet Mai 1990")).toBeHidden();

  await page.goto("./#/daten");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: /^Verbindung .* wiederherstellen/ }).click();
  await expect(page.getByText("Der Papierkorb ist leer.")).toBeVisible();
  await page.goto("./#/person/p_monika");
  await expect(page.getByText("geheiratet Mai 1990")).toBeVisible();
});

test("Bearbeiten: Uhrzeit, Alter und Telefon", async ({ page }) => {
  await page.goto("./#/person/p_ignaz/bearbeiten");
  const tod = page.getByRole("group", { name: "Tod", exact: true });
  await tod.getByRole("button", { name: /^Mehr Angaben/ }).click();
  await tod.getByLabel("Uhrzeit").fill("07:30");
  await tod.getByLabel("Alter, falls ein Datum fehlt").fill("83");
  await page.getByRole("button", { name: "Weiteres Ereignis" }).click();
  const wohnort = page.getByRole("group", { name: "Wohnort" });
  await wohnort.getByRole("button", { name: /^Mehr Angaben/ }).click();
  await wohnort.getByLabel("Telefon").fill("01 000 00");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("wurde 83 Jahre alt")).toBeVisible();
  await expect(page.getByText("07:30 Uhr")).toBeVisible();
  await expect(page.getByText("Telefon 01 000 00")).toBeVisible();
});

test("zurückfinden: Knopf mit Namen, Filter, Rollposition und Spur", async ({ page, isMobile }) => {
  await page.goto("./#/personen");
  await page.getByLabel("Nachname").selectOption("Muster");
  const letzte = page.getByRole("main").getByRole("listitem").last().getByRole("link");
  await letzte.scrollIntoViewIfNeeded();
  const vorher = await page.evaluate(() => window.scrollY);
  await letzte.click();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Alle Personen");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  const weg = page.getByRole("navigation", { name: "Weg" }).filter({ visible: true });
  await weg.getByRole("button", { name: "Zurück zu „Alle Personen“" }).click();
  await expect(page.getByLabel("Nachname")).toHaveValue("Muster");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(vorher);

  await page.getByRole("main").getByRole("link", { name: /Friedrich Muster/ }).click();
  await page.getByRole("link", { name: /Peter Muster/ }).filter({ visible: true }).last().click();
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await expect(weg.getByRole("button", { name: "Zurück zu Friedrich Muster" })).toBeVisible();
  if (!isMobile) {
    await weg.getByRole("list").getByRole("link", { name: "Friedrich Muster" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
  }
  await weg.getByRole("link", { name: /^Zur Stammperson/ }).click();
  await expect(weg.getByRole("button", { name: /^Zurück zu / })).toBeVisible();
});

test("Baum: Ausschnitt und Auswahl sind beim Zurückgehen unverändert", async ({ page }) => {
  await page.goto("./#/baum/p_friedrich?gross=1");
  const bild = page.getByRole("group", { name: /^Stammbaum, mit/ });
  const lage = () => bild.locator("> div").first().evaluate((e) => e.style.transform);
  await page.getByRole("button", { name: "Vergrößern" }).click();
  await page.getByRole("button", { name: "Vergrößern" }).click();
  await bild.getByRole("button", { name: /^Friedrich Muster/ }).click();
  const vorher = await lage();
  await page.getByRole("link", { name: "Ganze Karte" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("link", { name: "Ganze Karte" })).toBeVisible();
  expect(await lage()).toBe(vorher);
});

test("nach dem Speichern führt Zurück nicht wieder ins Formular", async ({ page }) => {
  await page.goto("./#/baum/p_friedrich");
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Beruf").fill("Tischler");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Tischler")).toBeVisible();
  await page.getByRole("button", { name: "Zurück zum Stammbaum von Friedrich Muster" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Friedrich Muster" })).toBeVisible();
});

test("Handy: Familienansicht, Antippen rückt in die Mitte, großer Baum im Vollbild", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Am PC gibt es nur den großen Baum.");
  await page.goto("./#/baum/p_friedrich");
  const titel = (name: string) => page.getByRole("heading", { level: 1, name: `Stammbaum von ${name}` });
  await page.getByRole("button", { name: "Weitere Ehe mit Gertrude Muster" }).click();
  await page.getByRole("main").getByRole("link", { name: /Peter Muster/ }).click();
  await expect(titel("Peter Muster")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: /Friedrich Muster/ }).click();
  await expect(titel("Friedrich Muster")).toBeVisible();
  await page.getByRole("button", { name: /Geschwister$/ }).click();
  await pruefeLesbarkeit(page);
  await page.goBack();
  await expect(titel("Peter Muster")).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("button", { name: /Geschwister$/ })).toHaveAttribute("aria-expanded", "true");

  await page.getByRole("link", { name: "Großer Baum" }).click();
  const flaeche = page.getByRole("group", { name: /^Stammbaum, mit/ });
  expect(await flaeche.boundingBox()).toMatchObject({ x: 0, y: 0, ...page.viewportSize() });
  await page.getByRole("button", { name: "Partner zeigen" }).click();
  await expect(flaeche.getByRole("button", { name: /Gertrude Muster/ })).toBeHidden();
  await flaeche.getByRole("button", { name: /^Peter Muster/ }).click();
  await page.getByRole("button", { name: "In die Mitte stellen" }).click();
  await expect(titel("Peter Muster")).toBeVisible();
  await expect(flaeche).toBeVisible();
  await page.getByRole("button", { name: "Familie", exact: true }).click();
  await expect(flaeche).toBeHidden();
  await expect(titel("Peter Muster")).toBeVisible();
});

test("Wie sind wir verwandt: von der Karte aus wählen, tauschen", async ({ page }) => {
  await page.goto("./#/person/p_peter");
  await page.getByRole("link", { name: "Wie sind wir verwandt?" }).click();
  await page.getByRole("button", { name: /^Erste Person/ }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Rosa Mus");
  await page.getByRole("option", { name: /Rosa Muster/ }).click();
  await expect(page.getByText("Peter Muster ist der Neffe von Rosa Muster.")).toBeVisible();
  await page.getByRole("button", { name: "Personen tauschen" }).click();
  await expect(page.getByText("Rosa Muster ist die Tante von Peter Muster.")).toBeVisible();
});

test("Heute in der Familie: Gedenktage zum heutigen Datum", async ({ page }) => {
  await page.clock.setFixedTime(new Date(GEBURT.j + 100, GEBURT.m - 1, GEBURT.t, 12));
  await page.goto("./");
  const tage = page.getByRole("region", { name: "Heute in der Familie" });
  await expect(tage.getByText("vor 100 Jahren geboren").first()).toBeVisible();
});

test("Vorlesen nur mit einer Stimme dieses Geräts", async ({ page }) => {
  await page.addInitScript(() => {
    const stimmen = [{ lang: "de-DE", localService: false, name: "Netz" }];
    const gesagt: string[] = [];
    const rufe: (() => void)[] = [];
    Object.defineProperty(window, "speechSynthesis", {
      value: { getVoices: () => stimmen, speak: (a: { text: string }) => gesagt.push(a.text), cancel: () => {}, addEventListener: (_: string, f: () => void) => rufe.push(f), removeEventListener: () => {} },
    });
    Object.assign(window, { SpeechSynthesisUtterance: function (this: { text: string }, text: string) { this.text = text; }, gesagt, eigene: () => { stimmen.push({ lang: "de-AT", localService: true, name: "Gerät" }); rufe.forEach((f) => f()); } });
  });
  await page.goto("./#/person/p_maria");
  await expect(page.getByRole("heading", { name: "Lebensgeschichte" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Vorlesen" })).toBeHidden();
  await page.evaluate(() => (window as unknown as { eigene: () => void }).eigene());
  await page.getByRole("button", { name: "Vorlesen" }).click();
  await expect(page.getByRole("button", { name: "Vorlesen beenden" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { gesagt: string[] }).gesagt.length)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Vorlesen beenden" }).click();
  await expect(page.getByRole("button", { name: "Vorlesen", exact: true })).toBeVisible();
});
