import { chromium, expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const SEITEN = [
  "", "person/p_maria", "person/p_maria/bearbeiten", "baum/p_friedrich", "baum/p_friedrich?gross=1", "baum/alle", "personen", "verwandt/p_peter/p_rosa",
  "aelteste/p_peter", "faecher/p_peter", "faecher/p_peter?art=doppel", "faecher/p_peter?art=leben", "faecher/p_peter?art=herkunft", "faecher/p_peter?art=alter", "faecher/p_peter?art=wanderung", "faecher/p_peter?art=gesichter", "faecher/p_peter?art=namen", "zeitleiste/p_friedrich", "diashow/p_friedrich", "film/p_peter", "kette/p_peter", "fotowand", "zahlen", "karte", "hoefe", "hof/Lindenhof", "luecken", "buch", "orte", "verlauf", "teilen", "mehr", "daten", "anzeige",
];
const schriftgroesse = (page: Page) => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
const grund = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// Größte Schrift zugleich mit jedem Farbprofil: Kontrast, Klickflächen und kein seitliches Rollen.
for (const farben of ["warm", "wald", "alpenblau", "weinrot", "lavendel", "foto", "dunkel", "nacht", "kontrast"]) {
  test(`Anzeige ${farben}, sehr groß: alle Seiten lesbar`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
    await page.addInitScript((f) => localStorage.setItem("anzeige", JSON.stringify({ farben: f, groesse: "sehrgross" })), farben);
    for (const seite of SEITEN) {
      await test.step(seite || "Startseite", async () => {
        await page.goto(`./#/${seite}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await pruefeLesbarkeit(page);
      });
    }
  });
}

// 320 px ist das schmalste, was noch vorkommt.
for (const breite of [320, 360]) {
  test(`Anzeige kompakt bei ${breite} px: alle Seiten lesbar, alles antippbar`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "nur am Handy voreingestellt");
    test.setTimeout(120_000);
    await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
    await page.setViewportSize({ width: breite, height: 700 });
    for (const seite of SEITEN) {
      await test.step(seite || "Startseite", async () => {
        await page.goto(`./#/${seite}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await schriftgroesse(page)).toBeCloseTo(16);
        await pruefeLesbarkeit(page);
      });
    }
  });
}

test("Größe: am Handy Kompakt, am PC Mittel voreingestellt, Gewähltes bleibt", async ({ page, isMobile }) => {
  const vorgabe = isMobile ? 16 : 17;
  const mit = async (gespeichert: object | null) => {
    await page.evaluate((g) => (g ? localStorage.setItem("anzeige", JSON.stringify(g)) : localStorage.removeItem("anzeige")), gespeichert);
    await page.reload();
    return schriftgroesse(page);
  };
  await page.goto("./#/anzeige");
  expect(await schriftgroesse(page)).toBeCloseTo(vorgabe);
  // Aus früheren Fassungen: „normal“ kam auch mit, wenn nur die Farben gewählt waren.
  expect(await mit({ farben: "dunkel", groesse: "normal" })).toBeCloseTo(vorgabe);
  await expect(page.getByRole("radio", { name: /^Dunkel/ })).toBeChecked();
  expect(await mit({ farben: "hell", groesse: "gross" })).toBeCloseTo(21.6);
  await mit(null);
  await page.getByRole("radio", { name: /^Warm/ }).check();
  await page.reload();
  expect(await schriftgroesse(page)).toBeCloseTo(vorgabe);
  await expect(page.getByRole("radio", { name: /^Warm/ })).toBeChecked();
  await page.getByRole("radio", { name: "Normal", exact: true }).check();
  await page.reload();
  expect(await schriftgroesse(page)).toBeCloseTo(18);
  // Mit 0.32.0 gewählt: bleibt genau so.
  expect(await mit({ groesse: "normal", fassung: 2 })).toBeCloseTo(18);
  expect(await mit({ groesse: "kompakt", fassung: 2 })).toBeCloseTo(16);
  for (const [name, px] of [["Klein", 16.5], ["Mittel", 17]] as const) {
    await page.getByRole("radio", { name, exact: true }).check();
    await page.reload();
    expect(await schriftgroesse(page)).toBeCloseTo(px);
  }
  await page.getByRole("radio", { name: "Kompakt", exact: true }).check();
  await pruefeLesbarkeit(page);
  await page.reload();
  expect(await schriftgroesse(page)).toBeCloseTo(16);
});

for (const groesse of ["kompakt", "klein", "mittel"]) {
  test(`Anzeige ${groesse} am kleinen Laptop: alle Seiten lesbar`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Handy siehe oben");
    test.setTimeout(120_000);
    await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
    await page.addInitScript((g) => localStorage.setItem("anzeige", JSON.stringify({ groesse: g, fassung: 2 })), groesse);
    await page.setViewportSize({ width: 1257, height: 650 });
    for (const seite of SEITEN) {
      await test.step(seite || "Startseite", async () => {
        await page.goto(`./#/${seite}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await pruefeLesbarkeit(page);
      });
    }
  });
}

const menueLinks = (page: Page) => page.getByRole("complementary").getByRole("navigation", { name: "Hauptmenü" });
/** So viele Punkte müsste man im Menü rollen. */
const zuRollen = (page: Page) =>
  menueLinks(page).evaluate((el) => Math.max(...[...el.querySelectorAll("*")].filter((e) => getComputedStyle(e).overflowY === "auto").map((e) => e.scrollHeight - e.clientHeight)));

test("Menü links kommt ohne Rollen aus: hoch ganz offen, niedrig mit einer offenen Gruppe", async ({ page, isMobile }) => {
  test.skip(isMobile, "nur am PC");
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("./");
  const menue = menueLinks(page);
  const punkt = (name: string) => menue.getByRole("link", { name, exact: true });
  await expect(punkt("Startseite")).toBeVisible();
  expect(await zuRollen(page)).toBeLessThanOrEqual(0);
  await expect(menue.getByRole("button", { name: "Entdecken" })).toHaveCount(0);
  // Auch ohne Aufklappen heben sich die Rubriken ab.
  await expect(menue.getByRole("group", { name: "Entdecken" })).toHaveCSS("border-top-width", "1px");
  await expect(punkt("Zeitleiste")).toBeVisible();
  await expect(punkt("Lücken und Fehler")).toBeVisible();

  // Etwas niedriger rücken erst die Zeilen zusammen, bevor etwas zuklappt.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => (await punkt("Zeitleiste").boundingBox())!.height).toBeLessThan(30);
  await expect(menue.getByRole("button", { name: "Entdecken" })).toHaveCount(0);
  expect(await zuRollen(page)).toBeLessThanOrEqual(0);
  await pruefeLesbarkeit(page);

  // Zugeklappte Gruppen sagen, was darin steckt, solange dafür Platz ist.
  await page.setViewportSize({ width: 1257, height: 780 });
  await expect(menue.getByText("Fotos, Lücken")).toBeVisible();
  expect(await zuRollen(page)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1257, height: 640 });
  await expect(menue.getByText("Fotos, Lücken")).toHaveCount(0);
  const entdecken = menue.getByRole("button", { name: "Entdecken" });
  const ergaenzen = menue.getByRole("button", { name: "Ergänzen" });
  await expect(entdecken).toHaveAttribute("aria-expanded", "true");
  await expect(ergaenzen).toHaveAttribute("aria-expanded", "false");
  await ergaenzen.click();
  await expect(punkt("Zeitleiste")).toHaveCount(0);
  expect(await zuRollen(page)).toBeLessThanOrEqual(0);
  for (const name of ["Startseite", "Stammbaum", "Alle Personen", "Lücken und Fehler", "Einstellungen"]) await expect(punkt(name)).toBeInViewport({ ratio: 1 });
  await pruefeLesbarkeit(page);
  // Die Gruppe der geöffneten Seite geht von selbst auf, und zugeklappt bleibt sie, bis man sie braucht.
  await page.goto("./#/zeitleiste");
  await expect(punkt("Zeitleiste")).toHaveAttribute("aria-current", "page");
  await entdecken.click();
  await expect(punkt("Zeitleiste")).toHaveCount(0);

  // Ganz niedrig bliebe der Mitte zu wenig Platz: Dann rollt alles gemeinsam.
  await page.setViewportSize({ width: 1257, height: 400 });
  await punkt("Einstellungen").scrollIntoViewIfNeeded();
  await expect(punkt("Einstellungen")).toBeInViewport({ ratio: 1 });
  await expect(punkt("Startseite")).not.toBeInViewport();
  // Mehr als oben: Außer auf der Startseite steht „Person suchen“ mit im Menü, im Beispiel dazu der Hinweis darauf.
  await page.setViewportSize({ width: 1440, height: 980 });
  await expect(entdecken).toHaveCount(0);
  await expect(punkt("Zeitleiste")).toBeVisible();
});

// 6: Das Gerät meldet Finger und Maus. 2: Es meldet nur den Finger, so wie manches Surface, auch mit Maus daran.
for (const gemeldet of [6, 2]) {
  test(`Laptop mit Touchscreen und Maus gilt als Computer (Zeigegeräte ${gemeldet})`, async ({ isMobile, baseURL }) => {
    test.skip(isMobile, "nur am PC");
    // Das lässt sich nur beim Start des Browsers einstellen.
    const browser = await chromium.launch({ args: [`--blink-settings=primaryPointerType=2,availablePointerTypes=${gemeldet}`] });
    const page = await browser.newPage({ baseURL, viewport: { width: 1550, height: 910 } });
    await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
    await page.goto("./");
    expect(await page.evaluate(() => [matchMedia("(pointer: coarse)").matches, matchMedia("(any-pointer: fine)").matches])).toEqual([true, gemeldet === 6]);
    const zeile = menueLinks(page).getByRole("link", { name: "Startseite" });
    const hoehe = async () => (await zeile.boundingBox())!.height;
    if (gemeldet === 2) expect(await hoehe()).toBeGreaterThan(44);
    await page.mouse.move(700, 400);
    for (const mal of ["sofort", "nach dem Neuladen"]) {
      await expect.poll(hoehe, mal).toBeLessThan(34);
      expect(await schriftgroesse(page)).toBeCloseTo(17);
      await expect(menueLinks(page).getByRole("link", { name: "Zeitleiste" })).toBeVisible();
      await page.reload();
    }
    await browser.close();
  });
}

test("Startseite am Handy: ein Suchfeld, flacher Beginn, kurze Gedenktage, Reiter „Start“", async ({ page, isMobile }) => {
  await page.clock.setFixedTime(new Date(2026, 5, 20, 12));
  await page.goto("./");
  const haupt = page.getByRole("main");
  await expect(haupt.getByRole("combobox")).toHaveCount(isMobile ? 0 : 1);
  await expect(haupt.getByRole("link", { name: /Stammbaum öffnen/ })).toHaveCount(1);
  const tage = page.getByRole("region", { name: "Heute in der Familie" });
  const eintraege = tage.getByRole("listitem");
  const alle = await page.evaluate(() => document.querySelectorAll("[aria-labelledby=gedenktage] li").length);
  if (isMobile && alle > 3) {
    await expect(eintraege).toHaveCount(3);
    await tage.getByRole("button", { name: `Alle ${alle} anzeigen` }).click();
  }
  if (isMobile) await expect(eintraege).toHaveCount(alle);
  if (!isMobile) {
    // Bild und Name führen zur Person, wie bei „Zuletzt angesehen“ daneben; dann ist es am engsten.
    await haupt.getByRole("link", { name: /Der Stammbaum beginnt bei Friedrich Muster/ }).click();
    await expect(page).toHaveURL(/person\/p_friedrich$/);
    await page.goto("./#/person/p_maria");
    await expect(haupt.getByRole("heading", { level: 1, name: /Maria/ })).toBeVisible();
    await menueLinks(page).getByRole("link", { name: "Startseite" }).click();
    await expect(haupt.getByRole("heading", { name: "Zuletzt angesehen" })).toBeVisible();
    await expect(haupt.getByRole("link", { name: "Stammbaum öffnen" }).filter({ visible: true })).toBeVisible();
    return;
  }
  await page.goto("./#/person/p_maria");
  await page.getByRole("link", { name: "Start", exact: true }).click();
  await expect(haupt.getByRole("heading", { name: "Zuletzt angesehen" })).toBeVisible();
  await expect(haupt.getByText("Der Stammbaum beginnt bei", { exact: true }).filter({ visible: true })).toBeVisible();
});

test("Bei wem der Stammbaum beginnt, stellt man nur in den Einstellungen um", async ({ page }) => {
  await page.goto("./#/einstellungen");
  const haupt = page.getByRole("main");
  await expect(haupt.getByText(/^Der Stammbaum beginnt bei Friedrich Muster\./)).toBeVisible();
  await pruefeLesbarkeit(page);
  await haupt.getByRole("button", { name: "Andere Person wählen" }).click();
  const dialog = page.getByRole("dialog", { name: "Person wählen" });
  await dialog.getByRole("combobox").fill("Peter Muster");
  await dialog.getByRole("option", { name: /Peter Muster/ }).first().click();
  await expect(haupt.getByText(/^Der Stammbaum beginnt bei Peter Muster\./)).toBeVisible();
  // Ohne neu zu laden, denn das Beispiel vergisst Änderungen.
  await page.goto("./#/");
  await expect(haupt.getByRole("link", { name: /Der Stammbaum beginnt bei Peter Muster/ }).filter({ visible: true })).toBeVisible();
  await expect(haupt.getByRole("button", { name: /ändern/ })).toHaveCount(0);
});

test("Personenkarte: leere Kästen unten, Zeitleiste ohne „mit 0 Jahren“", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_maria");
  const titel = () => page.getByRole("main").getByRole("heading", { level: 2 }).allTextContents();
  const y = async (name: string) => (await page.getByRole("main").getByRole("heading", { level: 2, name, exact: true }).boundingBox())!.y;
  const nachDerGeschichte = async () => {
    const orte = [await y("Familie"), await y("Lebensgeschichte"), ...(isMobile ? [await y("Lebenslauf")] : []), await y("Fotos"), ...(isMobile ? [await y("Dokumente"), await y("Mehr zu dieser Person")] : [])];
    expect(orte).toEqual([...orte].sort((a, b) => a - b));
  };
  await expect(page.getByRole("heading", { name: "Fotos" })).toBeVisible();
  await nachDerGeschichte();
  // Das erste Foto bleibt, wo es hinzugefügt wurde; beim nächsten Öffnen steht es oben.
  await page.getByLabel("Foto hinzufügen").setInputFiles({ name: "bild.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await expect(page.getByRole("status").filter({ hasText: "Foto hinzugefügt" }).first()).toBeAttached();
  await nachDerGeschichte();
  await page.goto("./#/zeitleiste/p_friedrich");
  await expect(page.getByText("Getauft")).toBeVisible();
  await expect(page.getByText(/mit (etwa )?0 Jahren/)).toHaveCount(0);
  await page.goto("./#/person/p_maria");
  await expect(page.getByRole("heading", { name: "Fotos" })).toBeVisible();
  expect((await titel())[0]).toBe("Fotos");
});

test("Anzeige: wählen wirkt sofort, bleibt nach dem Neuladen, Druck bleibt hell", async ({ page, isMobile }) => {
  await page.goto("./#/anzeige");
  const schrift = () => schriftgroesse(page);
  expect(await schrift()).toBeCloseTo(isMobile ? 16 : 17);
  const hell = await grund(page);
  await page.getByRole("radio", { name: /^Groß/ }).check();
  await page.getByRole("radio", { name: /^Dunkel/ }).check();
  expect(await schrift()).toBeCloseTo(21.6);
  await expect.poll(() => grund(page)).not.toBe(hell);
  const dunkel = await grund(page);
  await page.reload();
  await expect(page.getByRole("radio", { name: /^Dunkel/ })).toBeChecked();
  expect(await grund(page)).toBe(dunkel);
  await page.emulateMedia({ media: "print" });
  expect(await grund(page)).toBe("rgb(255, 255, 255)");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim())).toBe("#23291f");
  await page.emulateMedia({ media: "screen", colorScheme: "light" });
  await page.getByRole("radio", { name: /^Wie mein Gerät/ }).check();
  await expect.poll(() => grund(page)).toBe(hell);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => grund(page)).toBe(dunkel);
});

test("Datenschutz: ohne Anmeldung lesbar und verlinkt", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem("beispiel"));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Was ist das?" })).toBeVisible();
  await pruefeLesbarkeit(page);
  const fremde: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) fremde.push(r.url());
  });
  await page.getByRole("link", { name: "Datenschutz" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Datenschutz" })).toBeVisible();
  await pruefeLesbarkeit(page);
  expect(fremde).toEqual([]);
  await page.getByRole("link", { name: /Zur App/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Willkommen" })).toBeVisible();
});

test("Altes Foto tönt die Bildnisse, und eine falsch kopierte Adresse wird aufgeräumt", async ({ page }) => {
  await page.goto("./*#/person/p_maria");
  await expect(page.getByRole("heading", { level: 1, name: /Maria/ })).toBeVisible();
  expect(new URL(page.url()).pathname).not.toContain("*");
  expect(page.url()).toContain("#/person/p_maria");
  await page.goto("./#/anzeige");
  await page.getByRole("radio", { name: /^Altes Foto/ }).check();
  const filter = await page.evaluate(() => {
    const bild = document.body.appendChild(Object.assign(new Image(), { className: "bildnis" }));
    return getComputedStyle(bild).filter;
  });
  expect(filter).toBe("sepia(0.55)");
});

test("Startseite am Laptop: ohne Rollen bis zu den Gedenktagen, nur ein Suchfeld, Titel änderbar", async ({ page, isMobile }) => {
  test.skip(isMobile, "nur am PC");
  await page.setViewportSize({ width: 1257, height: 650 });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Heute in der Familie" })).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Zuletzt angesehen" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Person suchen", exact: true })).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog").getByRole("combobox")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("./#/einstellungen");
  await expect(page.getByRole("button", { name: "Person suchen", exact: true })).toBeVisible();
  await page.getByLabel("Titel", { exact: true }).fill("Musters Ahnen");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("complementary").getByText("Musters Ahnen", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByLabel("Titel", { exact: true })).toHaveValue("Familie Muster");
});

test("Der Hinweis „Rückgängig“ kommt und geht, ohne dass sich das Menü bewegt", async ({ page, isMobile }) => {
  test.skip(isMobile, "nur am PC");
  const menue = menueLinks(page);
  // Erst nach zwei gezeichneten Bildern: Vorher hat das Menü die neue Höhe noch gar nicht gemessen.
  const lage = () => menue.evaluate(async (el) => {
    for (let i = 0; i < 2; i++) await new Promise((weiter) => requestAnimationFrame(() => setTimeout(weiter)));
    return [el, ...el.querySelectorAll("a, button, [role=group]")].map((e) => JSON.stringify(e.getBoundingClientRect()));
  });
  const rueckgaengig = page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true });
  await page.goto("./#/einstellungen");
  await expect(menue.getByRole("link", { name: "Startseite" })).toBeVisible();
  // Darunter ist auch die Höhe, bei der gerade noch alles offen ist.
  for (let hoehe = 1000; hoehe >= 760; hoehe -= 40) {
    await page.setViewportSize({ width: 1300, height: hoehe });
    // Bis sich das Menü an die neue Höhe angepasst hat.
    let vorher = await lage();
    await expect.poll(async () => { const alt = vorher; vorher = await lage(); return vorher.join() === alt.join(); }, { intervals: [200] }).toBe(true);
    await page.getByLabel("Titel", { exact: true }).fill("Ahnen");
    await page.getByRole("button", { name: "Speichern und schließen" }).click();
    await expect(rueckgaengig).toBeInViewport({ ratio: 1 });
    expect(await lage(), `${hoehe} mit Hinweis`).toEqual(vorher);
    if (hoehe === 1000) await pruefeLesbarkeit(page);
    await rueckgaengig.click();
    await expect(rueckgaengig).toHaveCount(0);
    expect(await lage(), `${hoehe} ohne Hinweis`).toEqual(vorher);
  }
});
