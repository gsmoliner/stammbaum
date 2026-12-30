import { expect, test, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const verwerfen = (page: Page) => page.getByRole("alertdialog", { name: /^(Eingaben verwerfen|Änderungen speichern)\?$/ });

const ABSCHNITTE = ["Name", "Leben", "Beruf, Hobby, Religion", "Lebensgeschichte", "Kirchenbuch", "Vertrauliches und Gäste"];

test("Jedes Feld beim Bearbeiten steht danach auf der Personenseite und wieder im Formular", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("./#/person/p_andreas/bearbeiten");
  // Doppelklicks zählen einmal, daher nach jedem Knopf auf sein Ergebnis warten.
  const druecke = async (name: string | RegExp) => {
    const felder = page.locator("form fieldset, form input");
    const vorher = await felder.count();
    await page.getByRole("button", { name, exact: typeof name === "string" }).first().click();
    await expect.poll(() => felder.count()).toBeGreaterThan(vorher);
    await page.waitForTimeout(450);
  };
  const eingegeben: { abschnitt: string; feld: string; wert: string }[] = [];
  for (const abschnitt of ABSCHNITTE) {
    await oeffneAbschnitt(page, abschnitt);
    const bereich = page.getByRole("region", { name: abschnitt, exact: true });
    if (abschnitt === "Name") await druecke("Namensänderung hinzufügen");
    if (abschnitt === "Kirchenbuch") await druecke("Link hinzufügen");
    if (abschnitt === "Leben") {
      for (const art of ["Tod", "Taufe", "Begräbnis"]) await druecke(art);
      await druecke("Wohnort");
      for (const art of ["firmung", "sonstiges"]) {
        await druecke("Weiteres Ereignis");
        // Die Neue ist die einzige mit dem Fokus.
        await page.locator("select:focus").selectOption(art);
      }
      const mehr = bereich.getByRole("button", { name: /^Mehr Angaben/ });
      while (await mehr.count()) await druecke(/^Mehr Angaben/);
    }
    for (const feld of await bereich.locator("input:not([type=checkbox]):not([type=radio]), textarea").all()) {
      const name = await feld.evaluate((e) => `${e.closest("fieldset")?.querySelector("legend")?.textContent ?? ""} ${(e as HTMLInputElement).labels?.[0]?.textContent ?? ""}`.trim());
      const nr = eingegeben.length + 10;
      const art = await feld.getAttribute("type");
      const wert = art === "time" ? `13:${nr}` : art === "url" ? `https://example.org/buch-${nr}` : /Datum$/.test(name) ? `19${nr}` : /Beruf (von|bis)$/.test(name) ? `18${nr}` : `Probe${nr}wert`;
      await feld.fill(wert);
      eingegeben.push({ abschnitt, feld: name, wert });
    }
  }
  expect(eingegeben.length).toBeGreaterThan(40);
  await page.getByRole("button", { name: "Speichern und schließen" }).click();

  const karte = page.getByRole("article");
  await expect(karte.getByRole("heading", { level: 1 })).toContainText("Probe");
  const inhalt = await karte.innerHTML();
  expect(eingegeben.filter((e) => !inhalt.includes(e.wert))).toEqual([]);

  await page.goto("./#/person/p_andreas/bearbeiten");
  for (const abschnitt of ABSCHNITTE) {
    await oeffneAbschnitt(page, abschnitt);
    const werte = await page.getByRole("region", { name: abschnitt, exact: true }).locator("input, textarea").evaluateAll((felder) => felder.map((f) => (f as HTMLInputElement).value));
    expect(eingegeben.filter((e) => e.abschnitt === abschnitt && !werte.includes(e.wert))).toEqual([]);
  }
});

test("Kreuz und Esc fragen nach, sobald in einem Fenster etwas eingegeben ist", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  const fenster = page.getByRole("dialog");
  await page.getByRole("button", { name: /^(Partner\/in|Weiterer Partner)$/ }).click();
  // Leer geht es ohne Frage zu.
  await page.keyboard.press("Escape");
  await expect(fenster).toHaveCount(0);

  await page.getByRole("button", { name: /^(Partner\/in|Weiterer Partner)$/ }).click();
  await fenster.getByLabel("Vorname").fill("Probe");
  await page.keyboard.press("Escape");
  await expect(verwerfen(page)).toBeVisible();
  await pruefeLesbarkeit(page);
  await verwerfen(page).getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(fenster.getByLabel("Vorname")).toHaveValue("Probe");
  await fenster.getByRole("button", { name: "Schließen" }).click();
  await verwerfen(page).getByRole("button", { name: "Verwerfen" }).click();
  await expect(fenster).toHaveCount(0);

  // Auch was nicht getippt ist, sondern angeklickt.
  await page.goto("./#/person/p_maria");
  await page.getByRole("button", { name: /^Kinder ordnen/ }).first().click();
  await fenster.getByRole("button", { name: /nach unten$/ }).first().click();
  await page.keyboard.press("Escape");
  await verwerfen(page).getByRole("button", { name: "Verwerfen" }).click();
  await expect(fenster).toHaveCount(0);
});

