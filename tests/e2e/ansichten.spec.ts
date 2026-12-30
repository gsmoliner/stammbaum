import { expect, test, type Locator, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

/** Menü „Ansicht“ über den Stammbäumen und Schaubildern; am Handy steht darin auch die Zeichenerklärung. */
const ansichtsmenue = (page: Page) => page.getByRole("button", { name: "Ansicht", exact: true });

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
  "Älteste Vorfahren": "./#/aelteste/p_peter",
  Fächer: "./#/faecher/p_peter",
  Leiter: "./#/faecher/p_friedrich?art=leiter",
  Doppelfächer: "./#/faecher/p_friedrich?art=doppel",
  Lebenslinien: "./#/faecher/p_karl?art=leben",
  Herkunft: "./#/faecher/p_peter?art=herkunft",
  "Im gleichen Alter": "./#/faecher/p_peter?art=alter",
  "Wanderung ohne Orte": "./#/faecher/p_peter?art=wanderung",
  "Gesichter ohne Fotos": "./#/faecher/p_peter?art=gesichter",
  Namenserbe: "./#/faecher/p_peter?art=namen",
  Zeitleiste: "./#/zeitleiste/p_friedrich",
  Diashow: "./#/diashow/p_friedrich",
  Familienfilm: "./#/film/p_peter",
  "Händedruck-Kette": "./#/kette/p_peter",
  Geburtstagskalender: "./#/geburtstage",
  Höfe: "./#/hoefe",
  "Ein Hof": "./#/hof/Lindenhof",
  "Fotowand ohne Fotos": "./#/fotowand",
  "Familie in Zahlen": "./#/zahlen",
  "Teilen und mitarbeiten": "./#/zusammen",
  "Familien-Link": "./#/teilen",
  Mehr: "./#/mehr",
  Einstellungen: "./#/einstellungen",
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
  await (await suchfeld(page)).fill(text);
}

test("Suche verzeiht Tippfehler und führt zur Person", async ({ page }) => {
  await page.goto("./");
  await suche(page, "Freidrich");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
});

test("Bearbeiten: Datum wird gedeutet, gespeichert und lässt sich rückgängig machen", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Leben");
  const datum = page.getByRole("group", { name: "Geburt" }).getByLabel("Datum");
  await datum.fill("um 1961");
  await expect(page.getByText("Verstanden als „um 1961“")).toBeVisible();
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  const weg = page.getByRole("list", { name: "Lebensweg" });
  await expect(weg.getByText("um 1961", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(weg.getByText("1962", { exact: true })).toBeVisible();
});

test("ungespeicherte Änderungen gehen nicht unbemerkt verloren", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("alertdialog", { name: "Änderungen speichern?" })).toBeVisible();
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(page.getByLabel("Beruf", { exact: true })).toHaveValue("Tischler");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten", exact: true })).toBeVisible();

  // Dasselbe mit dem Zurück-Knopf des Browsers.
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  // Am Handy führt der erste Schritt zurück zur Liste der Abschnitte.
  if (isMobile) {
    await page.goBack();
    await expect(page.getByRole("navigation", { name: "Abschnitte" })).toBeVisible();
  }
  await page.goBack();
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await expect(page.getByLabel("Beruf", { exact: true })).toHaveValue("Tischler");
  if (isMobile) await page.goBack();
  await page.goBack();
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten", exact: true })).toBeVisible();
});

