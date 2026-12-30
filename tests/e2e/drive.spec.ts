import { expect, test as basis, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

const test = basis.extend<{ google: FalschesGoogle }>({
  google: async ({ context }, nutze) => {
    const google = new FalschesGoogle();
    await google.richteEin(context);
    await nutze(google);
  },
});

const DATEI = "tests/fixtures/familie-muster.ged";
const titel = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const status = (page: Page, text: string | RegExp) => expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
/** Am PC steht der Text da, am Handy trägt ihn das Zeichen neben der Suche. */
const pruefeAmpel = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text }).or(page.getByRole("link", { name: new RegExp(`^${text}`) })).filter({ visible: true }).first()).toBeVisible();
const inDrive = (google: FalschesGoogle) => {
  const datei = google.finde("stammbaum.json")[0];
  return datei && (JSON.parse(datei.inhalt) as { meta: { titel: string }; personen: Record<string, { vorname: string }> });
};
const vornamen = (google: FalschesGoogle) => Object.values(inDrive(google)?.personen ?? {}).map((p) => p.vorname);

async function beginneMitMuster(page: Page, google: FalschesGoogle) {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await status(page, "Du bist als opa@example.org angemeldet");
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles(DATEI);
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
  await expect.poll(() => vornamen(google).length).toBe(31);
}

async function neuePerson(page: Page, vorname: string) {
  await page.goto("./#/");
  await page.getByRole("main").getByRole("button", { name: "Person hinzufügen" }).click();
  await page.getByRole("button", { name: "Ohne Verbindung hinzufügen" }).click();
  await page.getByLabel("Vorname").fill(vorname);
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(titel(page, vorname)).toBeVisible();
}

test("anmelden, einlesen, ändern: alles liegt in Drive samt erster Sicherung", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await neuePerson(page, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  expect(google.finde("Stammbaum")).toHaveLength(1);
  expect(google.finde("stammbaum.json")).toHaveLength(1);
  await expect.poll(() => google.finde(/^stammbaum-.*\.(json|ged)$/).length).toBe(2);
  await page.goto("./#/einstellungen");
  await status(page, "Verbunden mit opa@example.org");
  await expect(page.getByRole("button", { name: /^Sicherung vom .* wiederherstellen$/ })).toBeVisible();
  await pruefeLesbarkeit(page);
});

test("anmelden und leer beginnen: der geführte Anfang landet gleich in Drive", async ({ page, google }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await status(page, "Du bist als opa@example.org angemeldet");
  await page.getByRole("button", { name: "Leer beginnen" }).click();
  await expect(titel(page, "Hier beginnt dein Stammbaum")).toBeVisible();
  await page.getByLabel("Vorname").fill("Hanna");
  await page.getByLabel("Wie soll der Stammbaum heißen?").fill("Unser Stammbaum");
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect.poll(() => vornamen(google)).toEqual(["Hanna"]);
  expect(inDrive(google)!.meta.titel).toBe("Unser Stammbaum");
  await page.goto("./#/");
  await expect(page.getByRole("region", { name: "Erste Schritte" })).toContainText("1 von 8 geschafft");
  await expect(page.getByRole("checkbox", { name: "In Google Drive sichern: erledigt" })).toBeChecked();
});

test("zweites Gerät lädt den Stand, Änderungen kommen beim ersten an", async ({ page, google, browser }) => {
  await beginneMitMuster(page, google);
  const zweites = await browser.newContext();
  await google.richteEin(zweites);
  const handy = await zweites.newPage();
  await handy.goto("http://localhost:4173/stammbaum/");
  await handy.getByRole("button", { name: "Mit Google anmelden" }).click();
  await status(handy, "31 Personen · 10 Familien");
  await neuePerson(handy, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  await page.reload();
  await status(page, "32 Personen · 10 Familien");
  await zweites.close();
});

test("abgelaufene Anmeldung: weiterarbeiten, dann wieder verbinden", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await pruefeAmpel(page, "In Google Drive gesichert");
  google.gueltig = false;
  await neuePerson(page, "Lena");
  await status(page, "Noch nicht in Google Drive");
  await status(page, "1 Änderung offen, bisher nur auf diesem Gerät.");
  await pruefeLesbarkeit(page);
  // Beim Schließen fragt der Browser nach, und nach dem Neuladen ist die Änderung noch da und noch offen.
  const frage = page.waitForEvent("dialog");
  const geladen = page.reload();
  expect((await frage).type()).toBe("beforeunload");
  await (await frage).accept();
  await geladen;
  await status(page, "1 Änderung offen, bisher nur auf diesem Gerät.");
  expect(vornamen(google)).not.toContain("Lena");
  await page.getByRole("button", { name: "Jetzt sichern" }).filter({ visible: true }).first().click();
  await expect.poll(() => vornamen(google)).toContain("Lena");
  await pruefeAmpel(page, "In Google Drive gesichert");
});

