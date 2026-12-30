import { expect, test, type Page } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const kopf = (page: Page, name: string) => page.locator("form").getByRole("heading", { level: 2, name, exact: true });
const rueckfrage = (page: Page) => page.getByRole("alertdialog", { name: "Änderungen speichern?" });

test("von der Lebensgeschichte direkt ins Eingabefeld, vom Lebenslauf zum Abschnitt „Leben“", async ({ page }) => {
  await page.goto("./#/person/p_maria");
  await page.getByRole("link", { name: "Lebensgeschichte bearbeiten" }).click();
  const feld = page.getByRole("textbox", { name: "Lebensgeschichte" });
  await expect(feld).toBeFocused();
  await expect(kopf(page, "Lebensgeschichte")).toBeInViewport({ ratio: 1 });
  await page.keyboard.type(" Nachsatz.");
  await expect(feld).toHaveValue(/ Nachsatz\.$/);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByText(/ Nachsatz\.$/)).toBeVisible();

  await page.getByRole("link", { name: "Lebenslauf bearbeiten" }).click();
  await expect(kopf(page, "Leben")).toBeInViewport({ ratio: 1 });

  await page.goto("./#/person/p_andreas");
  await page.getByRole("link", { name: "Geschichte erzählen" }).click();
  await expect(feld).toBeFocused();
  await expect(feld).toBeInViewport();
});

test("beim Weggehen speichern, auch wenn vorher nur im Fenster gespeichert wurde", async ({ page }) => {
  await page.goto("./#/person/p_andreas/bearbeiten");
  await oeffneAbschnitt(page, "Leben");
  await page.getByRole("button", { name: "Weiteres Ereignis" }).click();
  // Leer ist die neue Zeile noch keine Änderung.
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("link", { name: "Bearbeiten", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await oeffneAbschnitt(page, "Leben");
  await page.getByRole("button", { name: "Wohnort", exact: true }).click();
  await page.getByRole("group", { name: "Wohnort" }).getByLabel("Ort", { exact: true }).fill("Probeort");
  await oeffneAbschnitt(page, "Familie");
  await page.locator("form").getByRole("link", { name: /Walter/ }).first().click();
  // Erst wenn die Rückfrage da ist, wartet die Prüfung auch ihr Einblenden ab.
  await expect(rueckfrage(page)).toBeVisible();
  await pruefeLesbarkeit(page);
  await rueckfrage(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Walter/ })).toBeVisible();
  await page.goto("./#/person/p_andreas");
  await expect(page.getByText("Probeort").first()).toBeVisible();

  // Fehlt noch etwas, bleibt man im Formular und sieht, was.
  await page.goto("./#/person/p_andreas/bearbeiten");
  await oeffneAbschnitt(page, "Name");
  await page.getByLabel("Vorname").fill("");
  await page.getByLabel("Nachname", { exact: true }).fill("");
  await oeffneAbschnitt(page, "Fotos");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  // „Speichern“ führte nur im Kreis; stattdessen gibt es den Ausweg.
  const ohneNamen = page.getByRole("alertdialog", { name: "Person ohne Namen" });
  await expect(ohneNamen.getByRole("button")).toHaveText(["Weiter bearbeiten", "Änderung verwerfen", "Person löschen"]);
  await pruefeLesbarkeit(page);
  await ohneNamen.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(ohneNamen).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: "Ohne Namen" })).toBeInViewport();
  await expect(page.getByLabel("Vorname")).toBeFocused();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Namen wiederherstellen" }).click();
  await expect(page.getByLabel("Vorname")).toHaveValue("Andreas");
  await expect(page.getByRole("alert").filter({ hasText: "Ohne Namen" })).toHaveCount(0);

  await page.getByLabel("Vorname").fill("");
  await page.getByLabel("Nachname", { exact: true }).fill("");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await ohneNamen.getByRole("button", { name: "Person löschen" }).click();
  await page.getByRole("alertdialog", { name: /löschen\?$/ }).getByRole("button", { name: "Abbrechen" }).click();
  // Beim Ausblenden heißt der Knopf der Rückfrage genauso.
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await ohneNamen.getByRole("button", { name: "Änderung verwerfen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Andreas/ })).toBeVisible();
});

test("Kind unter „Familie“ hinzugefügt: Danach fragt niemand nach dem Speichern", async ({ page }) => {
  await page.goto("./#/person/p_walter/bearbeiten?abschnitt=familie");
  await page.locator("form").getByRole("button", { name: /^Kind hinzufügen für/ }).first().click();
  const fenster = page.getByRole("dialog");
  await expect(fenster.getByLabel("Vorname")).toBeFocused();
  await fenster.getByLabel("Vorname").fill("Probe");
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(fenster).toBeHidden();
  await page.locator("form").getByRole("link", { name: /Andreas/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /Andreas/ })).toBeVisible();
  await expect(rueckfrage(page)).toHaveCount(0);
});

