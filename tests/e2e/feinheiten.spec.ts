import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Verbindung lösen abbrechen: Das Lösen wird nicht als Hauptknopf angeboten", async ({ page }) => {
  await page.goto("./#/person/p_friedrich/bearbeiten?abschnitt=familie");
  await page.getByRole("button", { name: /^Falsch zugeordnet\? / }).last().click();
  const fenster = page.getByRole("dialog");
  await fenster.getByRole("button", { name: /^Verknüpfung mit/ }).last().click();
  await page.getByRole("button", { name: "Steht irrtümlich hier" }).click();
  await fenster.getByRole("button", { name: "Abbrechen" }).click();
  const frage = page.getByRole("alertdialog", { name: "Eingaben verwerfen?" });
  await expect(frage.getByRole("button")).toHaveText(["Weiter bearbeiten", "Verwerfen"]);
  await frage.getByRole("button", { name: "Verwerfen" }).click();
  await expect(fenster).toBeHidden();
});

test("Kalender: andere Person aus dem Menü heraus wählen, danach geht es dort weiter", async ({ page }) => {
  await page.goto("./#/geburtstage");
  await page.getByRole("button", { name: "Wer kommt hinein" }).click();
  await pruefeLesbarkeit(page);
  const andere = page.getByRole("button", { name: "Andere Person" });
  const fenster = page.getByRole("dialog", { name: "Person wählen" });
  await andere.click();
  await expect(fenster).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fenster).toBeHidden();
  await expect(andere).toBeFocused();
  await andere.click();
  await expect(fenster).toBeVisible();
  // Das Fenster hört erst einen Augenblick nach dem Erscheinen auf Klicks daneben, damit es der öffnende Klick nicht gleich schließt.
  await page.evaluate(() => new Promise((weiter) => setTimeout(weiter, 100)));
  await page.mouse.click(3, 3);
  await expect(fenster).toBeHidden();
  await andere.click();
  await page.keyboard.type("Maria Muster");
  await fenster.getByRole("option").first().click();
  await expect(fenster).toBeHidden();
  await expect(page.getByText("Nahe Verwandtschaft von Maria Muster")).toBeVisible();
  await expect(andere).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(andere).toBeHidden();
  await page.getByRole("button", { name: "Exportieren und drucken" }).click();
  await expect(page.getByRole("button", { name: "Zum Kalender" })).toBeVisible();
});

test("Schalter lassen sich auch knapp daneben treffen", async ({ page }) => {
  await page.goto("./#/geburtstage");
  await page.getByRole("button", { name: "Wer kommt hinein" }).click();
  const schalter = page.getByRole("switch", { name: "Auch Todestage" });
  const { x, y, width, height } = (await schalter.boundingBox())!;
  const an = await schalter.isChecked();
  await page.mouse.click(x + width / 2, y + height + 7);
  await expect(schalter).toBeChecked({ checked: !an });
});

test("Partner hinzufügen: Das Datum der Hochzeit bleibt nicht für eine andere Person stehen", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  const fenster = page.getByRole("dialog");
  await fenster.getByRole("button", { name: "Schon eingetragene Person wählen" }).click();
  const waehle = async () => {
    await fenster.getByRole("combobox").fill("Peter");
    await fenster.getByRole("option", { name: /Peter/ }).first().click();
    await fenster.getByText("Ja", { exact: true }).click();
  };
  await waehle();
  await fenster.getByLabel("Datum der Hochzeit").fill("4.5.1990");
  await fenster.getByRole("button", { name: "Andere Person wählen" }).click();
  await waehle();
  await expect(fenster.getByLabel("Datum der Hochzeit")).toHaveValue("");
});

test("Hinzufügen: Tippfehler im Datum und wer schon im Stammbaum steht", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  const fenster = page.getByRole("dialog");
  const geburt = fenster.getByLabel("Geburtsdatum");
  await geburt.fill("31.2.1950");
  await expect(fenster.getByText("Den 31. Februar 1950 gibt es nicht.")).toBeVisible();
  await geburt.fill("4,5,1960");
  await fenster.getByRole("button", { name: "Ja, 4.5.1960" }).click();
  await expect(geburt).toHaveValue("4.5.1960");
  await expect(fenster.getByText("Verstanden als 4. Mai 1960")).toBeVisible();
  const da = fenster.getByRole("region", { name: "Schon im Stammbaum?" });
  await fenster.getByLabel("Vorname").fill("Peter");
  await expect(da).toBeHidden();
  await fenster.getByLabel("Nachname").fill("Muster");
  await expect(da.getByText("Peter Muster")).toBeVisible();
  await pruefeLesbarkeit(page);
  await fenster.getByLabel("Nachname").fill("Neumann");
  await expect(da).toBeHidden();
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByRole("main").getByText("Peter Neumann").first()).toBeVisible();
});

test("Hinzufügen: Bei Vater und Mutter steht das Geschlecht fest", async ({ page }) => {
  await page.goto("./#/person/p_theresia");
  await page.getByRole("button", { name: "Vater", exact: true }).click();
  const fenster = page.getByRole("dialog");
  await expect(fenster.getByLabel("Geburtsdatum")).toBeVisible();
  await expect(fenster.getByRole("group", { name: "Geschlecht" })).toHaveCount(0);
  await pruefeLesbarkeit(page);
});

test("Bearbeiten: Ungespeichertes ist markiert, Taufe lässt sich entfernen", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_maria/bearbeiten?abschnitt=leben");
  await page.getByRole("button", { name: "Taufe entfernen" }).click();
  await expect(page.getByRole("button", { name: "Taufe", exact: true })).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Alle Abschnitte" }).click();
  const liste = page.getByRole("navigation", { name: "Abschnitte" });
  await expect(liste.getByRole("button", { name: "Leben" }).getByText("Noch nicht gespeichert")).toBeVisible();
  await expect(liste.getByText("Noch nicht gespeichert")).toHaveCount(1);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Maria/ })).toBeVisible();
  await expect(page.getByRole("main").getByText("Taufe", { exact: true })).toHaveCount(0);
});

test("Karte der Orte: Ein Finger rollt am Handy die Seite, Gewähltes rückt ins Bild", async ({ page, isMobile }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" }));
  await page.goto("./#/karte");
  const karte = page.getByRole("region", { name: /^Karte; alle Orte/ });
  await expect(page.getByText("Mit zwei Fingern verschiebst")).toBeVisible({ visible: isMobile });
  expect(await karte.evaluate((e) => getComputedStyle(e).touchAction)).toBe(isMobile ? "pan-x pan-y" : "none");
  await page.getByRole("button", { name: /^Beispielbach/ }).first().click();
  await expect(page.getByRole("region", { name: "Beispielbach" }).getByRole("heading")).toBeInViewport();
  await pruefeLesbarkeit(page);
});

test("Weltgeschichte ist auch in dunklen Farben lesbar", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => (document.documentElement.dataset.farben = "dunkel"));
  await page.goto("./#/faecher/p_karl?art=leben");
  const marke = page.getByRole("button", { name: /^Zweiter Weltkrieg/ });
  await expect(marke).toBeVisible();
  const farbe = (wo: string) => marke.locator(wo).evaluate((e) => getComputedStyle(e).fill);
  expect([await farbe("rect"), await farbe("text")]).toEqual(["rgb(61, 46, 26)", "rgb(247, 220, 176)"]);
  await marke.click();
  await pruefeLesbarkeit(page);
});
