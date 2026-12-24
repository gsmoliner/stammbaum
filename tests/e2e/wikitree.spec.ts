import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const wiki = (id: number, mehr: object) => ({
  id, seite: `Muster-${id}`, vorname: "Johann", nachname: "Muster", spaeter: "Muster", geschlecht: "m", geburt: "", tod: "", geburtsort: "", sterbeort: "", ...mehr,
});
const kopf = { "X-WikiTree": "1" };

test("WikiTree: suchen, vergleichen, ablehnen, Link merken, Verwandte selbst eintragen", async ({ page }) => {
  const fragen: unknown[] = [];
  let status = 200;
  await page.route("**/api/wikitree/suche", (r) => {
    fragen.push(r.request().postDataJSON());
    const { vorname, nachname, geburt, tod } = r.request().postDataJSON() as { vorname: string; nachname: string; geburt?: number; tod?: number };
    const wer = { vorname, nachname, spaeter: nachname, geschlecht: "u", geburt: geburt ? `${geburt}-00-00` : "", tod: tod ? `${tod}-00-00` : "", geburtsort: "Musterdorf, Austria" };
    return r.fulfill({ status, headers: kopf, json: { treffer: [wiki(1, wer), wiki(2, wer), wiki(3, { ...wer, geburtsort: "" }), wiki(4, { ...wer, vorname: "Xaver" })] } });
  });
  await page.route("**/api/wikitree/verwandte", (r) =>
    r.fulfill({
      headers: kopf,
      json: {
        eltern: [wiki(11, { vorname: "Kaspar", geburt: "1790-00-00", geburtsort: "Beispielbach" }), wiki(12, { vorname: "Ursula", nachname: "Probst", geschlecht: "w", geburt: "1793-06-04" })],
        geschwister: [wiki(13, { vorname: "Lorenz", geburt: "1815-00-00" })],
        partner: [], kinder: [],
      },
    }),
  );
  await page.goto("./#/person/p_johann");
  await page.getByRole("link", { name: "Bei WikiTree suchen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bei WikiTree suchen" })).toBeVisible();
  await expect(page.getByLabel("Vorname")).toHaveValue("Johann");
  await expect(page.getByLabel("Nachname")).toHaveValue("Muster");
  // Vor dem Knopfdruck geht nichts hinaus.
  expect(fragen).toEqual([]);

  status = 502;
  await page.getByRole("button", { name: "Jetzt suchen" }).click();
  await expect(page.getByRole("alert")).toHaveText(/gerade nicht erreichbar/);
  status = 200;
  await page.getByRole("button", { name: "Jetzt suchen" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 Personen könnten passen." })).toBeVisible();
  expect(Object.keys(fragen[1] as object).sort()).toEqual(["geburt", "nachname", "spielraum", "vorname"]);
  await pruefeLesbarkeit(page);

  await page.getByRole("button", { name: "2 weitere Ergebnisse zeigen" }).click();
  await expect(page.getByRole("heading", { name: "Xaver Muster" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Noch einmal suchen" }).click();
  await expect(page.getByRole("heading", { name: "Xaver Muster" })).toBeHidden();

  await page.getByRole("button", { name: "Passt nicht" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "1 Person könnte passen." })).toContainText("1 hast du schon abgelehnt.");
  await page.getByRole("button", { name: "Verwandte zeigen" }).click();
  await expect(page.getByText("Lorenz Muster")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ursula Probst bei WikiTree ansehen, neues Fenster" })).toHaveAttribute("href", "https://www.wikitree.com/wiki/Muster-12");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Kaspar Muster selbst eintragen" }).click();
  const dialog = page.getByRole("dialog", { name: "Vater hinzufügen" });
  await expect(dialog.getByLabel("Vorname")).toHaveValue("");
  await dialog.getByLabel("Vorname").fill("Kaspar");
  await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(page.getByText("Steht wohl schon im Stammbaum: Kaspar Muster")).toBeVisible();

  await page.getByRole("button", { name: "Passt, Link merken" }).click();
  await expect(page.getByText("Link gemerkt", { exact: true })).toBeVisible();
  await page.goto("./#/person/p_johann");
  await expect(page.getByRole("region", { name: "Vertraulich" })).toContainText("WikiTree, noch zu prüfen: https://www.wikitree.com/wiki/Muster-2");
});

test("WikiTree: nicht bei Lebenden, und eine klare Meldung ohne Umweg", async ({ page }) => {
  await page.goto("./#/person/p_peter");
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bei WikiTree suchen" })).toBeHidden();
  await page.goto("./#/wikitree/p_peter");
  await expect(page).toHaveURL(/#\/person\/p_peter$/);
  await page.goto("./#/wikitree/p_johann");
  await page.getByRole("button", { name: "Jetzt suchen" }).click();
  await expect(page.getByRole("alert")).toHaveText(/nur unter alois-ahnenbuch\.pages\.dev/);
});

test("WikiTree: mit eigenen Angaben suchen, ohne Person", async ({ page }) => {
  const fragen: unknown[] = [];
  await page.route("**/api/wikitree/suche", (r) => {
    fragen.push(r.request().postDataJSON());
    return r.fulfill({ headers: kopf, json: { treffer: [wiki(1, { vorname: "Anna", geschlecht: "w", spaeter: "Beispiel", geburt: "1822-00-00", geburtsort: "Musterdorf" }), wiki(2, {})] } });
  });
  await page.route("**/api/wikitree/verwandte", (r) => r.fulfill({ headers: kopf, json: { eltern: [wiki(11, { vorname: "Kaspar" })], geschwister: [], partner: [], kinder: [] } }));
  await page.goto("./#/mehr");
  await page.getByRole("link", { name: "WikiTree-Suche" }).filter({ visible: true }).first().click();
  await expect(page.getByText(/Bitte nicht nach Lebenden suchen/)).toBeVisible();
  await page.getByRole("button", { name: "Jetzt suchen" }).click();
  await expect(page.getByRole("alert")).toHaveText(/zumindest einen Vornamen oder Nachnamen/);
  expect(fragen).toEqual([]);
  await page.getByLabel("Nachname").fill("Muster");
  await page.getByLabel("Geburtsort").fill("Musterdorf");
  await page.getByLabel("Geburtsort").press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "2 gefunden." })).toBeVisible();
  expect(fragen).toEqual([{ vorname: "", nachname: "Muster", ort: "Musterdorf", spielraum: 5 }]);
  await expect(page.getByText("später Beispiel")).toBeVisible();
  await page.getByRole("button", { name: "Verwandte zeigen" }).first().click();
  await expect(page.getByText("Kaspar Muster")).toBeVisible();
  await expect(page.getByRole("button", { name: /Link merken|Passt nicht|selbst eintragen/ })).toHaveCount(0);
  await pruefeLesbarkeit(page);
});