test("ein Doppelklick zählt einmal, außer beim Blättern", async ({ page, isMobile }) => {
  test.skip(isMobile, "Doppelklicks gibt es nur mit der Maus.");
  await page.goto("./#/");
  await page.getByRole("link", { name: "Alle Personen" }).first().click();
  await page.getByRole("main").getByRole("link", { name: /Andreas/ }).first().click();
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).dblclick();

  await oeffneAbschnitt(page, "Leben");
  const zeilen = await page.locator("form fieldset").count();
  await page.getByRole("button", { name: "Weiteres Ereignis" }).dblclick();
  await expect(page.locator("form fieldset")).toHaveCount(zeilen + 1);

  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await page.getByLabel("Beruf", { exact: true }).fill("Tischler");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page).toHaveURL(/#\/person\/p_andreas$/);
  await page.getByRole("button", { name: "Zurück zu „Alle Personen“" }).dblclick();
  await expect(page).toHaveURL(/#\/personen$/);

  // Aufgeklapptes geht nicht gleich wieder zu.
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Selten gebraucht" }).dblclick();
  await expect(page.getByRole("button", { name: "Selten gebraucht" })).toHaveAttribute("aria-expanded", "true");

  await page.goto("./#/geburtstage");
  const kalender = page.getByRole("heading", { level: 2 }).first();
  await page.getByRole("button", { name: "Nächster Monat" }).click();
  const nachEinem = await kalender.textContent();
  await page.getByRole("button", { name: "Voriger Monat" }).click();
  await page.getByRole("button", { name: "Nächster Monat" }).dblclick();
  await expect(kalender).not.toHaveText(nachEinem!);
});

test("die Liste zeigt, was eingetragen ist; Ereignisse kommen mit einem Knopf dazu und bleiben beim Wechseln stehen", async ({ page }) => {
  await page.goto("./#/person/p_andreas/bearbeiten");
  const liste = page.getByRole("navigation", { name: "Abschnitte" });
  await expect(liste.getByRole("button", { name: "Leben", exact: true })).toHaveAccessibleDescription("Geburt");
  await expect(liste.getByRole("button", { name: "Familie", exact: true })).toHaveAccessibleDescription(/2 Eltern/);
  await expect(liste.getByRole("button", { name: "Kirchenbuch", exact: true })).toHaveAccessibleDescription("Noch leer");
  await pruefeLesbarkeit(page);
  await oeffneAbschnitt(page, "Leben");
  await expect(page.getByRole("group", { name: "Tod", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Taufe", exact: true }).click();
  const taufe = page.getByRole("group", { name: "Taufe" });
  await expect(taufe.getByLabel("Datum")).toBeFocused();
  await expect(page.getByRole("button", { name: "Taufe", exact: true })).toHaveCount(0);
  await page.keyboard.type("1962");
  await pruefeLesbarkeit(page);
  await oeffneAbschnitt(page, "Fotos");
  await expect(page.getByText("Wird sofort gespeichert")).toBeVisible();
  await oeffneAbschnitt(page, "Leben");
  await expect(taufe.getByLabel("Datum")).toHaveValue("1962");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Andreas/ })).toBeVisible();
  await expect(page.getByText("Taufe", { exact: true })).toBeVisible();
});