test("Ampel: abgelaufene Anmeldung ohne offene Änderungen ist gelb, nach dem Verbinden wieder grün", async ({ page, google, context }) => {
  await beginneMitMuster(page, google);
  await pruefeAmpel(page, "In Google Drive gesichert");
  const laufeAb = () =>
    page.evaluate(() => {
      sessionStorage.setItem("google-zugang", JSON.stringify({ ...(JSON.parse(sessionStorage.getItem("google-zugang")!) as object), bis: 0 }));
      localStorage.setItem("google-zugang", sessionStorage.getItem("google-zugang")!);
      window.dispatchEvent(new Event("focus"));
    });
  // Bei offener Seite und ebenso nach dem Neuladen.
  await laufeAb();
  await pruefeAmpel(page, "Alles gesichert");
  await page.reload();
  await pruefeAmpel(page, "Alles gesichert");
  await expect(page.getByText("In Google Drive gesichert")).toHaveCount(0);
  await page.goto("./#/mehr");
  await status(page, "Für neue Änderungen bitte wieder verbinden.");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Wieder verbinden" }).filter({ visible: true }).first().click();
  await pruefeAmpel(page, "In Google Drive gesichert");
  await context.setOffline(true);
  await pruefeAmpel(page, "Alles gesichert");
  await context.setOffline(false);
  await pruefeAmpel(page, "In Google Drive gesichert");
});

test("App schließen und neu öffnen: noch angemeldet, nach dem Trennen nicht mehr", async ({ page, google, context }) => {
  await beginneMitMuster(page, google);
  await pruefeAmpel(page, "In Google Drive gesichert");
  await page.close();
  const neu = await context.newPage();
  await neu.goto("./");
  await pruefeAmpel(neu, "In Google Drive gesichert");
  await neuePerson(neu, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  await neu.goto("./#/einstellungen");
  await neu.getByRole("button", { name: /trennen/i }).first().click();
  await expect.poll(() => neu.evaluate(() => localStorage.getItem("google-zugang") ?? sessionStorage.getItem("google-zugang"))).toBeNull();
});

test("ohne Internet bleibt alles erhalten und wird nachgereicht", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  google.netz = false;
  await neuePerson(page, "Lena");
  await status(page, "Noch nicht in Google Drive");
  google.netz = true;
  await page.getByRole("button", { name: "Jetzt sichern" }).filter({ visible: true }).first().click();
  await expect.poll(() => vornamen(google)).toContain("Lena");
});

test("zwei Geräte ändern zugleich: Verschiedenes kommt zusammen, bei Widerspruch wählt der Nutzer", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  type Fremd = { meta: { titel: string }; personen: Record<string, { vorname: string; beruf?: string }> };
  const dort = (wandle: (b: Fremd) => void) => {
    const datei = google.finde("stammbaum.json")[0]!;
    const fremd = JSON.parse(datei.inhalt) as Fremd;
    wandle(fremd);
    google.aendere(datei.id, JSON.stringify(fremd));
  };
  // Ohne Widerspruch fragt die App nicht.
  dort((b) => (b.meta.titel = "Von anderswo"));
  await neuePerson(page, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  expect(inDrive(google)?.meta.titel).toBe("Von anderswo");
  await pruefeAmpel(page, "In Google Drive gesichert");

  const beruf = async (text: string) => {
    await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
    await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
    await page.getByRole("textbox", { name: "Beruf", exact: true }).fill(text);
    await page.getByRole("button", { name: "Speichern und schließen" }).filter({ visible: true }).first().click();
    await expect(titel(page, "Lena")).toBeVisible();
  };
  const lena = (b: Fremd) => Object.values(b.personen).find((p) => p.vorname === "Lena")!;
  dort((b) => (lena(b).beruf = "Lehrerin"));
  await beruf("Köchin");
  const frage = page.getByRole("alertdialog", { name: "Was soll gelten?" });
  await expect(frage.getByRole("group", { name: "Lena · Beruf" })).toBeVisible();
  await expect(frage.getByText("Lehrerin")).toBeVisible();
  expect(lena(inDrive(google) as Fremd).beruf).toBe("Lehrerin");
  await pruefeLesbarkeit(page);
  await expect(frage.getByRole("button", { name: "Noch 1 offen" })).toBeDisabled();
  await frage.getByRole("radio", { name: /Von diesem Gerät/ }).check();
  await frage.getByRole("button", { name: "Übernehmen" }).click();
  await expect(frage).toBeHidden();
  await expect.poll(() => lena(inDrive(google) as Fremd).beruf).toBe("Köchin");
  await expect(page.getByText("Köchin").first()).toBeVisible();
});

