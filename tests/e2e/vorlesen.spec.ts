import { expect, test, type Page } from "@playwright/test";
import { Briefkasten, CODE } from "./briefkasten";
import { FalschesGoogle } from "./google";
import { Lesedienst } from "./lesen";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

interface Gespeichert { personen: Record<string, { vorname: string; nachname: string; kirchenbuch?: { link: string }[]; ereignisse: { art: string; paten?: string }[] }> }

/** Ein Blatt mit etwas Schrift, damit das Verkleinern ein echtes Bild bekommt. */
const zeichne = async (page: Page) =>
  Buffer.from((await page.evaluate(() => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [1200, 500];
    const s = c.getContext("2d")!;
    s.fillStyle = "#efe4c8";
    s.fillRect(0, 0, 1200, 500);
    s.fillStyle = "#3a2a1a";
    s.font = "italic 44px serif";
    s.fillText("Johannes, ehel. Sohn des Lorenz Muster", 60, 160);
    s.fillText("Keuschler, und der Agnes geb. Vorlage", 60, 260);
    s.fillText("Pathin: Anna Entwurf, Bäuerin", 60, 380);
    return c.toDataURL("image/png");
  })).split(",")[1]!, "base64");

test("Handschrift entziffern lassen: Foto abgeben, Antwort bestätigen, fertig", async ({ page, context }) => {
  test.setTimeout(90_000);
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  const dienst = new Lesedienst(kasten.speicher);
  await google.richteEin(context);
  await kasten.richteEin(context);
  await dienst.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde(/^stammbaum-.*\.ged$/).length).toBe(1);
  const personen = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as Gespeichert).personen);

  await page.goto("./#/");
  await (await suchfeld(page)).fill("Johann Muster");
  await page.getByRole("option", { name: /Johann Muster/ }).first().click();
  await page.getByRole("link", { name: "Handschrift entziffern lassen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Handschrift entziffern lassen" })).toBeVisible();
  // Beim ersten Mal fehlt der Zugang zum Briefkasten.
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("heading", { name: "Foto vom Eintrag einfügen" })).toBeVisible();
  await pruefeLesbarkeit(page);

  const bild = await zeichne(page);
  await page.getByLabel("Foto auswählen").setInputFiles({ name: "notiz.txt", mimeType: "image/png", buffer: Buffer.from("kein Bild") });
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("kein Bild");
  // Strg + V, ohne vorher etwas anzuklicken.
  await page.evaluate((b64) => {
    const daten = new DataTransfer();
    daten.items.add(new File([Uint8Array.from(atob(b64), (z) => z.charCodeAt(0))], "bild.png", { type: "image/png" }));
    document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: daten, bubbles: true }));
  }, bild.toString("base64"));
  await expect(page.getByRole("heading", { name: "Ist der Eintrag gut zu sehen?" })).toBeVisible();
  await page.getByLabel("Link zur Seite im Kirchenbuch (freiwillig)").fill("kein link");
  await page.getByRole("button", { name: "Entziffern lassen" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("Internetadresse");
  const link = "https://data.matricula-online.eu/de/beispiel/taufbuch-41";
  await page.getByLabel("Link zur Seite im Kirchenbuch (freiwillig)").fill(link);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Entziffern lassen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Eintrag wird gelesen" })).toBeVisible();
  await pruefeLesbarkeit(page);

  const [auftrag] = await dienst.offene();
  expect(auftrag!.auftrag).toMatchObject({ v: 1, link, bekannt: expect.arrayContaining(["Person: Johann Muster, vulgo Lindenhofer"]) });
  expect(await dienst.bildgroesse(auftrag!.id)).toBeGreaterThan(5000);
  // Beim Betreiber des Speichers liegt nichts Lesbares.
  expect([...kasten.speicher.daten].map(([k, v]) => k + Buffer.from(v.wert).toString("latin1")).join()).not.toMatch(/Johann|matricula/);

  await dienst.antworte(auftrag!.id, {
    v: 1, lesbar: true, titel: "Taufbuch Beispielbach 1868, Nr. 7",
    text: "Johann Muster wurde am 14. März 1868 geboren und tags darauf getauft. Sein Vater Lorenz Muster war Keuschler, die Mutter hieß Agnes Vorlage.",
    abschrift: "Johannes, ehel. Sohn des Lorenz Muster, Keuschler […]",
    angaben: { taufe: { paten: "Anna Entwurf" }, religion: "evangelisch" },
    vater: { vorname: "Lorenz", nachname: "Muster", beruf: "Keuschler" },
    unsicher: ["religion"],
    felder: [
      { art: "person", titel: "Kind", text: "Johannes, ehelicher Sohn", flaechen: [[40, 230, 440, 350]] },
      { art: "vater", titel: "Vater", text: "Lorenz Muster, Keuschler (Kleinbauer)", flaechen: [[450, 230, 700, 350], [40, 430, 220, 550]], zu: ["vater"] },
      { art: "mutter", titel: "Mutter", text: "Agnes, geborene Vorlage", flaechen: [[320, 430, 680, 550]] },
      { art: "anderes", titel: "Patin", text: "Anna Entwurf, Bäuerin", flaechen: [[40, 670, 560, 800]], zu: ["taufe"] },
    ],
  });

  await page.goto("./#/");
  await page.reload();
  await expect(page.getByText("Dein Eintrag zu Johann Muster ist gelesen.")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("link", { name: "Ansehen" }).click();
  await expect(page.getByRole("heading", { name: "Taufbuch Beispielbach 1868, Nr. 7" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Foto des Eintrags" })).toBeVisible();
  await page.getByText("Buchstabe für Buchstabe").click();
  // Eine Angabe antippen: Ihre Stelle im Foto leuchtet auf, noch einmal: wieder das ganze Bild.
  const feld = (n: number) => page.locator(`svg [data-feld="${n}"]`);
  const paten = page.getByRole("button", { name: /^Taufpaten.*Anna Entwurf.*Im Bild zeigen$/ });
  await paten.click();
  await expect(paten).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /^Patin/ })).toHaveAttribute("aria-pressed", "true");
  await expect(feld(4)).toHaveAttribute("opacity", "1");
  await expect(feld(1)).toHaveAttribute("opacity", "0.35");
  await expect(feld(4)).toBeInViewport();
  await pruefeLesbarkeit(page);
  if (process.env.BILDER) await page.screenshot({ path: `${process.env.BILDER}/${test.info().project.name}-auswahl.png` });
  await paten.click();
  await expect(feld(1)).toHaveAttribute("opacity", "1");
  await feld(3).locator("rect").click();
  await expect(page.getByRole("button", { name: /^Mutter Agnes/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Mutter Agnes/ }).click();
  await pruefeLesbarkeit(page);
  if (process.env.BILDER) await page.screenshot({ path: `${process.env.BILDER}/${test.info().project.name}.png`, fullPage: true });
  // Noch steht nichts davon im Stammbaum.
  expect(personen()).toHaveLength(31);

  await page.getByRole("button", { name: "Taufpaten: Stimmt", exact: true }).click();
  await expect(page.getByRole("listitem", { name: "Taufpaten" })).toContainText("Eingetragen");
  await page.getByRole("button", { name: "Religion: Stimmt nicht" }).click();
  await page.getByRole("button", { name: "Vater (neu im Stammbaum): Stimmt", exact: true }).click();
  await expect.poll(() => personen().map((p) => `${p.vorname} ${p.nachname}`)).toContain("Lorenz Muster");
  const johann = personen().find((p) => p.vorname === "Johann" && p.kirchenbuch)!;
  expect(johann.kirchenbuch).toMatchObject([{ link }]);
  expect(johann.ereignisse.find((e) => e.art === "taufe")?.paten).toBe("Anna Entwurf");
  expect(google.finde("stammbaum.json")[0]!.inhalt).not.toContain("evangelisch");

  // Rückgängig: Der Punkt steht wieder zur Wahl.
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(page.getByRole("button", { name: "Verwerfen" })).toBeVisible();
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Eine Angabe ist noch nicht entschieden");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await page.getByRole("button", { name: "Vater (neu im Stammbaum): Stimmt", exact: true }).click();
  const herunter = page.waitForEvent("download");
  await page.getByRole("button", { name: "Als Bild speichern" }).click();
  const datei = await herunter;
  expect(datei.suggestedFilename()).toMatch(/^Kirchenbuch Johann Muster .*\.jpg$/);
  if (process.env.BILDER) await datei.saveAs(`${process.env.BILDER}/${test.info().project.name}-datei.jpg`);
  await page.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByRole("heading", { name: "Foto vom Eintrag einfügen" })).toBeVisible();
  expect([...kasten.speicher.daten.keys()].filter((k) => /^lesen-(bild|auftrag|antwort)/.test(k))).toEqual([]);
  // Das aufbereitete Bild liegt jetzt bei der Person, für Gäste gesperrt.
  await expect.poll(() => google.finde(/^Kirchenbuch Johann Muster/).length).toBe(1);
  const vorleseseite = page.url();
  await page.getByRole("link", { name: "Johann Muster" }).first().click();
  await page.getByRole("button", { name: /Taufbuch Beispielbach 1868, Nr\. 7/ }).click();
  await expect(page.getByRole("dialog").getByRole("img")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Gäste sehen es nicht.");
  await page.getByRole("button", { name: "Angaben und Freigabe" }).click();
  await page.getByLabel("Gäste dürfen es im Familien-Link sehen").click();
  await expect(page.getByRole("dialog")).toContainText("Der Link zeigt es trotzdem nicht");
  await page.goto(vorleseseite);

  // Unlesbar: gleich ein neues Foto.
  await page.getByLabel("Foto auswählen").setInputFiles({ name: "b.png", mimeType: "image/png", buffer: bild });
  await page.getByRole("button", { name: "Entziffern lassen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Eintrag wird gelesen" })).toBeVisible();
  const [zweiter] = await dienst.offene();
  await dienst.antworte(zweiter!.id, { v: 1, lesbar: false, hinweis: "Das Bild ist zu unscharf." });
  await page.reload();
  await expect(page.getByText("Das Bild ist zu unscharf.")).toBeVisible({ timeout: 20_000 });
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Neues Foto abgeben" }).click();
  await expect(page.getByRole("heading", { name: "Foto vom Eintrag einfügen" })).toBeVisible();
});