test("mit „Weiter“ durch alle Abschnitte: jeder Schritt speichert, Rückgängig kommt auch im Formular an", async ({ page }) => {
  await page.goto("./#/person/p_andreas/bearbeiten?abschnitt=name");
  const weiter = page.getByRole("button", { name: /^(Speichern und weiter|Weiter: .*)$/ });
  await page.getByLabel("Rufname").fill("Anderl");
  await page.getByRole("button", { name: /^(Namensänderung hinzufügen|Weitere Namensänderung)$/ }).click();
  await page.getByLabel("Datum", { exact: true }).fill("1990");
  // Fehlt etwas, geht es nicht weiter, und man sieht, was.
  await weiter.click();
  await expect(page.getByRole("alert").filter({ hasText: "neuen Namen" })).toBeInViewport();
  await page.getByLabel("Neuer Nachname").fill("Probename");
  await pruefeLesbarkeit(page);
  await weiter.click();
  await expect(kopf(page, "Leben")).toBeFocused();
  await expect(kopf(page, "Leben")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true })).toBeVisible();
  // Gespeichert ist gespeichert: Weggehen fragt nicht mehr, und der neue Name steht nur einmal da.
  await oeffneAbschnitt(page, "Name");
  await expect(page.getByLabel("Neuer Nachname")).toHaveCount(1);
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByLabel("Neuer Nachname")).toHaveCount(0);
  await expect(page.getByLabel("Rufname")).toHaveValue("");
  await page.getByLabel("Rufname").fill("Anderl");
  for (const name of ["Leben", "Familie", "Beruf, Hobby, Religion", "Fotos", "Lebensgeschichte", "Kirchenbuch", "Vertrauliches und Gäste"]) {
    await weiter.click();
    await expect(kopf(page, name)).toBeInViewport({ ratio: 1 });
    // Was dort schon sofort gespeichert ist, braucht kein „Speichern“ und kein „Abbrechen“.
    const sofort = ["Familie", "Fotos"].includes(name);
    await expect(page.getByRole("button", { name: sofort ? "Fertig" : "Speichern und schließen", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Abbrechen" })).toHaveCount(sofort ? 0 : 1);
  }
  await expect(weiter).toHaveCount(0);
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page).toHaveURL(/#\/person\/p_andreas$/);
  await expect(page.getByText(/Anderl/).first()).toBeVisible();
});

test("Familie: fehlendes „Vater oder Mutter“ beheben, Geschwister dazu und ordnen", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_friedrich/bearbeiten?abschnitt=name");
  await page.getByText("Keine Angabe", { exact: true }).click();
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await page.goto("./#/person/p_peter/bearbeiten?abschnitt=familie");
  const teil = page.getByRole("region", { name: "Familie", exact: true });
  await expect(teil.getByRole("link", { name: /Friedrich.*Elternteil/ })).toBeVisible();
  await pruefeLesbarkeit(page);
  const knopf = teil.getByRole("group", { name: /Vater oder Mutter\?$/ }).getByRole("button", { name: /^Vater: / });
  if (!isMobile) expect(await knopf.evaluate((k) => getComputedStyle(k).cursor)).toBe("pointer");
  await knopf.click();
  await expect(teil.getByRole("link", { name: /Friedrich.*Vater/ })).toBeVisible();
  await expect(teil.getByRole("group", { name: /Vater oder Mutter\?$/ })).toHaveCount(0);

  await teil.getByRole("button", { name: "Geschwister", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Geschwister hinzufügen" });
  await expect(dialog.getByText(/^Für .*Peter/)).toBeVisible();
  await expect(dialog.getByLabel("Nachname")).toHaveValue("Muster");
  await dialog.getByLabel("Vorname").fill("Quirin");
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  const links = teil.getByRole("link", { name: /Quirin/ });
  await expect(links).toBeVisible();
  await teil.getByRole("button", { name: /^Geschwister ordnen: / }).click();
  const ordnen = page.getByRole("dialog");
  await expect(ordnen.getByRole("button", { name: /lösen/ })).toHaveCount(0);
  await ordnen.getByRole("button", { name: /^Quirin.* nach oben/ }).click();
  await pruefeLesbarkeit(page);
  await ordnen.getByRole("button", { name: "Speichern" }).click();
  await expect(ordnen).toHaveCount(0);
});

test("Personenseite: „Bearbeiten“ geht beim Rollen mit und steht bei jedem Kasten", async ({ page }) => {
  await page.goto("./#/person/p_maria");
  const leiste = page.getByRole("link", { name: /^Bearbeiten: Maria/ });
  await expect(page.getByRole("link", { name: "Bearbeiten", exact: true })).toBeInViewport();
  await expect(leiste).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(leiste).toBeInViewport({ ratio: 1 });
  await pruefeLesbarkeit(page);
  await leiste.click();
  await expect(page).toHaveURL(/#\/person\/p_maria\/bearbeiten/);
  for (const [name, abschnitt] of [["Familie bearbeiten", "Familie"], ["Beruf, Hobby, Religion bearbeiten", "Beruf, Hobby, Religion"]] as const) {
    await page.goto("./#/person/p_maria");
    await page.getByRole("link", { name, exact: true }).click();
    await expect(kopf(page, abschnitt)).toBeInViewport({ ratio: 1 });
  }
});

test("Lebensweg: Ein langer Partnername überdeckt das Hochzeitsdatum nicht", async ({ page }) => {
  await page.goto("./#/person/p_friedrich/bearbeiten?abschnitt=name");
  await page.getByLabel("Nachname", { exact: true }).fill("Mustermann-Beispielhuber von Probendorf am Musterberg");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await page.goto("./#/person/p_gertrude");
  const station = page.getByRole("list", { name: "Lebensweg" }).getByRole("listitem").filter({ hasText: "Beispielhuber" });
  const name = station.getByRole("link");
  const darunter = station.locator("p").last();
  await expect(name).toBeVisible();
  const lage = await name.evaluate((n) => ({ unten: Math.max(...[...n.getClientRects()].map((r) => r.bottom)) - parseFloat(getComputedStyle(n).paddingBottom), hoehe: n.getBoundingClientRect().height }));
  expect(lage.hoehe).toBeGreaterThan(55);
  expect((await darunter.boundingBox())!.y).toBeGreaterThanOrEqual(lage.unten - 1);
});