test("Verbindung trennen und neu verbinden: beide Änderungen kommen zusammen", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await pruefeAmpel(page, "In Google Drive gesichert");
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Verbindung trennen" }).click();
  const datei = google.finde("stammbaum.json")[0]!;
  const fremd = JSON.parse(datei.inhalt) as { meta: { titel: string } };
  fremd.meta.titel = "Von anderswo";
  google.aendere(datei.id, JSON.stringify(fremd));
  await neuePerson(page, "Lena");
  await page.reload();
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Mit Google verbinden" }).filter({ visible: true }).first().click();
  await expect.poll(() => vornamen(google)).toContain("Lena");
  expect(inDrive(google)?.meta.titel).toBe("Von anderswo");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("zwei Fenster mit Google: beide Einträge kommen ohne Frage nach Drive", async ({ page, google, context }) => {
  await beginneMitMuster(page, google);
  await pruefeAmpel(page, "In Google Drive gesichert");
  const zweites = await context.newPage();
  await zweites.goto("./");
  await expect(titel(zweites, "Unser Ahnenbuch")).toBeVisible();
  await pruefeAmpel(zweites, "In Google Drive gesichert");
  await neuePerson(zweites, "Annabell");
  await expect.poll(() => vornamen(google)).toContain("Annabell");
  await neuePerson(page, "Bertram");
  await expect.poll(() => vornamen(google)).toContain("Bertram");
  // Und gleich danach, bevor das erste Fenster hochgeladen hat.
  await neuePerson(page, "Clarissa");
  await neuePerson(zweites, "Dorothee");
  await expect.poll(() => vornamen(google).filter((n) => ["Annabell", "Bertram", "Clarissa", "Dorothee"].includes(n)).sort(), { timeout: 15_000 }).toEqual(["Annabell", "Bertram", "Clarissa", "Dorothee"]);
  for (const fenster of [page, zweites]) {
    await expect(fenster.getByRole("alertdialog")).toHaveCount(0);
    await pruefeAmpel(fenster, "In Google Drive gesichert");
  }
  await zweites.reload();
  await zweites.goto("./#/personen");
  for (const name of [/Clarissa/, /Dorothee/]) await expect(zweites.getByRole("main").getByRole("link", { name }).first()).toBeVisible();
});

test("fremder Stammbaum schon in Drive: die nicht gewählte Fassung liegt danach bei den Sicherungen", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await pruefeAmpel(page, "In Google Drive gesichert");
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Verbindung trennen" }).click();
  // Das Trennen schreibt noch; erst danach löschen, sonst käme der gemeinsame Stand wieder.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<boolean>((ja) => {
            const anfrage = indexedDB.open("stammbaum");
            anfrage.onsuccess = () => {
              const lies = anfrage.result.transaction("stand").objectStore("stand").get("verbindung");
              lies.onsuccess = () => (anfrage.result.close(), ja(lies.result === undefined));
            };
          }),
      ),
    )
    .toBe(true);
  // Wie bei einem Gerät, das schon vor dieser Fassung der App getrennt wurde: Der gemeinsame Stand fehlt.
  await page.evaluate(
    () =>
      new Promise<void>((ja) => {
        const anfrage = indexedDB.open("stammbaum");
        anfrage.onsuccess = () => {
          const t = anfrage.result.transaction("stand", "readwrite");
          t.objectStore("stand").delete("basis");
          t.oncomplete = () => (anfrage.result.close(), ja());
        };
      }),
  );
  await neuePerson(page, "Lena");
  const datei = google.finde("stammbaum.json")[0]!;
  google.aendere(datei.id, datei.inhalt.replace(/"titel":"[^"]*"/, '"titel":"Von anderswo"'));
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: "Mit Google verbinden" }).filter({ visible: true }).first().click();
  const frage = page.getByRole("alertdialog", { name: "In Google Drive liegt eine andere Fassung" });
  await expect(frage).toBeVisible();
  await expect(frage.getByText("32 Personen")).toBeVisible();
  await expect(frage.getByText("31 Personen")).toBeVisible();
  await pruefeLesbarkeit(page);
  await frage.getByRole("button", { name: "Meine Fassung behalten" }).click();
  await expect(frage).toBeHidden();
  await expect.poll(() => vornamen(google)).toContain("Lena");
  expect(google.finde(/^stammbaum-.*-dort\.json$/)).toHaveLength(1);
  await page.reload();
  await status(page, "Nicht gewählte Fassung aus Google Drive");
});

