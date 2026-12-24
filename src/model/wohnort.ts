import { sortierwert } from "@/model/datum";
import type { Person } from "@/model/typen";

const LAENDER = /^(österreich|kärnten|steiermark|tirol|salzburg|vorarlberg|burgenland|niederösterreich|oberösterreich|deutschland|schweiz|italien|slowenien|südafrika|australien|usa)$/i;
const STRASSE = /(straße|strasse|str\.?|weg|gasse|platz|allee|ring)$/i;

/** Letzter bekannter Wohnort, nur der Ort: Straße und Hausnummer stehen auf der Personenkarte. */
export function letzterWohnort(person: Person): string | undefined {
  let bester: { wert: number; ort: string } | undefined;
  for (const e of person.ereignisse) {
    if (e.art !== "wohnort") continue;
    const ort = nurOrt(e.ort) ?? nurOrt(e.adresse);
    // Ohne Datum vor allen mit Datum; unter gleichen gilt der zuletzt eingetragene.
    const wert = e.datum?.von ? sortierwert(e.datum.von) : -Infinity;
    if (ort && (!bester || wert >= bester.wert)) bester = { wert, ort };
  }
  return bester?.ort;
}

/** Aus „Dorfstraße 3 ⏎ 9999 Beispielbach ⏎ Österreich“ wird „Beispielbach“. */
export function nurOrt(text: string | undefined): string | undefined {
  const zeilen = (text ?? "").split("\n").map((z) => z.trim()).filter(Boolean);
  // Land oder Bundesland am Ende sagt weniger als die Zeile davor.
  while (zeilen.length > 1 && zeilen.at(-1)!.split("/").every((t) => LAENDER.test(t.trim()))) zeilen.pop();
  const teile = (zeilen.at(-1) ?? "").split(/( - | \/ |, )/);
  let ort = "";
  for (let i = 0; i < teile.length; i += 2) {
    const teil = ohneNummern(teile[i]!);
    if (teil && !STRASSE.test(teil)) ort += (ort && teile[i - 1]) + teil;
  }
  return ort || undefined;
}

/** Ohne Postleitzahl vorne und Hausnummer samt Zusatz hinten. */
const ohneNummern = (t: string) => t.trim().replace(/^(?:[A-Z]{1,2}-)?\d{4,5}\s+/, "").replace(/\s*\d+\s?[a-z]?(?:\s.*)?$/, "").trim();
