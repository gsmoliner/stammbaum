import { expect, test, vi } from "vitest";
import { sammlungVon } from "@/drive/fotos";
import { formatVon } from "@/model/dokumente";
import { aendereFoto, behalteFotos, fuegeFotosHinzu, hauptfoto, loescheFoto, ordneZu, personenAuf } from "@/model/fotos";
import { eintragName, stelleWiederHer } from "@/model/papierkorb";
import { Fotos, type Fotoeintrag } from "@/speicher/fotos";
import { baum, urheber } from "./muster";

const mit = fuegeFotosHinzu(
  baum,
  [
    { id: "m_1", dateiname: "Fritz Hof.JPG", personId: "p_friedrich" },
    { id: "m_1", dateiname: "Fritz Hof.JPG", personId: "p_peter" },
    { id: "m_2", dateiname: "Grüße.jpg", personId: "p_friedrich" },
  ],
  urheber,
);

test("ein Foto kann mehrere Personen zeigen, das erste oder das Hauptfoto steht für die Person", () => {
  expect(personenAuf(mit, "m_1").map((p) => p.id).sort()).toEqual(["p_friedrich", "p_peter"]);
  expect(hauptfoto(mit.personen.p_friedrich!)).toBe("m_1");
  const neu = aendereFoto(mit, "m_2", { titel: "Gruß", personIds: ["p_friedrich", "p_maria"], hauptfotoVon: ["p_friedrich"] }, urheber);
  expect(hauptfoto(neu.personen.p_friedrich!)).toBe("m_2");
  expect(neu.personen.p_maria!.medienIds).toEqual(["m_2"]);
  expect(neu.medien.m_2!.titel).toBe("Gruß");
  expect(neu.personen.p_peter).toBe(mit.personen.p_peter);
});

test("gelöschtes Foto kommt an dieselbe Stelle zurück", () => {
  const haupt = aendereFoto(mit, "m_1", { personIds: ["p_friedrich", "p_peter"], hauptfotoVon: ["p_friedrich"] }, urheber);
  const ohne = loescheFoto(haupt, "m_1", urheber);
  expect(ohne.medien.m_1).toBeUndefined();
  expect(ohne.personen.p_friedrich!.medienIds).toEqual(["m_2"]);
  expect(ohne.personen.p_friedrich!.hauptfotoId).toBeUndefined();
  const wieder = stelleWiederHer(ohne, ohne.papierkorb.at(-1)!, urheber);
  expect(wieder.personen.p_friedrich!.medienIds).toEqual(["m_1", "m_2"]);
  expect(wieder.personen.p_friedrich!.hauptfotoId).toBe("m_1");
  expect(wieder.personen.p_peter!.medienIds).toEqual(["m_1"]);
  expect(wieder.papierkorb).toHaveLength(haupt.papierkorb.length);
});

test("Zuordnung über den Fotonamen, sonst nur ein Vorschlag", () => {
  const ordne = (name: string, hat = false) => ordneZu(mit, name, () => hat);
  expect(ordne("fritz hof.jpg")).toMatchObject({ art: "bekannt", medienId: "m_1", personIds: ["p_friedrich", "p_peter"] });
  expect(ordne("Fritz Hof.png")).toMatchObject({ art: "bekannt", medienId: "m_1" });
  // Dateinamen vom Mac kommen zerlegt.
  expect(ordne("Grüße.jpg".normalize("NFD"))).toMatchObject({ art: "bekannt", medienId: "m_2" });
  expect(ordne("fritz hof.jpg", true).art).toBe("vorhanden");
  expect(ordne("Thomas_Muster_1.jpg")).toEqual({ art: "offen", vorschlag: "p_thomas" });
  // Zwei Personen dieses Namens und Kameranamen: kein Vorschlag.
  expect(ordne("Karl Muster.jpg")).toEqual({ art: "offen" });
  expect(ordne("IMG_1234.jpg")).toEqual({ art: "offen" });
});