test("ohne Internet öffnen, weiterarbeiten, von selbst nachreichen; wieder ausschaltbar", async ({ page, google, context }) => {
  await beginneMitMuster(page, google);
  await pruefeAmpel(page, "In Google Drive gesichert");
  await page.goto("./#/einstellungen");
  const schalter = page.getByRole("switch", { name: "Auf diesem Gerät ohne Internet öffnen" });
  await expect(schalter).not.toBeChecked();
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length))).toBe(0);
  await schalter.click();
  await status(page, "Bereit. Karte, große Dokumente");
  await pruefeLesbarkeit(page);
  // Die große Gesichtssuche kommt erst beim ersten Gebrauch dazu und bleibt dann.
  const gesichtssuche = () => page.evaluate(async () => {
    const adressen = (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((a) => a.url)))).flat();
    return adressen.filter((a) => /gesichtswerker|face/.test(a)).length;
  });
  expect(await gesichtssuche()).toBe(0);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const teil = await page.evaluate(async () => {
    const quelle = await (await fetch("sw.js")).text();
    const spaeter = JSON.parse(/SPAETER = (\[.*?\]);/.exec(quelle)![1]!) as string[];
    const weg = spaeter.find((d) => d.endsWith(".bin"))!;
    await (await fetch(weg)).arrayBuffer();
    return weg;
  });
  await expect.poll(gesichtssuche).toBe(1);

  google.netz = false;
  await context.setOffline(true);
  await page.goto("./#/");
  await page.reload();
  await status(page, "31 Personen · 10 Familien");
  expect(await page.evaluate(async (weg) => (await fetch(weg)).ok, teil)).toBe(true);
  await neuePerson(page, "Lena");
  await status(page, "1 Änderung noch nicht in Google Drive. Du bist ohne Internet");
  // Auch Ansichten, die hier noch nie offen waren.
  await page.goto("./#/faecher");
  await expect(titel(page, "Vorfahren von Lena")).toBeVisible();
  google.netz = true;
  await context.setOffline(false);
  await expect.poll(() => vornamen(google), { timeout: 10_000 }).toContain("Lena");
  await pruefeAmpel(page, "In Google Drive gesichert");

  await page.goto("./#/einstellungen");
  await expect(schalter).toBeChecked();
  await schalter.click();
  await expect(schalter).not.toBeChecked();
  expect(await page.evaluate(async () => [(await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length])).toEqual([0, 0]);
});

test("Alles herunterladen: eine Datei mit allem, Erinnerung nach 30 Tagen", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await page.evaluate(() => localStorage.setItem("geraetesicherung", JSON.stringify({ seit: "2026-01-01T00:00:00Z" })));
  await pruefeAmpel(page, "In Google Drive gesichert");
  await page.reload();
  await expect(page.getByText("Auf diesem Gerät gibt es noch keine Sicherung.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Zur Sicherung" }).click();
  await expect(page.getByRole("region", { name: "Sicherung auf diesem Gerät" })).toBeFocused();
  const laden = page.waitForEvent("download");
  await page.getByRole("button", { name: "Alles herunterladen" }).click();
  expect((await laden).suggestedFilename()).toMatch(/^stammbaum-sicherung-\d{4}-\d\d-\d\d\.zip$/);
  await status(page, "Die Datei liegt jetzt bei deinen Downloads.");
  await status(page, /^Zuletzt am /);
  await page.goto("./#/");
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
  await expect(page.getByRole("region", { name: "Erinnerung" })).toBeHidden();
});