test("Orte: Eine versetzte Nadel geht beim Verlassen nicht wortlos verloren", async ({ page }) => {
  await page.goto("./#/orte");
  await page.getByRole("main").locator("a[href*='/orte/']").first().click();
  await expect(page.getByRole("heading", { level: 1, name: /^Wo liegt/ })).toBeVisible();
  await page.locator(".leaflet-container").click({ position: { x: 60, y: 60 } });
  await expect(page.getByRole("button", { name: "Hier liegt der Ort" })).toBeEnabled();
  await page.goBack();
  await verwerfen(page).getByRole("button", { name: "Weiter bearbeiten" }).click();
  await page.getByRole("button", { name: "Hier liegt der Ort" }).click();
  await expect(verwerfen(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Orte zuordnen" })).toBeVisible();
});

test("Aus der Rückfrage heraus hinzufügen; fehlt etwas, bleibt das Fenster offen", async ({ page }) => {
  await page.goto("./#/person/p_andreas");
  const fenster = page.getByRole("dialog");
  const auf = page.getByRole("button", { name: /^(Partner\/in|Weiterer Partner)$/ });
  await auf.click();
  await expect(fenster.getByRole("button", { name: "Abbrechen" })).toBeVisible();
  await fenster.getByLabel("Geburtsdatum").fill("1970");
  await page.keyboard.press("Escape");
  await verwerfen(page).getByRole("button", { name: "Hinzufügen" }).click();
  // Es fehlt der Name: Das Fenster bleibt offen und sagt es.
  await expect(fenster.getByRole("alert")).toContainText("Vornamen oder Nachnamen");
  await expect(verwerfen(page)).toHaveCount(0);
  await fenster.getByLabel("Vorname").fill("Vera");
  await page.keyboard.press("Escape");
  await pruefeLesbarkeit(page);
  await verwerfen(page).getByRole("button", { name: "Hinzufügen" }).click();
  await expect(fenster).toHaveCount(0);
  await expect(page.getByRole("article").getByRole("link", { name: /^Vera/ }).first()).toBeVisible();
});

test("Orte: Eine versetzte Nadel lässt sich aus der Rückfrage heraus speichern", async ({ page, isMobile }) => {
  await page.goto("./#/orte");
  await page.getByRole("main").locator("a[href*='/orte/']").first().click();
  await page.locator(".leaflet-container").click({ position: { x: 60, y: 60 } });
  await expect(page.getByRole("button", { name: "Hier liegt der Ort" })).toBeEnabled();
  await page.goBack();
  await verwerfen(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Orte zuordnen" })).toBeVisible();
  if (!isMobile) await expect(page.getByText(/zugeordnet$/).filter({ visible: true }).first()).toBeVisible();
});

test("Kind mit nur einem Elternteil: beim anderen wählen, samt Frage nach der Hochzeit", async ({ page }) => {
  const fenster = page.getByRole("dialog");
  await page.goto("./#/person/p_peter");
  await page.getByRole("button", { name: "Kind", exact: true }).click();
  await fenster.getByLabel("Vorname").fill("Kim");
  await fenster.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(fenster).toHaveCount(0);

  await page.goto("./#/person/p_brigitte");
  await page.getByRole("button", { name: "Kind", exact: true }).click();
  await fenster.getByRole("button", { name: "Schon eingetragene Person wählen" }).click();
  await fenster.getByRole("combobox").fill("Kim");
  await page.getByRole("option", { name: /^Kim/ }).first().click();
  await expect(fenster).toContainText("Eingetragen ist schon Peter Muster. Brigitte Modell kommt als zweiter Elternteil dazu.");
  await pruefeLesbarkeit(page);
  await fenster.getByLabel("Ja", { exact: true }).check();
  await fenster.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(fenster).toHaveCount(0);
  const karte = page.getByRole("article");
  await expect(karte.getByRole("link", { name: /^Kim/ }).first()).toBeVisible();
  await expect(karte.getByRole("link", { name: /^Peter Muster/ }).first()).toBeVisible();
});