test("nach erneutem Einlesen passen die Bilder noch", () => {
  const neu = fuegeFotosHinzu(baum, [{ id: "m_neu", dateiname: "fritz hof.jpg", personId: "p_friedrich" }], urheber);
  const ergebnis = behalteFotos(neu, mit);
  expect(ergebnis.personen.p_friedrich!.medienIds).toEqual(["m_1"]);
  expect(Object.keys(ergebnis.medien)).toEqual(["m_1"]);
  expect(ergebnis.medien.m_1!.id).toBe("m_1");
});

test("die Sammeldatei eines Fotos ändert sich nie", () => {
  // Feste Werte: Eine andere Rechnung fände vorhandene Fotos nicht mehr.
  expect(["m_1", "m_2", "m_abc", "m_8f3k2"].map(sammlungVon)).toEqual([7, 8, 4, 8]);
  const verteilt = new Set(Array.from({ length: 200 }, (_, i) => sammlungVon(`m_${i}`)));
  expect([...verteilt].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

test("ein Bild erscheint erst, wenn es dauerhaft abgelegt ist", async () => {
  URL.createObjectURL = vi.fn(() => "blob:1");
  URL.revokeObjectURL = vi.fn();
  const eintrag: Fotoeintrag = { id: "m_1", klein: new Blob(["x"]), offen: true };
  const voll = new Fotos({ alle: async () => [], lege: () => Promise.reject(new Error("voll")) });
  await expect(voll.lege([eintrag])).rejects.toThrow("voll");
  expect(voll.adresse("m_1")).toBeUndefined();
  const fotos = new Fotos();
  await fotos.lege([eintrag]);
  expect(fotos.adresse("m_1")).toBe("blob:1");
  expect(fotos.anzahlOffen()).toBe(1);
  await fotos.lege([{ ...eintrag, offen: false }]);
  expect(fotos.anzahlOffen()).toBe(0);
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
});

test("Dokumente: getrennt von Fotos, löschen und zurückholen, auch mit mehreren Personen", () => {
  const dokument = { art: "urkunde", format: "pdf", groesse: 10 } as const;
  const da = fuegeFotosHinzu(mit, ["p_maria", "p_peter"].map((personId) => ({ id: "m_d", dateiname: "taufschein.pdf", personId, dokument })), urheber);
  expect(da.personen.p_peter!.dokumentIds).toEqual(["m_d"]);
  expect(da.personen.p_peter!.medienIds).toEqual(mit.personen.p_peter!.medienIds);
  expect(personenAuf(da, "m_d").map((p) => p.id).sort()).toEqual(["p_maria", "p_peter"]);
  // Eine gleichnamige Bilddatei gehört nicht zum Dokument.
  expect(ordneZu(da, "taufschein.pdf", () => false).art).toBe("offen");
  const frei = aendereFoto(da, "m_d", { titel: "Taufschein", personIds: ["p_maria"], hauptfotoVon: [], dokument: { ...dokument, frei: true } }, urheber);
  expect(frei.medien.m_d).toMatchObject({ titel: "Taufschein", dokument: { frei: true } });
  expect(frei.personen.p_peter!.dokumentIds).toEqual([]);
  const weg = loescheFoto(frei, "m_d", urheber);
  expect(weg.personen.p_maria!.dokumentIds).toEqual([]);
  expect(eintragName(weg, weg.papierkorb.at(-1)!)).toBe("Dokument Taufschein");
  const wieder = stelleWiederHer(weg, weg.papierkorb.at(-1)!, urheber);
  expect(wieder.personen.p_maria!.dokumentIds).toEqual(["m_d"]);
  expect(wieder.personen.p_maria!.medienIds).toEqual(mit.personen.p_maria!.medienIds);
});

test("Dokumente: das Format kommt aus dem Inhalt", async () => {
  const datei = (inhalt: string, name: string, type = "") => new File([inhalt], name, { type });
  expect(await formatVon(datei("%PDF-1.7 …", "scan"))).toBe("pdf");
  expect(await formatVon(datei("<html>", "falsch.pdf", "application/pdf"))).toBeUndefined();
  expect(await formatVon(datei("x", "opa.m4a"))).toBe("ton");
  expect(await formatVon(datei("x", "a.jpg", "image/jpeg"))).toBe("bild");
  expect(await formatVon(datei("x", "film.mp4", "video/mp4"))).toBeUndefined();
});