test("Sicherung wiederherstellen, der jetzige Stand wird vorher gesichert", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await expect.poll(() => google.finde(/^stammbaum-.*\.json$/).length).toBe(1);
  await neuePerson(page, "Lena");
  await expect.poll(() => vornamen(google)).toContain("Lena");
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: /^Sicherung vom .* wiederherstellen$/ }).click();
  await page.getByRole("button", { name: "Wiederherstellen", exact: true }).click();
  await expect.poll(() => vornamen(google)).not.toContain("Lena");
  expect(google.finde(/^stammbaum-.*\.json$/).some((d) => d.inhalt.includes("Lena"))).toBe(true);
  await page.goto("./#/");
  await status(page, "31 Personen · 10 Familien");
});

test("gelöschte Datei: es entsteht kein zweiter Stammbaum", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  // Die Sicherung beginnt erst, wenn sich die App die Datei gemerkt hat. Ein Neuladen davor würde neu anlegen.
  await expect.poll(() => google.finde(/^stammbaum-.*\.(json|ged)$/).length).toBe(2);
  google.finde("stammbaum.json")[0]!.trashed = true;
  await page.reload();
  await status(page, "Der Stammbaum liegt nicht mehr in Google Drive.");
  expect(google.finde("stammbaum.json")).toHaveLength(0);
  await expect(titel(page, "Unser Ahnenbuch")).toBeVisible();
});

test("Vulgonamen: Umstellung meldet sich, sichert vorher, einzeln zurücknehmbar; Hof auswählen", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  // Wie bei „gelöschte Datei“: erst neu laden, wenn sich die App die Datei gemerkt hat.
  await expect.poll(() => google.finde(/^stammbaum-.*\.(json|ged)$/).length).toBe(2);
  const datei = google.finde("stammbaum.json")[0]!;
  const alt = JSON.parse(datei.inhalt) as { schemaVersion: number; personen: Record<string, { vorname: string; nachname: string }> };
  const hofbauern = Object.values(alt.personen).filter((p) => ["Friedrich", "Monika"].includes(p.vorname));
  expect(hofbauern).toHaveLength(2);
  for (const p of hofbauern) p.nachname += " vlg. Hofbauer";
  google.aendere(datei.id, JSON.stringify({ ...alt, schemaVersion: 7 }));
  await page.reload();
  const hinweis = page.getByRole("region", { name: "Neu: Vulgonamen" });
  await expect(hinweis).toContainText("Bei 2 Personen");
  await pruefeLesbarkeit(page);
  await hinweis.getByRole("link", { name: "Liste ansehen" }).click();
  await expect(titel(page, "Vulgonamen")).toBeVisible();
  await expect(page.getByText(/^Nachname: .* · Vulgoname: Hofbauer$/)).toHaveCount(2);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: /^Zurücknehmen bei Friedrich / }).click();
  await expect(page.getByText("Zurückgenommen, steht wieder im Nachnamen")).toBeVisible();
  // Die Fassung davor liegt unverändert in den Sicherungen, bevor die neue hochgeladen wird.
  await expect.poll(() => google.finde(/^stammbaum-vor-umstellung-/).length).toBe(1);
  expect(google.finde(/^stammbaum-vor-umstellung-/)[0]!.inhalt).toContain("vlg. Hofbauer");
  await page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true }).click();
  await expect(page.getByText(/^Nachname: .* · Vulgoname: Hofbauer$/)).toHaveCount(2);

  await page.getByRole("link", { name: /Monika .* vlg\. Hofbauer$/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Monika .* vlg\. Hofbauer/ })).toBeVisible();
  await page.getByRole("link", { name: "alle 2 Personen" }).click();
  await expect(titel(page, "Alle Personen")).toBeVisible();
  await expect(page.getByText("2 Personen", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Vulgoname (Hof)")).toHaveValue("Hofbauer");
  await pruefeLesbarkeit(page);
  await page.goto("./#/");
  await expect(hinweis).toHaveCount(0);
});