test("Kind hinzufügen, danach löschen und wiederherstellen", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Kind", exact: true }).click();
  await page.getByLabel("Vorname").fill("Lena");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("link", { name: /Lena Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lena Muster" })).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await page.getByRole("button", { name: "Person löschen" }).click();
  await page.getByRole("button", { name: "Löschen", exact: true }).click();
  // Zurück zur Mutter, von der man kam.
  await expect(page).toHaveURL(/#\/person\/p_monika$/);
  await expect(page.getByRole("link", { name: /Lena Muster/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lena Muster" })).toBeVisible();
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

test("Alle Personen: zuletzt angesehene oben, beim Zurückgehen steht man an derselben Stelle", async ({ page }) => {
  await page.goto("./#/person/p_peter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Peter/);
  const menue = page.getByRole("navigation", { name: "Hauptmenü" }).filter({ visible: true });
  const punkt = menue.getByRole("link", { name: /Personen$/ });
  await expect(punkt).toHaveAttribute("aria-current", "page");
  await punkt.click();
  const zuletzt = page.getByRole("region", { name: "Zuletzt angesehen" });
  await expect(zuletzt.getByRole("listitem")).toHaveCount(1);
  await pruefeLesbarkeit(page);
  const letzte = page.getByRole("main").getByRole("listitem").last().getByRole("link");
  await letzte.scrollIntoViewIfNeeded();
  const vorher = (await letzte.boundingBox())!.y;
  await letzte.click();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Alle Personen");
  await page.goBack();
  await expect.poll(async () => Math.abs((await letzte.boundingBox())!.y - vorher)).toBeLessThan(2);
  await menue.getByRole("link", { name: /^Start/ }).click();
  await punkt.click();
  await expect(zuletzt.getByRole("listitem")).toHaveCount(2);
});

test("Kopf der Person: Schildchen führt zum Weg, Partnerin zur nächsten Person", async ({ page }) => {
  await page.goto("./#/person/p_johann");
  const kopf = page.locator("article > header");
  await expect(kopf.getByRole("list", { name: "Lebensweg" }).getByRole("listitem")).toHaveText([/Geboren14. März 1868/, /Verheiratet mitTheresia Muster/, /Gestorben2. November 1941.*wurde 73 Jahre alt/]);
  await kopf.getByRole("link", { name: "Großvater von Friedrich" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Wie sind wir verwandt?" })).toBeVisible();
  await page.goBack();
  await kopf.getByRole("link", { name: "Theresia Muster" }).click();
  await expect(kopf.getByRole("link", { name: "Großmutter von Friedrich" })).toBeVisible();
  // Mit sich selbst ist niemand verwandt.
  await page.goto("./#/person/p_friedrich");
  await expect(kopf.getByText("Hier beginnt der Stammbaum", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(kopf.getByRole("link", { name: "Hier beginnt der Stammbaum" })).toHaveCount(0);
  await expect(kopf.getByText("Heute", { exact: true })).toBeVisible();
});

test("Personenkarte am PC: ohne lange Geschichte steht der Lebenslauf links neben der Familie", async ({ page, isMobile }) => {
  test.skip(isMobile, "am Handy steht alles untereinander");
  await page.goto("./#/person/p_ignaz");
  const x = async (name: string) => (await page.getByRole("heading", { level: 2, name, exact: true }).boundingBox())!.x;
  for (const name of ["Lebensgeschichte", "Lebenslauf", "Fotos"]) expect(await x(name)).toBeLessThan((await x("Familie")) - 300);
  const y = async (el: Locator) => (await el.boundingBox())!.y;
  const zeile = page.getByRole("region", { name: "Mehr zu dieser Person" });
  expect(await y(zeile)).toBeGreaterThan(await y(page.locator("article > header")));
  expect(await y(zeile)).toBeLessThan(await y(page.getByRole("heading", { level: 2, name: "Familie", exact: true })));
  // Ohne Fotos bleibt eine Zeile: Überschrift und Knöpfe nebeneinander.
  const fotos = page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Fotos", exact: true }) });
  expect((await fotos.boundingBox())!.height).toBeLessThan(80);
  await zeile.getByRole("button", { name: "Mehr", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Änderungen" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Bearbeiten: der Hinweis zum Vulgonamen steht unter dem Feld, verdeckt und verschiebt nichts", async ({ page }) => {
  await page.goto("./#/person/p_peter/bearbeiten?abschnitt=name");
  const hinweis = page.getByText(/^Ordnet die Person dem Hof zu/);
  const rufname = page.getByLabel("Rufname");
  await expect(rufname).toBeVisible();
  await expect(hinweis).toBeVisible();
  const vorher = (await rufname.boundingBox())!.y;
  await page.getByLabel("Vulgoname (Hofname)").focus();
  await expect(hinweis).toBeVisible();
  expect((await rufname.boundingBox())!.y).toBe(vorher);
  await pruefeLesbarkeit(page);
});

test("Alte Adresse „Daten“ führt zu den Einstellungen, Seltenes ist zugeklappt", async ({ page }) => {
  await page.goto("./#/daten");
  await expect(page.getByRole("heading", { level: 1, name: "Einstellungen" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Datei herunterladen" })).toHaveCount(0);
  await page.getByRole("button", { name: "Selten gebraucht" }).click();
  await expect(page.getByRole("button", { name: "Datei herunterladen" })).toBeVisible();
  await pruefeLesbarkeit(page);
});

test("Ganzer Stammbaum: alle sind da, von dort zum Zweig einer Person", async ({ page }) => {
  await page.goto("./#/baum/alle?person=p_johann");
  const bild = page.getByRole("group", { name: /^Ganzer Stammbaum/ });
  await expect(bild.locator("button[aria-pressed]")).toHaveCount(31);
  await bild.getByRole("button", { name: /^Johann Muster/ }).click();
  await page.getByRole("button", { name: "Nur diesen Zweig zeigen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Johann Muster" })).toBeVisible();
});

test("Ganzer Stammbaum: Linien verfolgen, nach Familien getrennt mit Sprung zur zweiten Stelle", async ({ page }) => {
  await page.goto("./#/baum/alle?person=p_johann");
  const bild = page.getByRole("group", { name: /^Ganzer Stammbaum/ });
  await expect(bild.locator("[data-verfolgt]")).toHaveCount(0);
  await bild.getByRole("button", { name: /^Johann Muster/ }).click();
  await expect(bild.locator("[data-verfolgt] path").first()).toBeAttached();
  await page.getByRole("button", { name: "Details schließen" }).click();
  await expect(bild.locator("[data-verfolgt]")).toHaveCount(0);

  await ansichtsmenue(page).click();
  await page.getByRole("switch", { name: "Nach Familien getrennt" }).click();
  await expect(page.getByText(/31 Personen/).first()).toBeAttached();
  await pruefeLesbarkeit(page);
  await page.keyboard.press("Escape");
  const zeichen = bild.getByRole("button", { name: /^2× im Bild, zur Stelle bei den Eltern/ }).first();
  const person = (await zeichen.getAttribute("data-doppelt"))!;
  await zeichen.focus();
  await page.keyboard.press("Enter");
  const andere = bild.locator(`[data-person="${person} bei den Eltern"]`);
  await expect(andere).toContainText("gefunden");
  await expect(andere).toBeInViewport({ ratio: 0.99 });
  await pruefeLesbarkeit(page);
  // Je Gerät gemerkt.
  await page.reload();
  await expect(bild.locator("[data-doppelt]").first()).toBeAttached();
});

test("Partner übereinander: gilt im Baum, im ganzen Stammbaum und beim Poster, je Gerät gemerkt", async ({ page }) => {
  await page.goto("./#/baum/p_friedrich?gross=1");
  const paar = async (gruppe: RegExp, a: RegExp, b: RegExp) => {
    const bild = page.getByRole("group", { name: gruppe });
    const [x, y] = await Promise.all([a, b].map((name) => bild.locator("[data-person]").filter({ hasText: name }).first().boundingBox()));
    return { quer: Math.abs(x!.x - y!.x), tief: Math.abs(x!.y - y!.y) };
  };
  const imBaum = () => paar(/^Stammbaum, mit/, /Friedrich Muster/, /Ingrid Muster/);
  expect((await imBaum()).tief).toBeLessThan(1);
  await ansichtsmenue(page).click();
  const schalter = page.getByRole("switch", { name: "Partner übereinander" });
  await schalter.click();
  await expect(schalter).toBeChecked();
  await expect.poll(async () => (await imBaum()).quer).toBeLessThan(1);
  await pruefeLesbarkeit(page);
  // Liegend stehen Partner immer so, dort fehlt der Schalter.
  await page.getByLabel("Richtung").selectOption("rechts");
  await expect(schalter).toHaveCount(0);
  // Mit der Richtung beginnt die Ansicht neu, das Menü ist dann zu.
  await ansichtsmenue(page).click();
  await page.getByLabel("Richtung").selectOption("hoch");
  await pruefeLesbarkeit(page);

  await page.goto("./#/baum/alle?person=p_johann");
  await expect.poll(async () => (await paar(/^Ganzer Stammbaum/, /Johann Muster/, /Theresia Muster/)).quer).toBeLessThan(1);
  await pruefeLesbarkeit(page);
  await page.goto("./#/poster");
  await expect(page.getByRole("switch", { name: "Partner übereinander" })).toBeChecked();
  await pruefeLesbarkeit(page);
});

test("Partner übereinander: Bei mehreren Partnern fragt ein einziges „+ Kind“, mit wem", async ({ page, isMobile }) => {
  await page.addInitScript(() => localStorage.setItem("partner-uebereinander", "an"));
  await page.goto("./#/baum/p_friedrich?gross=1");
  if (isMobile) await page.getByRole("group", { name: /^Stammbaum, mit/ }).locator("[data-person]").filter({ hasText: "Friedrich Muster" }).first().click();
  const kind = page.getByRole("button", { name: /^Kind hinzufügen für/ });
  // Am Handy liegen zuerst die Details darüber, bis man das Bild verschiebt.
  const druecke = () => (isMobile ? kind.press("Enter") : kind.click());
  const dialog = page.getByRole("dialog");
  await expect(kind).toHaveCount(1);
  await druecke();
  // Die Frage steht gleich im Formular, vorgewählt ist niemand.
  const mitWem = dialog.getByRole("radiogroup", { name: "Mit wem hat Friedrich Muster dieses Kind?" });
  await expect(mitWem.getByRole("radio")).toHaveCount(3);
  await expect(mitWem.getByRole("radio", { checked: true })).toHaveCount(0);
  await pruefeLesbarkeit(page);
  await mitWem.getByRole("radio", { name: "Gertrude Muster" }).check();
  await page.getByLabel("Vorname").fill("Kurt");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("main").getByText("Kurt Muster").first()).toBeVisible();
});

test("Heirat eintragen, dann die Verbindung lösen und aus dem Papierkorb zurückholen", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  await page.getByLabel("Vorname").fill("Emil");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("button", { name: "keine Hochzeit eingetragen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Verheiratet", exact: true }).click();
  await expect(dialog.getByLabel("Datum der Scheidung")).toHaveCount(0);
  await pruefeLesbarkeit(page);
  await dialog.getByLabel("Datum der Hochzeit").fill("Mai 1990");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await page.getByRole("button", { name: /^Notiz: / }).last().click();
  await dialog.getByLabel("Notiz zur Familie").fill("Beim Tanzen kennengelernt.");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("geheiratet Mai 1990")).toBeVisible();
  await expect(page.getByText("Beim Tanzen kennengelernt.")).toBeVisible();

  await page.getByRole("button", { name: /^Falsch zugeordnet\? / }).last().click();
  const loesen = dialog.getByRole("button", { name: "Verbindung lösen", exact: true });
  await expect(loesen).toBeDisabled();
  await dialog.getByRole("button", { name: /^Verknüpfung mit Emil/ }).click();
  await pruefeLesbarkeit(page);
  await page.getByRole("alertdialog", { name: "Sind die beiden geschieden?" }).getByRole("button", { name: "Steht irrtümlich hier" }).click();
  await expect(dialog.getByText("Damit bleibt keine Verbindung übrig.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await loesen.click();
  await expect(page.getByText("geheiratet Mai 1990")).toBeHidden();

  await page.goto("./#/einstellungen");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: /^Verbindung .* wiederherstellen/ }).click();
  await expect(page.getByText("Der Papierkorb ist leer.")).toBeVisible();
  await page.goto("./#/person/p_monika");
  await expect(page.getByText("geheiratet Mai 1990")).toBeVisible();
});

test("Baum: Alter, Verstorbene und Wohnort; Partner nachträglich verheiratet", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_peter");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  await page.getByLabel("Vorname").fill("Vera");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Vera/ }).first()).toBeVisible();

  await page.goto("./#/baum/p_peter");
  if (isMobile) {
    await page.getByRole("button", { name: "keine Hochzeit eingetragen" }).click();
  } else {
    await page.getByRole("button", { name: "Zeichenerklärung" }).click();
    const legende = page.getByRole("list", { name: "Zeichenerklärung" });
    await expect(legende).toContainText("keine Hochzeit eingetragen");
    await expect(page.locator('[data-person^="p_karl_"]')).toContainText("† 1978, mit 81");
    await expect(page.locator('[data-person^="p_friedrich_"]')).toContainText("Wohnort: Neustadt an der Probe");
    await page.getByRole("button", { name: /Peter Muster und Vera.*: keine Hochzeit eingetragen/ }).click();
  }
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Verheiratet", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Datum der Hochzeit").fill("1990");
  await dialog.getByLabel("Wie hieß Vera danach?").selectOption({ label: "Muster" });
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("button", { name: /keine Hochzeit eingetragen/ })).toHaveCount(0);
  await page.goto("./#/person/p_peter");
  await expect(page.getByText("geheiratet 1990")).toBeVisible();
  await page.getByRole("link", { name: /^V?\s*Vera/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Vera Muster" })).toBeVisible();
  await page.goto("./#/baum/p_peter");
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(page.getByRole("button", { name: /keine Hochzeit eingetragen/ }).first()).toBeVisible();
});

test("Baum: „+“ bei der gewählten Person trägt Kind und Partner richtig ein", async ({ page, isMobile }) => {
  const eintragen = async (vorname: string) => {
    await page.getByLabel("Vorname").fill(vorname);
    await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  };
  // Zwei Ehen: Das Kind kommt zu der, bei der man drückt.
  await page.goto("./#/baum/p_friedrich");
  if (isMobile) await page.getByRole("button", { name: "Weitere Ehe mit Gertrude Muster" }).click();
  await page.getByRole("button", { name: isMobile ? "Kind hinzufügen" : /^Kind hinzufügen für .*Gertrude/ }).last().click();
  await expect(page.getByRole("radio", { name: "Gertrude Muster" })).toBeChecked();
  await eintragen("Kurt");
  await expect(page.getByRole("main").getByText("Kurt Muster").first()).toBeVisible();

  // Ohne Partner stehen beide Möglichkeiten da, danach gibt es ein Paar.
  await page.goto("./#/baum/p_monika");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: /^Partner\/in hinzufügen/ }).click();
  await eintragen("Emil");
  await expect(page.getByRole("button", { name: /^Partner\/in hinzufügen/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Kind hinzufügen/ }).click();
  await expect(page.getByRole("radio", { name: "Emil" })).toBeChecked();
  await eintragen("Nora");
  await expect(page.getByRole("main").getByText("Nora Muster").first()).toBeVisible();

  // Auch im großen Baum und im Gesamtbild.
  await page.goto("./#/baum/alle");
  await page.getByRole("button", { name: /^Ignaz Muster/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Kind hinzufügen für Ignaz Muster" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Partner/in hinzufügen für Ignaz Muster" })).toBeVisible();
  if (!isMobile) return;
  await page.getByRole("complementary", { name: "Details zu Ignaz Muster" }).getByRole("button", { name: "Kind", exact: true }).click();
  await eintragen("Lena");
  await expect(page.getByRole("complementary", { name: "Details zu Ignaz Muster" }).getByText("Lena Muster")).toBeVisible();
});

for (const richtung of ["runter", "hoch", "rechts", "links"]) {
  test(`Ganzer Stammbaum, ${richtung}: „+ Vater“ und „+ Mutter“ liegen auf keiner fremden Linie`, async ({ page }) => {
    await page.addInitScript((r) => localStorage.setItem("richtung", r), richtung);
    await page.goto("./#/baum/alle?person=p_leopold");
    // Seine Frau hat Eltern und Geschwister im Bild, deren Linien laufen dicht an ihm vorbei. Franz hatte zwei Frauen.
    for (const [id, name] of [["p_leopold", "Leopold Modell"], ["p_franz", "Franz Beispiel"], ["p_ingrid", "Ingrid Muster"]] as const) {
      await page.locator(`[data-person="${id}"]`).focus();
      await page.keyboard.press("Enter");
      const vater = page.getByRole("button", { name: `Vater hinzufügen für ${name}` });
      await expect(vater).toBeVisible();
      const treffer = await vater.evaluate((v, person) => {
        const kaesten = [...v.parentElement!.children].map((k) => k.getBoundingClientRect());
        const eigenes = document.querySelector(`[data-person="${person}"]`)!.getBoundingClientRect();
        const drin = (r: DOMRect, x: number, y: number) => x > r.left && x < r.right && y > r.top && y < r.bottom;
        const andere = [...document.querySelectorAll("[data-person]")].filter((k) => k.getAttribute("data-person") !== person).map((k) => k.getBoundingClientRect());
        const ueberKasten = kaesten.some((k) => andere.some((a) => k.left < a.right && k.right > a.left && k.top < a.bottom && k.bottom > a.top));
        const linien = [...v.closest("[role=group]")!.querySelectorAll<SVGPathElement>("svg path")].filter((p) => p.closest("svg")!.hasAttribute("viewBox") && !p.closest("button"));
        const aufLinie = linien.some((p) => {
          const m = p.getScreenCTM()!;
          for (let s = 0; s <= p.getTotalLength(); s += 3) {
            const q = p.getPointAtLength(s).matrixTransform(m);
            if (!drin(eigenes, q.x, q.y) && kaesten.some((k) => drin(k, q.x, q.y))) return true;
          }
          return false;
        });
        return { ueberKasten, aufLinie, linien: linien.length > 10 };
      }, id);
      expect(treffer, name).toEqual({ ueberKasten: false, aufLinie: false, linien: true });
    }
  });
}

test("Baum: Eltern überall ergänzen, weitere Vorfahren aufklappen, Pfeile am Kästchen", async ({ page, isMobile }) => {
  const hinweis = page.getByText(/^Person (anklicken|antippen), um Verwandte/);
  const bild = page.getByRole("group", { name: /^Stammbaum, mit/ });
  await page.goto("./#/baum/p_peter?gross=1");
  await expect(hinweis).toBeVisible();
  // Drei Generationen zurück ist jemand ohne Eltern: anklicken genügt.
  await bild.getByRole("button", { name: /^Franz Beispiel/ }).focus();
  await page.keyboard.press("Enter");
  await expect(hinweis).toBeHidden();
  const plus = bild.getByRole("button", { name: "Vater hinzufügen für Franz Beispiel" });
  await expect(plus).toBeVisible();
  await expect(bild.getByRole("button", { name: "Mutter hinzufügen für Franz Beispiel" })).toBeVisible();
  await pruefeLesbarkeit(page);
  if (isMobile) await page.getByRole("complementary").getByRole("button", { name: "Vater", exact: true }).click();
  else await plus.click();
  await page.getByLabel("Vorname").fill("Urban");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  if (isMobile) await page.getByRole("button", { name: "Details schließen" }).click();

  // Er ist die vierte Generation, also erst nach dem Aufklappen im Bild.
  const urban = bild.getByRole("button", { name: /^Urban/ });
  await expect(urban).toHaveCount(0);
  const weiter = bild.getByRole("button", { name: "Weitere Vorfahren von Franz Beispiel" });
  await weiter.focus();
  await page.keyboard.press("Enter");
  await expect(urban).toBeInViewport();
  await expect(weiter).toHaveCount(0);
  await page.getByRole("button", { name: "Ansicht zurücksetzen" }).click();
  await expect(urban).toHaveCount(0);
  await expect(weiter).toBeVisible();

  await page.reload();
  await expect(hinweis).toHaveCount(0);
  await bild.getByRole("button", { name: "Alle Kinder anzeigen: Karl Muster" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Karl Muster" })).toBeVisible();
  await expect(bild.getByRole("button", { name: /^Josef Muster|^Friedrich Muster/ }).first()).toBeVisible();
  await page.goto("./#/baum/alle?person=p_peter");
  // Das Zeichen für den Zweig steht nur bei der gewählten Person.
  const zweig = page.getByRole("button", { name: /^Zweig zeigen/ });
  await expect(page.locator('[data-person="p_peter"]')).toBeVisible();
  // Am PC sind die Details von Anfang an offen, am Handy verdeckten sie das halbe Bild.
  await expect(zweig).toHaveCount(isMobile ? 0 : 1);
  if (isMobile) await page.locator('[data-person="p_peter"]').click();
  await expect(zweig).toHaveCount(1);
  await page.getByRole("button", { name: "Zweig zeigen: Peter Muster" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Peter Muster" })).toBeVisible();
});

test("Verwandte: Geschwister neben der Person, Partner und Kinder sowie Tanten und Onkel zum Aufklappen", async ({ page }) => {
  const bild = page.getByRole("group", { name: /^Stammbaum, mit/ });
  const kasten = (name: RegExp) => bild.locator("[data-person]").filter({ hasText: name });
  const druecke = async (name: string) => {
    await bild.getByRole("button", { name }).focus();
    await page.keyboard.press("Enter");
  };
  await page.goto("./#/baum/p_friedrich?gross=1");
  await expect(kasten(/Rosa Muster/)).toHaveCount(1);
  await expect(kasten(/Johanna Modell/)).toHaveCount(1);
  await expect(kasten(/Leopold Modell|Brigitte Modell/)).toHaveCount(0);
  await druecke("Partner und Kinder anzeigen: Johanna Modell");
  await expect(kasten(/Leopold Modell|Brigitte Modell/)).toHaveCount(2);
  await expect(kasten(/Johanna Modell/)).toBeInViewport();
  // Die Mitte bleibt, es klappt nur etwas auf.
  await expect(page).toHaveURL(/p_friedrich/);

  await expect(kasten(/Georg Beispiel/)).toHaveCount(0);
  await druecke("Geschwister anzeigen: Maria Muster");
  await expect(kasten(/Georg Beispiel/)).toHaveCount(1);
  await pruefeLesbarkeit(page);
  await druecke("Geschwister ausblenden: Maria Muster");
  await expect(kasten(/Georg Beispiel/)).toHaveCount(0);
  await page.getByRole("button", { name: "Ansicht zurücksetzen" }).click();
  await expect(kasten(/Leopold Modell/)).toHaveCount(0);

  // Halbgeschwister stehen auch da.
  await page.goto("./#/baum/p_peter?gross=1");
  await expect(kasten(/Monika Muster|Thomas Muster/)).toHaveCount(2);
});

test("Richtung: vier Möglichkeiten, gemerkt je Gerät, auch im ganzen Stammbaum", async ({ page, isMobile }) => {
  await page.goto("./#/baum/p_friedrich?gross=1");
  const mitte = async (id: string) => {
    const b = (await page.locator(`[data-person^="${id}"]`).first().boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const wahl = page.getByRole("combobox", { name: "Richtung" });
  // Das Menü geht nach jedem Wechsel zu, damit das Bild frei ist.
  const oeffne = async () => {
    if (!(await wahl.isVisible())) await ansichtsmenue(page).click();
  };
  await oeffne();
  await expect(wahl).toHaveValue("runter");
  for (const [name, achse, zeichen] of [["Oben nach unten", "y", 1], ["Unten nach oben", "y", -1], ["Links nach rechts", "x", 1], ["Rechts nach links", "x", -1]] as const) {
    await oeffne();
    await wahl.selectOption(name);
    await expect.poll(async () => ((await mitte("p_friedrich"))[achse] - (await mitte("p_karl"))[achse]) * zeichen).toBeGreaterThan(50);
    await pruefeLesbarkeit(page);
  }
  await page.goto("./#/baum/alle");
  await page.reload();
  await oeffne();
  await expect(wahl).toHaveValue("links");
  await expect(page.getByText("Die Ältesten stehen rechts.")).toBeVisible();
  await expect.poll(async () => (await mitte("p_karl")).x - (await mitte("p_friedrich")).x).toBeGreaterThan(50);
  await pruefeLesbarkeit(page);
  if (isMobile) return;
  // Der Überblick steht dann hochkant daneben und führt per Klick an die Stelle.
  await wahl.selectOption("Oben nach unten");
  await oeffne();
  await expect(wahl).toHaveValue("runter");
});

test("PC: Kopfzeile in einer Zeile, Zeichenerklärung klappt auf und bleibt gemerkt, ausgewählte Person gefüllt", async ({ page, isMobile }) => {
  test.skip(isMobile, "am Handy steht sie in den Einstellungen");
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("./#/baum/alle?person=p_peter");
  const main = page.getByRole("main");
  await expect(main.getByTitle(/^Ausgewählt Peter Muster/)).toBeVisible();
  const oben = async (art: "link" | "button", name: string) => (await main.getByRole(art, { name, exact: true }).boundingBox())!.y;
  const knopf = main.getByRole("button", { name: "Zeichenerklärung" });
  expect(Math.abs((await oben("link", "Alle")) - (await oben("button", "Zeichenerklärung")))).toBeLessThan(10);
  const legende = main.getByRole("list", { name: "Zeichenerklärung" });
  await expect(legende).toBeHidden();
  await knopf.click();
  await expect(legende).toContainText("Von Peter Muster aus:");
  await expect(legende).toContainText("alle anderen");
  await pruefeLesbarkeit(page);
  const grund = (id: string) => page.locator(`[data-person^="${id}"]`).first().evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await grund("p_peter")).not.toBe(await grund("p_friedrich"));
  // Im Baum ist sie ebenso offen, dort steht die ausgewählte Person in der Mitte.
  await main.getByRole("link", { name: "Verwandte", exact: true }).click();
  await expect(legende).toContainText("Von Peter Muster aus:");
  await page.reload();
  await expect(knopf).toHaveAttribute("aria-expanded", "true");
  // Auch am kleinen Laptop ist jeder Knopf beschriftet und alles in einer Zeile.
  await page.setViewportSize({ width: 1280, height: 640 });
  for (const name of ["Suchen", "Ansicht", "Drucken", "Zeichenerklärung"]) await expect(main.locator("[data-baumleiste]").getByText(name, { exact: true })).toBeInViewport({ ratio: 1 });
  expect(Math.abs((await oben("link", "Alle")) - (await oben("button", "Zeichenerklärung")))).toBeLessThan(10);
  await ansichtsmenue(page).click();
  await page.getByLabel("Richtung").selectOption("Links nach rechts");
  await pruefeLesbarkeit(page);
  await knopf.click();
  await expect(legende).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(legende).toBeVisible();
});

test("Der Hinweis zum Hinzufügen verdeckt weder „Vater hinzufügen“ noch die Knöpfe daneben", async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 1422, height: 680 });
  await page.goto(`./#/baum/p_ignaz${isMobile ? "?gross=1" : ""}`);
  const hinweis = page.getByText(/um Verwandte hinzuzufügen/);
  const frei = async () => {
    await expect(hinweis).toBeInViewport({ ratio: 1 });
    const h = (await hinweis.boundingBox())!;
    for (const name of [/^Vater hinzufügen/, /^Mutter hinzufügen/, "Vergrößern", "Ansicht zurücksetzen"]) {
      const k = (await page.getByRole("button", { name }).boundingBox())!;
      const getrennt = k.x + k.width <= h.x || h.x + h.width <= k.x || k.y + k.height <= h.y || h.y + h.height <= k.y;
      expect(getrennt, String(name)).toBe(true);
    }
  };
  await frei();
  // Stehen die Eltern unten, weicht er am Handy nach oben aus.
  await page.evaluate(() => localStorage.setItem("richtung", "hoch"));
  await page.reload();
  await frei();
});

test("PC: Der grüne Name steht in allen drei Ansichten an derselben Stelle, wird es eng, mit einem Vornamen", async ({ page, isMobile }) => {
  test.skip(isMobile, "nur am PC");
  await page.setViewportSize({ width: 1912, height: 905 });
  await page.goto("./#/baum/p_peter");
  const main = page.getByRole("main");
  const ansicht = page.getByRole("navigation", { name: "Ansicht" });
  const feld = main.locator("[data-baumleiste] a.bg-primary", { hasText: "Peter Muster" }).filter({ visible: true }).first();
  const links: number[] = [];
  for (const name of ["Familie", "Verwandte", "Alle"]) {
    await ansicht.getByRole("link", { name, exact: true }).click();
    await expect(ansicht.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    links.push((await feld.boundingBox())!.x);
    // Mit der Maus und „Mittel“ sind die Knöpfe schmal, bei „Normal“ so hoch wie überall.
    expect((await ansicht.boundingBox())!.height).toBeLessThan(40);
  }
  expect(Math.max(...links) - Math.min(...links)).toBeLessThan(1);
  await expect(main.getByTitle("Ausgewählt Peter Muster · 31 Personen")).toContainText("31 Personen");
  await page.evaluate(() => localStorage.setItem("anzeige", JSON.stringify({ groesse: "normal", fassung: 2 })));
  await page.reload();
  expect((await ansicht.boundingBox())!.height).toBeGreaterThan(44);
});

test("Menü „Ansicht“: schließt beim Klick ins Bild; der Name im Kopf führt zur Personenseite", async ({ page }) => {
  // Höher als ein Handy, damit neben dem Menü etwas vom Bild frei bleibt.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 1100 });
  for (const ziel of ["alle", "p_friedrich?gross=1"]) {
    await page.goto(`./#/baum/${ziel}`);
    await ansichtsmenue(page).click();
    const menue = page.getByRole("dialog", { name: "Ansicht" });
    await pruefeLesbarkeit(page);
    const unten = (await menue.boundingBox())!;
    await page.mouse.click(unten.x + 10, unten.y + unten.height + 40);
    await expect(menue).toHaveCount(0);
  }
  await page.locator("[data-auswahl]").filter({ visible: true }).getByRole("link").first().click();
  await expect(page).toHaveURL(/person\/p_friedrich/);
});

test("„Im Baum suchen“ gibt es auch in „Familie“", async ({ page }) => {
  await page.goto("./#/baum/p_friedrich");
  await page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Familie", exact: true }).click();
  await page.getByRole("button", { name: "Im Baum suchen" }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Peter Muster");
  await page.getByRole("option", { name: /Peter Muster/ }).first().click();
  await expect(page).toHaveURL(/baum\/p_peter/);
});

test("Ausgewählt ist eine Person, und sie geht beim Wechsel der Ansicht mit", async ({ page }) => {
  await page.goto("./#/baum/alle");
  const ansicht = page.getByRole("navigation", { name: "Ansicht" });
  const kasten = (id: string) => page.locator(`[data-person^="${id}"]`).first();
  // Hervorgehoben ist nur, wer ausgewählt ist; zu Beginn die Person, bei der der Stammbaum beginnt.
  const auswahl = page.locator("[data-auswahl]").filter({ visible: true });
  await expect(auswahl).toContainText(/^Ausgewählt Friedrich Muster/);
  await expect(page.getByRole("main")).not.toContainText("Stammperson");
  const lage = async () => (await kasten("p_friedrich").boundingBox())!;
  await kasten("p_karl").focus();
  const vorher = await lage();
  await kasten("p_karl").press("Enter");
  await expect(page.getByRole("complementary", { name: "Details zu Karl Muster" })).toBeVisible();
  // Nur die Hervorhebung wandert, das Bild bleibt stehen; Schließen ändert nichts an der Auswahl.
  expect(Math.abs((await lage()).x - vorher.x)).toBeLessThan(2);
  await page.getByRole("button", { name: "Details schließen" }).click();
  await expect(auswahl).toContainText(/^Ausgewählt Karl Muster/);
  await pruefeLesbarkeit(page);
  await ansicht.getByRole("link", { name: "Familie", exact: true }).click();
  await expect(page).toHaveURL(/baum\/p_karl/);
  // Der Umschalter rollt nicht weg.
  await page.addStyleTag({ content: "main { padding-bottom: 60rem }" });
  await expect.poll(() => page.evaluate(() => (window.scrollTo(0, 400), window.scrollY))).toBeGreaterThan(300);
  await expect(ansicht.getByRole("link", { name: "Alle", exact: true })).toBeInViewport({ ratio: 1 });
  await ansicht.getByRole("link", { name: "Alle", exact: true }).click();
  await expect(auswahl).toContainText(/^Ausgewählt Karl Muster/);
});

test("Die Farben gelten für die ausgewählte Person, kein Kästchen ordnet sich um", async ({ page, isMobile }) => {
  for (const ziel of ["alle", "p_friedrich?gross=1"]) {
    await page.goto(`./#/baum/${ziel}`);
    const kasten = (id: string) => page.locator(`[data-person^="${id}"]`).first();
    // Der Ausschnitt darf rücken, damit die Details nichts verdecken; zueinander bleiben die Kästchen, wo sie sind.
    // Beide im selben Augenblick gemessen: Rückt der Ausschnitt zwischen zwei Messungen, sähe es sonst wie ein Sprung aus.
    const abstand = () => page.evaluate(() => {
      const [a, b] = ["p_karl", "p_friedrich"].map((id) => document.querySelector(`[data-person^="${id}"]`)!.getBoundingClientRect());
      return [b!.x - a!.x, b!.y - a!.y, b!.width].map(Math.round);
    });
    // Karl ist Friedrichs Vater, Johann ist Karls Vater.
    await expect(kasten("p_karl")).toContainText("Seite des Vaters");
    const vorher = await abstand();
    await kasten("p_karl").press("Enter");
    await expect(kasten("p_karl")).not.toContainText("Seite des Vaters");
    await expect(kasten("p_johann")).toContainText("Seite des Vaters");
    await expect(kasten("p_friedrich")).not.toContainText("Seite");
    expect(await abstand()).toEqual(vorher);
    await page.getByRole("button", { name: "Details schließen" }).click();
    const knopf = isMobile ? ansichtsmenue(page) : page.getByRole("button", { name: "Zeichenerklärung" });
    if ((await knopf.getAttribute("aria-expanded")) !== "true") await knopf.click();
    await expect(page.getByRole("list", { name: "Zeichenerklärung" })).toContainText("Von Karl Muster aus:");
    await pruefeLesbarkeit(page);
  }
});

test("„Weiterer Partner“ in Familie und bei den Details im Baum", async ({ page }) => {
  await page.goto("./#/baum/alle?person=p_friedrich");
  await page.locator('[data-person^="p_friedrich"]').first().press("Enter");
  await page.getByRole("complementary", { name: /^Details/ }).getByRole("button", { name: "Weiterer Partner" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Familie", exact: true }).click();
  await page.getByRole("button", { name: "Weiteren Partner hinzufügen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Vorname").fill("Emma");
  await dialog.getByLabel("Nachname").fill("Beispiel");
  await dialog.getByRole("radio", { name: "Nein", exact: true }).check();
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByText("nicht verheiratet").filter({ visible: true }).first()).toBeVisible();
  await pruefeLesbarkeit(page);
});

test("Bearbeiten: Uhrzeit, Alter und Telefon", async ({ page }) => {
  await page.goto("./#/person/p_ignaz/bearbeiten?abschnitt=leben");
  const tod = page.getByRole("group", { name: "Tod", exact: true });
  await tod.getByRole("button", { name: /^Mehr Angaben/ }).click();
  await tod.getByLabel("Uhrzeit").fill("07:30");
  await tod.getByLabel("Alter, falls ein Datum fehlt").fill("83");
  await page.getByRole("button", { name: "Wohnort", exact: true }).click();
  const wohnort = page.getByRole("group", { name: "Wohnort" });
  await wohnort.getByRole("button", { name: /^Mehr Angaben/ }).click();
  await wohnort.getByLabel("Telefon").fill("01 000 00");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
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
  const heim = weg.getByRole("link", { name: "Zurück zu Friedrich Muster" });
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
  if (!isMobile) {
    // Dort angekommen, täte der Knopf nichts.
    await expect(heim).toHaveCount(0);
    await page.goBack();
  }
  // Von Friedrich kommend, steht links schon „Zurück zu Friedrich Muster“.
  await expect(weg.getByRole("button", { name: "Zurück zu Friedrich Muster" })).toBeVisible();
  await expect(heim).toHaveCount(0);
  await page.getByRole("link", { name: /Gertrude Muster/ }).filter({ visible: true }).last().click();
  await expect(page.getByRole("heading", { level: 1, name: /^Gertrude/ })).toBeVisible();
  if (!isMobile) await expect(heim).toHaveText("Zurück zu Friedrich");
  await heim.click();
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
  await expect(heim).toHaveCount(0);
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
  await page.getByRole("link", { name: "Personenseite" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("link", { name: "Personenseite" })).toBeVisible();
  expect(await lage()).toBe(vorher);
});

test("nach dem Speichern führt Zurück nicht wieder ins Formular", async ({ page }) => {
  await page.goto("./#/baum/p_friedrich");
  // Den Weg merkt sich die App erst, wenn die Seite steht.
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Friedrich Muster" })).toBeVisible();
  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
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

  const ansicht = page.getByRole("navigation", { name: "Ansicht" });
  await ansicht.getByRole("link", { name: "Verwandte", exact: true }).click();
  const flaeche = page.getByRole("group", { name: /^Stammbaum, mit/ });
  await expect(flaeche).toBeVisible();
  const { width, height } = page.viewportSize()!;
  expect((await flaeche.boundingBox())!.width).toBe(width);
  expect((await flaeche.boundingBox())!.height).toBeGreaterThan(height * 0.8);
  await flaeche.getByRole("button", { name: /^Peter Muster/ }).click();
  await page.getByRole("button", { name: "In die Mitte stellen" }).click();
  await expect(titel("Peter Muster")).toBeVisible();
  await expect(flaeche).toBeVisible();
  await ansicht.getByRole("link", { name: "Familie" }).click();
  await expect(flaeche).toBeHidden();
  await expect(titel("Peter Muster")).toBeVisible();
});

test("Wie sind wir verwandt: von der Karte aus wählen, tauschen", async ({ page }) => {
  await page.goto("./#/person/p_peter");
  await page.getByRole("main").getByRole("link", { name: /^Wie (sind wir )?verwandt\?$/ }).click();
  await page.getByRole("button", { name: /^Erste Person/ }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Rosa Mus");
  await page.getByRole("option", { name: /Rosa Muster/ }).click();
  await expect(page.getByText("Peter Muster ist der Neffe von Rosa Muster.")).toBeVisible();
  await page.getByRole("button", { name: "Personen tauschen" }).click();
  await expect(page.getByText("Rosa Muster ist die Tante von Peter Muster.")).toBeVisible();
  await expect(page.getByText(/^Friedrich, der Vater von Peter, und Rosa (sind|waren) Geschwister\.$/)).toBeVisible();
  await page.getByRole("button", { name: /^Friedrich Muster/ }).click();
  await expect(page.getByText("Friedrich Muster ist der Vater von Peter und der Bruder von Rosa.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Personenseite" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
});

test("Älteste Vorfahren: von der Startseite zum Weg, je Seite der Familie", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "Weg dorthin zeigen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Älteste Vorfahren von/ })).toBeVisible();
  await expect(page.getByText(/Generationen zurück/).first()).toBeVisible();
  await page.getByRole("button", { name: "Seite der Mutter" }).click();
  await expect(page.getByRole("button", { name: "Seite der Mutter" })).toHaveAttribute("aria-pressed", "true");
});

test("Heute in der Familie: Gedenktage zum heutigen Datum", async ({ page }) => {
  await page.clock.setFixedTime(new Date(GEBURT.j + 100, GEBURT.m - 1, GEBURT.t, 12));
  await page.goto("./");
  const tage = page.getByRole("region", { name: "Heute in der Familie" });
  await expect(tage.getByText("vor 100 Jahren geboren").first()).toBeVisible();
});

const flaeche = (e: Element) => getComputedStyle(e).backgroundColor;
const DURCHSICHTIG = "rgba(0, 0, 0, 0)";

test("Heute in der Familie: nur Einträge von heute sind getönt, in jedem Farbprofil lesbar", async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date(GEBURT.j + 100, GEBURT.m - 1, GEBURT.t, 12));
  for (const farben of ["hell", "warm", "wald", "alpenblau", "weinrot", "lavendel", "foto", "dunkel", "nacht", "kontrast"]) {
    await test.step(farben, async () => {
      await page.goto("./");
      await page.evaluate((f) => localStorage.setItem("anzeige", JSON.stringify({ farben: f })), farben);
      await page.reload();
      const tage = page.getByRole("region", { name: "Heute in der Familie" });
      await expect(tage.getByText("14. März", { exact: true })).toBeVisible();
      expect(await tage.getByRole("list").first().evaluate(flaeche)).not.toBe(DURCHSICHTIG);
      await pruefeLesbarkeit(page);
    });
  }
});

test("Heute in der Familie: ohne Gedenktag bleibt der Bereich ruhig", async ({ page }) => {
  await page.clock.setFixedTime(new Date(GEBURT.j + 100, GEBURT.m - 1, GEBURT.t - 1, 12));
  await page.goto("./");
  const tage = page.getByRole("region", { name: "Heute in der Familie" });
  await expect(tage.getByText("Heute ist kein Gedenktag.")).toBeVisible();
  for (const liste of await tage.getByRole("list").all()) expect(await liste.evaluate(flaeche)).toBe(DURCHSICHTIG);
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

test("Fächer: Antippen stellt den Vorfahren in die Mitte, gedruckt eine Seite", async ({ page, isMobile }) => {
  await page.goto("./#/faecher/p_peter");
  await page.getByRole("button", { name: /^Friedrich Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Vorfahren von Friedrich Muster" })).toBeVisible();
  if (isMobile) return;
  const seiten = async () => (await page.pdf({ preferCSSPageSize: true })).toString("latin1").match(/\/Type\s*\/Page\b/g)!.length;
  expect(await seiten()).toBe(1);
  await page.goto("./#/baum/p_friedrich");
  await expect(page.getByRole("button", { name: "Drucken" })).toBeVisible();
  expect(await seiten()).toBe(1);
});

/** Am PC ein Knopf in der Zeile, am Handy hinter der Auswahl. */
async function waehleSchaubild(page: Page, name: string) {
  const auswahl = page.getByRole("button", { name: /^Schaubild wählen/ });
  const knopf = page.getByRole("group", { name: "Darstellung" }).getByRole("button", { name, exact: true });
  await auswahl.or(knopf).first().waitFor();
  const amHandy = (await auswahl.count()) > 0;
  if (amHandy) await auswahl.click();
  await knopf.click();
  if (amHandy) await expect(auswahl).toHaveAccessibleName(`Schaubild wählen: ${name}`);
}

test("Fächer: Darstellung wechseln, die nächste Person behält sie", async ({ page }) => {
  await page.goto("./#/faecher/p_friedrich");
  await waehleSchaubild(page, "Leiter");
  await expect(page.getByRole("heading", { level: 1, name: "Vorfahren von Friedrich Muster" })).toBeVisible();
  await page.getByRole("group", { name: /^Leiter der Vorfahren/ }).getByRole("button", { name: /^Gertrude Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Vorfahren von Gertrude Muster" })).toBeVisible();
  await expect(page.getByRole("group", { name: /^Leiter der Vorfahren/ })).toBeVisible();
  await waehleSchaubild(page, "Doppelfächer");
  await expect(page.getByRole("heading", { level: 1, name: /^Vorfahren und Nachkommen von Gertrude/ })).toBeVisible();
  await expect(page.getByRole("group", { name: /^Doppelfächer/ }).getByRole("button", { name: /^Peter Muster/ })).toBeAttached();
  const bild = page.getByRole("group", { name: /^Doppelfächer/ });
  // Auch bei größter Schrift bleibt am Handy genug Platz für das Bild.
  await page.evaluate(() => (document.documentElement.dataset.groesse = "sehrgross"));
  expect((await bild.boundingBox())!.height).toBeGreaterThan(300);
});

test("Lebenslinien: Vorfahren und Nachkommen als Balken, Antippen stellt jemanden in die Mitte", async ({ page }) => {
  await page.goto("./#/faecher/p_karl?art=leben");
  const bild = page.getByRole("group", { name: /^Lebenslinien/ }).and(page.locator("[aria-label*=verschiebbar]"));
  await expect(bild.getByRole("button", { name: /^Johann Muster, 1868 – 1941, gemeinsame/ })).toBeAttached();
  await expect(bild.getByRole("button", { name: /^Peter Muster/ })).toBeAttached();
  await expect(page.getByText(/^Zur selben Zeit wie Karl haben \d+ von \d+ gelebt/)).toBeVisible();
  await bild.getByRole("button", { name: /^Karl Muster, 1925/ }).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Lebenslinien von Karl Muster" })).toBeVisible();
  await expect(page).toHaveURL(/p_karljun\?art=leben$/);
});

test("Herkunft: ein Ort zeigt, wer von dort kommt", async ({ page }) => {
  await page.goto("./#/faecher/p_peter?art=herkunft");
  await page.getByRole("button", { name: /^Beispielbach: 2 Vorfahren/ }).press("Enter");
  const liste = page.getByRole("dialog", { name: "Beispielbach" });
  await expect(liste.getByText("Ururgroßeltern")).toHaveCount(0);
  await expect(liste).toContainText("Urgroßeltern");
  await expect(liste.getByRole("link", { name: /^Anna Beispiel/ })).toContainText("dort geboren");
  await liste.getByRole("link", { name: /^Anna Beispiel/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Anna Beispiel" })).toBeVisible();
});

test("Im gleichen Alter: der Regler stellt alle auf dasselbe Alter, die nächste Person behält es", async ({ page }) => {
  await page.goto("./#/faecher/p_karl?art=alter");
  const regler = page.getByRole("slider", { name: "Alter" });
  await expect(regler).toHaveValue("30");
  const vater = page.getByRole("button", { name: /^Johann Muster/ });
  await expect(vater).toContainText("1898");
  await regler.fill("90");
  // Johann Muster lebte von 1868 bis 1941.
  await expect(vater).toContainText("gestorben");
  await regler.fill("20");
  await page.getByRole("button", { name: "Abspielen" }).click();
  await expect.poll(async () => Number(await regler.inputValue())).toBeGreaterThan(21);
  await page.getByRole("button", { name: "Anhalten" }).click();
  await regler.fill("40");
  await vater.click();
  await expect(page.getByRole("heading", { level: 1, name: "Vorfahren im gleichen Alter von Johann Muster" })).toBeVisible();
  await expect(regler).toHaveValue("40");
});

test("Familientisch gibt es nicht mehr: Der alte Link öffnet den Fächer derselben Person", async ({ page }) => {
  await page.goto("./#/faecher/p_karl?art=tisch");
  await expect(page.getByRole("group", { name: /^Fächer der Vorfahren/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Vorfahren von Karl Muster" })).toBeVisible();
});

test("Namenserbe: von wem jemand den Namen hat, Suche und Umschalter", async ({ page }) => {
  await page.goto("./#/faecher/p_peter?art=namen");
  const namen = page.getByRole("list", { name: "Vornamen" }).getByRole("button");
  await expect(namen.filter({ hasText: "Peter" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Name suchen" }).fill("joh");
  await namen.filter({ hasText: /^Johann\d/ }).click();
  await page.getByRole("button", { name: /^Johann Muster, / }).first().press("Enter");
  await expect(page.getByRole("link", { name: "Johann Muster" })).toBeVisible();
  await page.getByRole("textbox", { name: "Name suchen" }).fill("gibtsnicht");
  await expect(page.getByText("Kein solcher Name.")).toBeVisible();
});

test("Schaubilder am Handy: Auswahl in einer Zeile, alles über den Reitern, beim Wechseln springt nichts", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Am PC stehen alle neun Knöpfe in der Zeile.");
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("./#/faecher/p_friedrich");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const kopf = page.locator("[data-baumleiste]");
  const lage = () => kopf.evaluate((k) => JSON.stringify([...k.querySelectorAll("button, select, h1"), k].map((e) => e.getBoundingClientRect()).map((r) => [r.x, r.y, r.width, r.height].map(Math.round))));
  const anfang = await lage();
  const reiter = (await page.getByRole("navigation", { name: "Hauptmenü" }).filter({ visible: true }).boundingBox())!.y;
  for (const name of ["Leiter", "Herkunft", "Doppelfächer", "Lebenslinien", "Gleich alt", "Wanderung", "Gesichter", "Namen", "Fächer"]) {
    await waehleSchaubild(page, name);
    await expect.poll(lage).toBe(anfang);
    const bild = page.getByRole("group", { name: /mit der Maus oder dem Finger verschiebbar$/ });
    if (!(await bild.count())) continue;
    const { y, height } = (await bild.boundingBox())!;
    expect(height).toBeGreaterThan(300);
    expect(y + height).toBeLessThan(reiter);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  }
  await page.getByRole("button", { name: /^Schaubild wählen/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Fächer", exact: true })).toHaveAttribute("aria-pressed", "true");
  await pruefeLesbarkeit(page);
});

test("Schaubilder: beim Wechseln bleiben alle Knöpfe und das Bild an ihrem Platz", async ({ page, isMobile }) => {
  test.skip(isMobile, "Am Handy steht die Auswahl in einem Fenster.");
  for (const breite of [1100, 1420, 1600, 1920]) {
    await page.setViewportSize({ width: breite, height: 860 });
    await page.goto("./#/faecher/p_friedrich");
    // Nur im breiten Fenster stehen alle nebeneinander, sonst in einem Fenster zur Auswahl.
    const breit = breite >= 1900;
    const knoepfe = page.getByRole("group", { name: "Darstellung" }).getByRole("button");
    const wahl = page.getByRole("button", { name: /^Schaubild wählen/ });
    if (breit) await expect(wahl).toBeHidden();
    else await wahl.click();
    await expect(knoepfe).toHaveCount(9);
    const namen = await knoepfe.allTextContents();
    if (!breit) await page.keyboard.press("Escape");
    const lage = () =>
      page.locator("[data-baumleiste]").evaluate((kopf) => {
        const stellen = [...kopf.querySelectorAll("button, select, h1"), kopf].map((e) => e.getBoundingClientRect()).map((r) => [r.x, r.y, r.width, r.height].map(Math.round));
        return JSON.stringify(stellen);
      });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const anfang = await lage();
    for (const name of namen) {
      if (!breit) await wahl.click();
      const knopf = knoepfe.filter({ hasText: new RegExp(`^${name}$`) });
      await knopf.click();
      if (breit) await expect(knopf).toHaveAttribute("aria-pressed", "true");
      else await expect(wahl).toContainText(name);
      await expect.poll(lage).toBe(anfang);
    }
  }
});

test("Karte: Zeitregler zeigt, wer in einem Jahr gelebt hat, und läuft von selbst", async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" }));
  await page.goto("./#/karte");
  await page.getByRole("button", { name: "Zeitregler" }).click();
  const regler = page.getByRole("slider", { name: "Jahr" });
  await expect(regler).toHaveValue("1900");
  await expect(page.getByRole("heading", { name: /^1900: \d+ Personen? lebten?$/ })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Abspielen" }).click();
  await expect.poll(async () => Number(await regler.inputValue())).toBeGreaterThan(1902);
  await page.getByRole("button", { name: "Anhalten" }).click();
  await regler.fill((await regler.getAttribute("min"))!);
  await expect(page.getByRole("button", { name: "Abspielen" })).toBeVisible();
  await page.getByRole("button", { name: "Zeitregler" }).click();
  await expect(page.getByLabel("Zeitraum")).toBeVisible();
});

test("Wanderung: spielt ab, geht Geburt für Geburt weiter, zeigt Orte und lässt sich selbst verschieben", async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" }));
  const lagen: Record<string, [number, number]> = { Musterdorf: [47, 14], Beispielbach: [47.05, 14.1], "Neustadt an der Probe": [47.4, 14.6] };
  await page.route("https://nominatim.openstreetmap.org/**", (r) => {
    const q = new URL(r.request().url()).searchParams.get("q")!;
    const [lat, lon] = lagen[q] ?? [];
    return r.fulfill({ json: lat ? [{ lat: String(lat), lon: String(lon), display_name: `${q}, Musterland` }] : [] });
  });
  await page.goto("./#/karte");
  await page.getByRole("button", { name: "Orte finden" }).click();
  await page.getByRole("button", { name: "Orte suchen" }).click();
  await page.getByRole("button", { name: "3 Orte übernehmen" }).click({ timeout: 15_000 });
  await page.evaluate(() => (location.hash = "#/faecher/p_peter?art=wanderung"));

  const regler = page.getByRole("slider", { name: "Zeit" });
  await expect(page.getByText("1868", { exact: true })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Wanderung abspielen" }).click();
  await expect.poll(async () => Number(await regler.inputValue())).toBeGreaterThan(1);
  await expect(page.getByRole("button", { name: "Wieder mitfahren" })).toHaveCount(0);
  await page.getByRole("button", { name: "Anhalten" }).click();
  await regler.press("Home");
  const weiter = page.getByRole("button", { name: "Eine Geburt weiter" });
  await weiter.click();
  await expect(page.getByText("1868 in Musterdorf geboren")).toBeVisible();
  await weiter.click();
  await expect(page.getByText("1870 in Beispielbach geboren")).toBeVisible();
  await page.getByRole("button", { name: "Eine Geburt zurück" }).click();
  await expect(page.getByText("1868 in Musterdorf geboren")).toBeVisible();

  await regler.press("End");
  await expect(page.getByText("Woher Peter Muster kommt")).toBeVisible();
  await expect(page.getByText(/^Weitester Weg: von Musterdorf nach Neustadt an der Probe/)).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Verkleinern" }).click();
  await page.getByRole("button", { name: "Wieder mitfahren" }).click();
  await expect(page.getByRole("button", { name: "Wieder mitfahren" })).toHaveCount(0);

  // Wo genau das Dorf liegt, hängt von der Größe der Karte ab; deshalb die linke untere Hälfte abtasten.
  const karte = page.getByRole("region", { name: "Karte mit den Wegen der Familie" });
  const { width, height } = (await karte.boundingBox())!;
  const dorf = page.getByRole("heading", { name: "Musterdorf" });
  suche: for (let y = height * 0.85; y > height * 0.4; y -= 28) {
    for (let x = 20; x < width * 0.6; x += 28) {
      await karte.click({ position: { x, y } });
      await page.evaluate(() => new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig))));
      if (await dorf.isVisible()) break suche;
    }
  }
  await expect(dorf).toBeVisible();
  await expect(page.getByText(/Personen sind hier geboren/)).toBeVisible();
  await pruefeLesbarkeit(page);
});

test("Lebenslinien: Weltgeschichte zeigt das Alter von damals und lässt sich ausschalten", async ({ page }) => {
  await page.goto("./#/faecher/p_karl?art=leben");
  const marke = page.getByRole("button", { name: /^Zweiter Weltkrieg/ });
  await marke.focus();
  await page.keyboard.press("Enter");
  await expect(marke).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/^1939 bis 1945: .* im Bild lebten damals/)).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("switch", { name: "Weltgeschichte" }).click();
  await expect(marke).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("switch", { name: "Weltgeschichte" })).not.toBeChecked();
});

test("Gesichter: Fotos aus zwei Generationen, zwei davon groß im Vergleich, nichts verlässt das Gerät", async ({ page }) => {
  const fremd: string[] = [];
  const fehler: string[] = [];
  page.on("request", (r) => void (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== "localhost" && fremd.push(r.url())));
  page.on("pageerror", (e) => fehler.push(e.message));
  const bild = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  for (const id of ["p_friedrich", "p_karl"]) {
    await page.goto(`./#/person/${id}`);
    await page.getByLabel("Foto hinzufügen").setInputFiles({ name: `${id}.png`, mimeType: "image/png", buffer: bild });
    await expect(page.getByRole("status").filter({ hasText: "Foto hinzugefügt" }).first()).toBeAttached();
  }
  const gewichte = page.waitForResponse((r) => r.url().includes("tiny_face_detector") && r.ok());
  await page.evaluate(() => (location.hash = "#/faecher/p_friedrich?art=gesichter"));
  await gewichte;
  await expect(page.getByText("Tippe zwei Gesichter an")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText("Ab hier gibt es noch keine Fotos.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: /^Friedrich Muster/ }).last().click();
  await page.getByRole("button", { name: /^Karl Muster/ }).last().click();
  const fenster = page.getByRole("dialog", { name: "Wer sieht wem ähnlich?" });
  await expect(fenster.getByRole("img")).toHaveCount(2);
  await pruefeLesbarkeit(page);
  await fenster.getByRole("button", { name: "In die Mitte" }).click();
  await expect(page).toHaveURL(/p_karl\?art=gesichter$/);
  expect(fremd).toEqual([]);
  expect(fehler).toEqual([]);
});

test("Offene Fragen: merken, zur Person, abhaken, wieder zeigen", async ({ page }) => {
  await page.goto("./#/luecken");
  await page.getByLabel("Neue Frage").fill("Wo war die Hochzeit?");
  await page.getByRole("button", { name: "Zu einer Person" }).click();
  await page.getByRole("dialog").getByRole("combobox").fill("Peter Mus");
  await page.getByRole("option", { name: /^Peter Muster/ }).first().click();
  await page.getByRole("button", { name: "Hinzufügen" }).click();
  const fragen = page.getByRole("region", { name: "Offene Fragen" });
  await expect(fragen.getByRole("link", { name: "Peter Muster" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await fragen.getByRole("checkbox", { name: "Wo war die Hochzeit?" }).click();
  await expect(fragen.getByRole("checkbox")).toHaveCount(0);
  await fragen.getByRole("switch", { name: "Erledigte zeigen (1)" }).click();
  await expect(fragen.getByRole("checkbox", { name: "Wo war die Hochzeit?" })).toBeChecked();
});

test("Karte: Orte suchen, prüfen, übernehmen und den Rest selbst zuordnen", async ({ page }) => {
  const gefragt: string[] = [];
  await page.route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" }));
  await page.route("https://nominatim.openstreetmap.org/**", (r) => {
    const q = new URL(r.request().url()).searchParams.get("q")!;
    gefragt.push(q);
    const fehlt = ["Oberprob", "Hinterskizz", "Galizien"].includes(q);
    return r.fulfill({ json: fehlt ? [] : [{ lat: String(47 + gefragt.length / 20), lon: String(14 + gefragt.length / 20), display_name: `${q}, Musterland` }] });
  });
  await page.goto("./#/karte");
  await expect(page.getByText(/6 Orte fehlen noch auf der Karte/)).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Orte finden" }).click();
  await page.getByRole("button", { name: "Orte suchen" }).click();
  await expect(page.getByRole("heading", { name: "Nicht gefunden (3)" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("checkbox").first().uncheck();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "2 Orte übernehmen" }).click();
  expect(gefragt.every((q) => !/\d/.test(q))).toBe(true);

  await expect(page.getByRole("heading", { level: 1, name: "Orte zuordnen" })).toBeVisible();
  await expect(page.getByText(/^4 Orte liegen noch nicht/)).toBeVisible();
  await pruefeLesbarkeit(page);
  const haupt = page.getByRole("main");

  // Anders suchen und einen Treffer wählen.
  await haupt.getByRole("link", { name: /Hinterskizz/ }).click();
  const hier = page.getByRole("button", { name: "Hier liegt der Ort" });
  await expect(hier).toBeDisabled();
  await page.getByRole("textbox").fill("Skizzing");
  await page.getByRole("button", { name: "Suchen", exact: true }).last().click();
  await page.getByRole("button", { name: "Skizzing, Musterland" }).click();
  await expect(page.locator(".leaflet-marker-icon")).toBeVisible();
  await pruefeLesbarkeit(page);
  await hier.click();
  await expect(page.getByText(/^3 Orte liegen noch nicht/)).toBeVisible();

  // Wie ein bekannter Ort.
  await haupt.getByRole("link", { name: /Oberprob/ }).click();
  await page.getByRole("textbox").fill("Skizz");
  await page.getByRole("group", { name: "Derselbe Ort wie einer auf deiner Karte?" }).getByRole("button", { name: "Hinterskizz" }).click();
  await hier.click();

  // Kein Ort.
  await haupt.getByRole("link", { name: /Galizien/ }).click();
  await page.getByRole("button", { name: "Das ist kein Ort" }).click();
  await expect(page.getByText(/^1 Ort liegt noch nicht/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kein Ort (1)" })).toBeVisible();

  // Mit der Nadel, ohne Suche.
  await haupt.getByRole("list").first().getByRole("link").click();
  await page.locator(".leaflet-container").click({ position: { x: 90, y: 90 } });
  await hier.click();
  await expect(page.getByText("Alle Orte sind zugeordnet.")).toBeVisible();

  // Auf der Karte: zusammengefasst, wieder trennen, Schreibweise ausbessern.
  await page.getByRole("link", { name: "Zur Karte der Orte" }).click();
  await expect(page.locator("path.leaflet-interactive")).toHaveCount(4);
  await page.getByRole("button", { name: /^Oberprob/ }).click();
  await expect(page.getByText("auch: Hinterskizz")).toBeVisible();
  await page.getByRole("link", { name: "Ort berichtigen" }).click();
  await page.getByRole("button", { name: "Hinterskizz liegt woanders" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Wo liegt „Hinterskizz“?" })).toBeVisible();
  await page.getByRole("button", { name: "Schreibweise überall korrigieren" }).click();
  await page.getByLabel("Richtig heißt es").fill("Hinterskizze");
  await expect(page.getByText(/^Hinterskizz.* → Hinterskizze/)).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Wo liegt „Hinterskizze“?" })).toBeVisible();
});

test("Änderungen je Person mit altem und neuem Wert", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_andreas/bearbeiten");
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  if (!isMobile) await page.getByRole("main").getByRole("button", { name: "Mehr", exact: true }).click();
  await page.getByRole("link", { name: "Änderungen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Änderungen bei Andreas/ })).toBeVisible();
  await expect(page.getByText("Beruf: leer → Tischler")).toBeVisible();
  await expect(page.getByRole("main").getByText("Geburt", { exact: true })).toBeHidden();
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Alle Änderungen zeigen" }).click();
  await page.getByRole("button", { name: "Zurück zum Stand davor" }).click();
  await page.getByRole("button", { name: "Zurücksetzen" }).click();
  await page.goto("./#/person/p_andreas");
  await expect(page.getByText("Tischler")).toBeHidden();
});

test("Diashow: weiter mit Taste und Knopf, anhalten, beenden führt zurück", async ({ page }) => {
  await page.goto("./#/person/p_friedrich");
  await page.getByRole("link", { name: "Diashow" }).last().click();
  await expect(page.getByRole("heading", { level: 2, name: "Friedrich Muster" })).toBeVisible();
  await page.getByRole("button", { name: "Anhalten" }).click();
  await expect(page.getByText(/^1 von \d+$/)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(/^2 von \d+$/)).toBeVisible();
  await page.getByRole("button", { name: "Vorige Person" }).click();
  await expect(page.getByText(/^1 von \d+$/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();
});

test("Familienfilm: abspielen, anhalten, springen, am Ende die Person, dann noch einmal", async ({ page }) => {
  await page.goto("./#/mehr");
  await page.getByRole("main").getByRole("link", { name: "Familienfilm" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Familienfilm" })).toBeVisible();
  const regler = page.getByRole("slider", { name: "Stelle im Film" });
  await expect(regler).toBeHidden();
  await page.getByRole("button", { name: "Abspielen" }).click();
  await expect.poll(async () => Number(await regler.inputValue())).toBeGreaterThan(1);
  await page.mouse.move(100, 100);
  await page.getByRole("button", { name: "Anhalten" }).click();
  const steht = await regler.inputValue();
  await page.waitForTimeout(300);
  expect(await regler.inputValue()).toBe(steht);
  await pruefeLesbarkeit(page);

  const dauer = Number(await regler.getAttribute("max"));
  await regler.fill(String(Math.floor(dauer - 10)));
  await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(page.getByText(/bekannte Vorfahren in \d+ Generationen/)).toBeVisible();
  await pruefeLesbarkeit(page);
  await regler.press("End");
  await expect(page.getByRole("heading", { level: 2, name: "Familie Muster" })).toBeVisible();
  await page.getByRole("button", { name: "Noch einmal" }).click();
  await expect.poll(async () => Number(await regler.inputValue())).toBeLessThan(5);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { level: 1, name: "Mehr" })).toBeVisible();
});

test("Händedruck-Kette: weit zurück, zu einer bestimmten Person, ehrlich ohne Verbindung", async ({ page }) => {
  await page.goto("./#/kette/p_peter");
  const ergebnis = page.getByRole("region", { name: "Ergebnis" });
  await expect(ergebnis.getByRole("status")).toHaveText(/^\d+Händedr[uü]cke? von Peter Muster/);
  await expect(ergebnis.getByText("könnte sich gekannt haben")).toBeVisible();
  const glieder = await ergebnis.getByRole("listitem").count();
  expect(glieder).toBeGreaterThan(1);
  await expect(ergebnis.getByText(/gemeinsame Jahre/)).toHaveCount(glieder - 1);
  await page.goto("./#/kette/p_peter/p_ignaz");
  await expect(ergebnis.getByText(/lässt sich keine Kette bilden/)).toBeVisible();
  await pruefeLesbarkeit(page);
});

test("„Was heißt das?“ erklärt die Bezeichnung erst auf Klick", async ({ page }) => {
  await page.goto("./#/verwandt/p_johann/p_peter");
  const satz = page.getByRole("region", { name: "Ergebnis" }).locator("details p");
  await expect(satz).toBeHidden();
  await page.getByText("Was heißt das?").click();
  await expect(satz).toBeVisible();
  await pruefeLesbarkeit(page);
});

test("Lücken und Fehler: „Passt so“ blendet aus, lässt sich zurückholen", async ({ page }) => {
  await page.goto("./#/luecken");
  await expect(page.getByRole("heading", { level: 1, name: "Lücken und Fehler" })).toBeVisible();
  await page.getByRole("button", { name: /^Unklare Daten/ }).click();
  const knoepfe = page.getByRole("button", { name: "Passt so" });
  const vorher = await knoepfe.count();
  expect(vorher).toBeGreaterThan(0);
  await pruefeLesbarkeit(page);
  await knoepfe.first().click();
  await expect(knoepfe).toHaveCount(vorher - 1);
  await page.getByRole("switch", { name: "Ausgeblendete zeigen (1)" }).click();
  await page.getByRole("button", { name: /^Unklare Daten \(1\)/ }).last().click();
  await page.getByRole("button", { name: "Wieder zeigen" }).click();
  await expect(page.getByRole("switch")).toBeHidden();
});

test("Familienbuch: Umfang wählen, Deckblatt für sich, Einzelperson ohne Deckblatt", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_peter");
  await page.getByRole("link", { name: "Drucken" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Familienbuch" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Deckblatt" })).toBeHidden();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByLabel("Umfang").selectOption("Mit Vorfahren");
  await expect(page.getByRole("heading", { name: "Die Vorfahren von Peter Muster" })).toBeVisible();
  await page.getByLabel("Generationen").selectOption("1");
  await expect(page.getByRole("article")).toHaveCount(3);
  await pruefeLesbarkeit(page);
  if (isMobile) return;
  const seiten = (await page.pdf({ preferCSSPageSize: true })).toString("latin1").match(/\/Type\s*\/Page\b/g)!.length;
  expect(seiten).toBeGreaterThan(1);
});

test("Handy: zum ganzen Stammbaum aus der Familie und am Reiter „Baum“, von dort zum Poster", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Am Computer steht der Knopf über dem Stammbaum");
  await page.goto("./#/baum/p_friedrich");
  await page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Alle", exact: true }).click();
  const bild = page.getByRole("group", { name: /^Ganzer Stammbaum/ });
  // Ohne Rollen ganz zu sehen.
  await expect(bild).toBeInViewport({ ratio: 0.95 });
  await pruefeLesbarkeit(page);
  // Bis auf Umschalter, Name samt „Ansicht“ und Reiter der ganze Schirm, und die Person, von der man kommt, steht frei darin.
  const [flaeche, person] = [(await bild.boundingBox())!, (await bild.locator('[data-person="p_friedrich"]').boundingBox())!];
  expect(flaeche.height).toBeGreaterThan(page.viewportSize()!.height * 0.69);
  expect(person.x).toBeGreaterThanOrEqual(0);
  expect(person.x + person.width).toBeLessThanOrEqual(flaeche.width);
  expect(person.y).toBeGreaterThan(flaeche.y);
  expect(person.y + person.height).toBeLessThan(flaeche.y + flaeche.height - 52);
  // Ausgeblendet bleibt der Überblick auch beim nächsten Mal weg.
  const einstellungen = ansichtsmenue(page);
  const ueberblick = page.getByRole("switch", { name: "Überblick zeigen" });
  await einstellungen.click();
  await ueberblick.click();
  await expect.poll(async () => (await bild.boundingBox())!.height).toBeGreaterThan(flaeche.height + 20);
  await page.reload();
  await einstellungen.click();
  await expect(ueberblick).not.toBeChecked();
  await expect(page.getByText("verheiratet", { exact: true })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Als Poster drucken" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Als Poster drucken" })).toBeVisible();
  await page.goto("./#/baum/alle");
  await expect(bild).toBeVisible();
});

test("Handy: Menü „Ansicht“ im Baum einer Person mit Richtung, Zeichenerklärung und Pfeilen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Am Computer steht sie über dem Bild");
  await page.goto("./#/baum/p_peter?gross=1");
  const liste = page.getByRole("list", { name: "Zeichenerklärung" });
  const knopf = ansichtsmenue(page);
  await expect(knopf).toBeVisible();
  await expect(liste).toHaveCount(0);
  await knopf.click();
  await expect(liste).toContainText("hier geht es zu den Kindern");
  await expect(page.getByRole("combobox", { name: "Richtung" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.keyboard.press("Escape");
  await expect(liste).toHaveCount(0);
});

test("Handy: Fächer, Leiter, Doppelfächer und Herkunft sind zu Beginn ganz zu sehen, die Leiste verdeckt nichts", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Am Computer beginnt die Ansicht näher");
  await page.setViewportSize({ width: 360, height: 620 });
  for (const art of ["faecher", "leiter", "doppel", "leben", "herkunft"]) {
    await page.goto(`./#/faecher/p_peter?art=${art}`);
    const flaeche = page.getByRole("group", { name: /verschiebbar$/ });
    await expect(flaeche).toBeVisible();
    const f = (await flaeche.boundingBox())!;
    const leiste = (await page.getByRole("button", { name: "Ansicht zurücksetzen" }).boundingBox())!;
    if (art === "leben") continue;
    const b = (await flaeche.locator("svg").first().boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(f.x);
    expect(b.y).toBeGreaterThanOrEqual(f.y);
    expect(b.x + b.width).toBeLessThanOrEqual(f.x + f.width);
    expect(b.y + b.height).toBeLessThanOrEqual(leiste.y);
  }
});

test("Handy: Reiter „Baum“ mit Umschalter, die letzte Ansicht bleibt gemerkt", async ({ page, isMobile }) => {
  test.skip(!isMobile, "nur am Handy");
  await page.goto("./#/baum/p_karl");
  const reiter = page.getByRole("navigation", { name: "Hauptmenü" });
  const ansicht = page.getByRole("navigation", { name: "Ansicht" });
  await ansicht.getByRole("link", { name: "Alle", exact: true }).click();
  await expect(page.locator('[data-person="p_karl"]')).toBeInViewport();
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Start", exact: true }).click();
  await reiter.getByRole("link", { name: "Baum", exact: true }).click();
  await expect(page.getByRole("group", { name: /^Ganzer Stammbaum/ })).toBeVisible();
  await page.goto("./#/baum/alle?person=p_karl");
  await ansicht.getByRole("link", { name: "Familie" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Karl Muster" })).toBeAttached();
  await page.getByRole("link", { name: "Start", exact: true }).click();
  await reiter.getByRole("link", { name: "Baum", exact: true }).click();
  await expect(ansicht.getByRole("link", { name: "Familie" })).toHaveAttribute("aria-current", "page");
  await ansicht.getByRole("link", { name: "Verwandte", exact: true }).click();
  await page.getByRole("link", { name: "Start", exact: true }).click();
  await reiter.getByRole("link", { name: "Baum", exact: true }).click();
  await expect(page.getByRole("group", { name: /^Stammbaum, mit/ })).toBeVisible();
});

test("PC: Stammbaum umschalten, die Form bleibt gemerkt, Geschwister stehen neben der Person", async ({ page, isMobile }) => {
  test.skip(isMobile, "am Handy hat jede Ansicht ihre Adresse");
  await page.goto("./#/baum/p_peter");
  const ansicht = page.getByRole("navigation", { name: "Ansicht" });
  await expect(ansicht.getByRole("link", { name: "Verwandte", exact: true })).toHaveAttribute("aria-current", "page");
  await ansicht.getByRole("link", { name: "Familie" }).click();
  await expect(ansicht.getByRole("link", { name: "Familie" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Peter Muster" })).toBeVisible();
  const person = (await page.getByRole("region", { name: /^Peter/ }).boundingBox())!;
  const geschwister = (await page.getByRole("heading", { name: /Geschwister$/ }).boundingBox())!;
  expect(geschwister.x).toBeGreaterThan(person.x + person.width);
  expect(Math.abs(geschwister.y - person.y)).toBeLessThan(30);
  await pruefeLesbarkeit(page);
  await page.goto("./#/baum/p_karl");
  await expect(ansicht.getByRole("link", { name: "Familie" })).toHaveAttribute("aria-current", "page");
  await ansicht.getByRole("link", { name: "Alle", exact: true }).click();
  await expect(page.locator('[data-person="p_karl"]')).toBeInViewport();
  const menue = page.getByRole("navigation", { name: "Hauptmenü" }).filter({ visible: true });
  await menue.getByRole("link", { name: "Startseite" }).click();
  await menue.getByRole("link", { name: "Stammbaum", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ganzer Stammbaum" })).toBeVisible();
  await ansicht.getByRole("link", { name: "Verwandte", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Stammbaum von/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Drucken" })).toBeVisible();
});

test("Handy: durch die Familie wandern, mit Pfeilen, Weg und Sprung ans Ende", async ({ page, isMobile }) => {
  test.skip(!isMobile, "nur am Handy");
  await page.goto("./#/baum/p_peter");
  const main = page.getByRole("main");
  const titel = (name: string) => expect(page.getByRole("heading", { level: 1, name: `Stammbaum von ${name}` })).toBeAttached();
  const weg = page.getByRole("navigation", { name: "Weg bis hierher" });
  await expect(weg).toHaveCount(0);
  // Friedrichs Eltern sind eingetragen, Gertrudes nicht.
  await expect(main.getByRole("link", { name: /^Gertrude Muster.*(?<!Eltern eingetragen)$/ })).toBeVisible();
  await main.getByRole("link", { name: /Friedrich Muster.*Eltern eingetragen/ }).click();
  await titel("Friedrich Muster");
  await main.getByRole("link", { name: /Karl Muster.*Eltern eingetragen/ }).click();
  await titel("Karl Muster");
  await expect(weg.getByRole("listitem").filter({ hasText: /./ })).toHaveText(["Peter", "Friedrich", "Karl"]);
  await expect(main.getByRole("link", { name: /Friedrich Muster.*Kinder eingetragen/ })).toBeVisible();
  await pruefeLesbarkeit(page);
  await weg.getByRole("link", { name: "Friedrich" }).click();
  await titel("Friedrich Muster");
  await expect(weg.getByRole("listitem").filter({ hasText: /./ })).toHaveText(["Peter", "Friedrich"]);

  await page.getByRole("button", { name: "Ganz zurück" }).click();
  const auswahl = page.getByRole("dialog", { name: "Ganz zurück" });
  await pruefeLesbarkeit(page);
  await auswahl.getByRole("link").first().click();
  await expect(auswahl).toBeHidden();
  await expect(page.getByText("Ganz zurück")).toHaveCount(0);
  await expect(page.getByText("Ganz nach vorn")).toBeVisible();
});

test("Im Baum suchen: im ganzen Stammbaum springt das Bild hin, sonst rückt die Person in die Mitte", async ({ page, isMobile }) => {
  const finde = async (text: string, name: RegExp) => {
    await page.getByRole("button", { name: "Im Baum suchen" }).click();
    await page.getByRole("dialog").getByRole("combobox").fill(text);
    await page.getByRole("option", { name }).first().click();
    await expect(page.getByRole("dialog")).toBeHidden();
  };
  await page.goto("./#/baum/alle?person=p_peter");
  const bild = page.getByRole("group", { name: /^Ganzer Stammbaum/ });
  // Ganz herausgezoomt wäre die gefundene Person nicht zu lesen.
  for (let i = 0; i < 8; i++) await page.getByRole("button", { name: "Verkleinern" }).click();
  await finde("Ignatz Muster", /^Ignaz Muster/);
  const kasten = bild.locator('[data-person="p_ignaz"]');
  await expect(kasten).toContainText("gefunden");
  // Am Handy verdeckten die Details das halbe Bild, am PC gehen sie mit.
  await expect(page.getByRole("complementary", { name: isMobile ? /^Details/ : "Details zu Ignaz Muster" })).toHaveCount(isMobile ? 0 : 1);
  const [f, k] = [(await bild.boundingBox())!, (await kasten.boundingBox())!];
  expect(Math.abs(k.x + k.width / 2 - f.x - f.width / 2)).toBeLessThan(3);
  expect(Math.abs(k.y + k.height / 2 - f.y - f.height / 2)).toBeLessThan(3);
  expect(k.width).toBeGreaterThan(120);
  await pruefeLesbarkeit(page);
  await kasten.click();
  await expect(kasten).not.toContainText("gefunden");
  await expect(page.getByRole("complementary", { name: "Details zu Ignaz Muster" })).toBeVisible();

  await page.goto("./#/baum/p_peter?gross=1");
  await finde("Karl Muster", /^Karl Muster/);
  await expect(page.getByRole("heading", { level: 1, name: "Stammbaum von Karl Muster" })).toBeAttached();
  await expect(page.getByRole("group", { name: /^Stammbaum, mit/ })).toBeVisible();
});

test("Suchfeld auf der Startseite: Vorschläge beim Hineinklicken, Esc schließt, alle zum Blättern", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_ignaz");
  await expect(page.getByRole("heading", { level: 1, name: /Ignaz Muster/ })).toBeVisible();
  await page.goto("./#/");
  const treffer = page.getByRole("option");
  await expect(treffer).toHaveCount(0);
  const feld = await suchfeld(page);
  await feld.click();
  // Acht Personen und „Alle Personen anzeigen“.
  await expect(treffer).toHaveCount(9);
  await expect(treffer.first()).toContainText("Ignaz Muster");
  await expect(treffer.filter({ hasText: "Hier beginnt der Stammbaum" })).toHaveCount(1);
  await pruefeLesbarkeit(page);
  if (!isMobile) {
    // Die Liste liegt über der Seite, ein Klick darunter geht deshalb nicht daneben.
    await feld.press("Escape");
    await expect(treffer).toHaveCount(0);
    await feld.click();
    await page.getByRole("heading", { level: 1 }).click();
    await expect(treffer).toHaveCount(0);
    await feld.click();
  }
  await feld.fill("Rosa Mus");
  await expect(treffer.first()).toContainText("Rosa");
  await feld.fill("");
  await expect(treffer).toHaveCount(9);
  await page.getByRole("option", { name: "Alle Personen anzeigen" }).click();
  await expect(treffer).toHaveCount(31);
  await pruefeLesbarkeit(page);
  await page.getByRole("option", { name: /Rosa Muster/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /Rosa/ })).toBeVisible();
});

test("Wie verwandt?: zuerst die Person, bei der der Stammbaum beginnt, die schon gewählte wird nicht noch einmal vorgeschlagen", async ({ page }) => {
  await page.goto("./#/person/p_ignaz");
  await expect(page.getByRole("heading", { level: 1, name: /Ignaz Muster/ })).toBeVisible();
  await page.goto("./#/verwandt");
  await page.getByRole("button", { name: /^Erste Person/ }).click();
  const treffer = page.getByRole("dialog").getByRole("option");
  await expect(treffer).toHaveCount(9);
  await expect(treffer.first()).toContainText("Hier beginnt der Stammbaum");
  await page.getByRole("dialog").getByRole("combobox").press("Enter");
  await page.getByRole("button", { name: /^Zweite Person/ }).click();
  await expect(treffer.first()).toContainText("Ignaz Muster");
  await expect(treffer.filter({ hasText: "Hier beginnt der Stammbaum" })).toHaveCount(0);
});

test("Familie in Zahlen: Älteste, Vornamen, Alter und Geschwister, mit Weg zur Person", async ({ page, isMobile }) => {
  await page.clock.setFixedTime(new Date(2026, 5, 20, 12));
  await page.goto(isMobile ? "./#/mehr" : "./");
  await page.getByRole(isMobile ? "main" : "complementary").getByRole("link", { name: "Familie in Zahlen" }).click();
  const kasten = (name: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name }) });
  await expect(kasten("Älteste Lebende").getByRole("link").first()).toContainText("Rudolf Motiv");
  await expect(kasten("Die längsten Leben").getByRole("link").first()).toContainText("wurde 88 Jahre alt");
  await expect(kasten("Häufigste Vornamen").getByRole("listitem")).toHaveText(["Karl2"]);
  await expect(kasten("Wie alt man wurde").getByRole("listitem").first()).toContainText("20. Jahrhundert");
  await expect(kasten("Größte Geschwisterschar").getByRole("listitem").first()).toContainText("4");
  await kasten("Älteste Lebende").getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Rudolf Motiv" })).toBeVisible();
  await page.getByRole("button", { name: /Zurück zu „Familie in Zahlen“/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Familie in Zahlen" })).toBeVisible();
});

test("Familie in Zahlen: „Anpassen“ blendet Abschnitte aus, das Gerät merkt es sich", async ({ page }) => {
  await page.goto("./#/zahlen");
  const ueberschrift = (name: string) => page.getByRole("heading", { level: 2, name, exact: true });
  for (const name of ["Längste Ehen", "Häufigste Nachnamen", "Geburtstage nach Monat"]) await expect(ueberschrift(name)).toBeVisible();
  await page.getByRole("button", { name: "Anpassen" }).click();
  await pruefeLesbarkeit(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("switch", { name: "Häufigste Nachnamen" }).click();
  await dialog.getByRole("button", { name: "Fertig" }).click();
  await expect(ueberschrift("Häufigste Nachnamen")).toHaveCount(0);
  await page.reload();
  await expect(ueberschrift("Längste Ehen")).toBeVisible();
  await expect(ueberschrift("Häufigste Nachnamen")).toHaveCount(0);

  await page.getByRole("button", { name: "Anpassen" }).click();
  for (const schalter of await dialog.getByRole("switch", { checked: true }).all().then((alle) => alle.reverse())) await schalter.click();
  await dialog.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByText("Alles ist ausgeblendet.")).toBeVisible();
  await page.getByRole("button", { name: "Anpassen" }).click();
  await dialog.getByRole("switch", { name: "Häufigste Nachnamen" }).click();
  await dialog.getByRole("button", { name: "Fertig" }).click();
  await expect(ueberschrift("Häufigste Nachnamen")).toBeVisible();
});

test("Schrift „Sehr groß“: keine Seite ist breiter als der Schirm, Felder bleiben breit genug", async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 360, height: 740 } : { width: 1366, height: 768 });
  await page.addInitScript(() => localStorage.setItem("anzeige", JSON.stringify({ groesse: "sehrgross", fassung: 2 })));
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-groesse", "sehrgross");
  for (const seite of ["", "mehr", "person/p_friedrich", "geburtstage", "luecken", "verlauf", "anzeige", "faecher", "einstellungen", "poster", "person/p_friedrich/bearbeiten?abschnitt=leben"]) {
    await page.goto(`./#/${seite}`);
    await expect(page.getByRole("main").getByRole("heading").first()).toBeAttached();
    const zuBreit = () => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector("main")!.scrollWidth) - document.documentElement.clientWidth);
    await expect.poll(zuBreit, seite).toBeLessThanOrEqual(1);
  }
  const datum = page.getByRole("group", { name: "Geburt" }).getByLabel("Datum");
  const [breite, rem] = [(await datum.boundingBox())!.width, await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))];
  expect(breite / rem).toBeGreaterThan(9);
});

test("Tod vor der Geburt: ein Hinweis am Feld, gespeichert wird trotzdem", async ({ page }) => {
  await page.goto("./#/person/p_friedrich/bearbeiten?abschnitt=leben");
  const feld = page.getByRole("group", { name: "Tod", exact: true }).getByLabel("Datum");
  if (!(await feld.count())) await page.getByRole("button", { name: "Tod", exact: true }).click();
  await feld.fill("1930");
  const hinweis = page.getByText("Das liegt vor der Geburt (12. Mai 1938). Stimmt das?");
  await expect(hinweis).toBeVisible();
  await feld.fill("1990");
  await expect(hinweis).toHaveCount(0);
  await feld.fill("1930");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Friedrich Muster/ })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("1930");
});