test("Hobby: kommt vom Beruf in ein eigenes Feld, meldet sich und lässt sich zurücknehmen", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await expect.poll(() => google.finde(/^stammbaum-.*\.(json|ged)$/).length).toBe(2);
  const datei = google.finde("stammbaum.json")[0]!;
  const alt = JSON.parse(datei.inhalt) as { personen: Record<string, { vorname: string; beruf?: string }> };
  const peter = Object.values(alt.personen).find((p) => p.vorname === "Peter")!;
  peter.beruf = "Tischler\nHobby - Drachenbau";
  google.aendere(datei.id, JSON.stringify({ ...alt, schemaVersion: 9 }));
  await page.reload();
  const hinweis = page.getByRole("region", { name: "Neu: Hobby" });
  await expect(hinweis).toContainText("Peter Muster");
  await pruefeLesbarkeit(page);
  await hinweis.getByRole("link", { name: "Peter Muster" }).click();
  const lebenslauf = page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Lebenslauf" }) }).last();
  await expect(lebenslauf.locator("dt", { hasText: "Hobby" }).locator("+ dd")).toHaveText("Drachenbau");
  await page.getByRole("main").getByRole("link", { name: "Bearbeiten", exact: true }).filter({ visible: true }).click();
  await oeffneAbschnitt(page, "Beruf, Hobby, Religion");
  await expect(page.getByLabel("Hobby", { exact: true })).toHaveValue("Drachenbau");
  await pruefeLesbarkeit(page);
  await page.goto("./#/");
  await hinweis.getByRole("button", { name: "Zurücknehmen" }).click();
  await expect(hinweis).toHaveCount(0);
  await expect.poll(() => google.finde("stammbaum.json")[0]!.inhalt).toContain("Hobby - Drachenbau");
});

test("Vulgoname beim Bearbeiten, mitgetipptes „vlg.“ zählt nicht", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.goto("./#/person/p_monika/bearbeiten?abschnitt=name");
  await page.getByLabel("Vulgoname (Hofname)").fill("vlg. Hofbauer");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Monika .* vlg\. Hofbauer$/ })).toBeVisible();
});

test("Verlauf: zurück zu einem früheren Stand, ältere Datei wird vorher aufgehoben", async ({ page, google }) => {
  await beginneMitMuster(page, google);
  await expect.poll(() => google.finde(/^stammbaum-.*\.json$/).length).toBe(1);
  // So liegt der Stammbaum aus einer früheren Fassung der App in Drive.
  const datei = google.finde("stammbaum.json")[0]!;
  google.aendere(datei.id, JSON.stringify({ ...(JSON.parse(datei.inhalt) as object), schemaVersion: 1, verlauf: [] }));
  await page.reload();
  await status(page, "31 Personen · 10 Familien");
  await neuePerson(page, "Lena");
  await neuePerson(page, "Berta");
  await expect.poll(() => vornamen(google)).toContain("Berta");
  const alte = google.finde(/^stammbaum-vor-umstellung-/);
  expect(alte).toHaveLength(1);
  expect((JSON.parse(alte[0]!.inhalt) as { schemaVersion: number }).schemaVersion).toBe(1);

  await page.goto("./#/einstellungen");
  await page.getByRole("link", { name: "Verlauf ansehen" }).click();
  await expect(titel(page, "Änderungsverlauf")).toBeVisible();
  await expect(page.getByText(/ Uhr · du$/)).toHaveCount(2);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: /^Zurück zu diesem Stand: nach „Lena hinzugefügt“/ }).click();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect.poll(() => vornamen(google)).not.toContain("Berta");
  expect(vornamen(google)).toContain("Lena");
  await page.getByRole("button", { name: /^Zurück zu diesem Stand: nach „Berta hinzugefügt“/ }).click();
  await page.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect.poll(() => vornamen(google)).toContain("Berta");
});

test("Einlesen, während die Anmeldung noch lädt: Der Stammbaum bleibt offen", async ({ page, context, google }) => {
  // Die Suche nach einem vorhandenen Stammbaum kommt erst zurück, wenn schon eingelesen ist.
  let antworte = () => {};
  const eingelesen = new Promise<void>((weiter) => (antworte = weiter));
  let gesucht = false;
  await context.route(/googleapis\.com\/drive\/v3\/files\?/, async (r) => {
    if (!gesucht) {
      gesucht = true;
      await eingelesen;
    }
    await r.fallback();
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await expect.poll(() => gesucht).toBe(true);
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(page.getByRole("navigation").first()).toBeVisible();
  antworte();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/einstellungen");
  await expect(page.getByRole("button", { name: "Aktualisieren" }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Willkommen" })).toHaveCount(0);
});
