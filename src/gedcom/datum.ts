import { leseDatum, zeigeDatum } from "@/model/datum";
import type { Datum, Tag } from "@/model/typen";

const MONATE = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

// Über die eigene Eingabeerkennung, damit für Import und Handeingabe dieselben Prüfungen gelten (31. Februar …).
function leseTag(text: string): Tag | undefined {
  const treffer = /^(?:(?:(\d{1,2}) )?([A-Z]{3}) )?(\d{3,4})$/.exec(text.trim().toUpperCase());
  if (!treffer) return undefined;
  const [, t, monat, j] = treffer;
  const m = monat ? MONATE.indexOf(monat) + 1 : undefined;
  if (m === 0) return undefined;
  const datum = leseDatum([t, m, j!.padStart(4, "0")].filter((x) => x !== undefined).join("."));
  return datum?.art === "genau" ? datum.von : undefined;
}

function bilde(art: Datum["art"], von: Tag, bis?: Tag): Datum {
  const datum: Datum = { text: "", art, von, ...(bis && { bis }) };
  return { ...datum, text: zeigeDatum(datum) };
}

/** `sicher: false`, wenn der Text nicht als Datum gedeutet werden konnte und deshalb wörtlich erhalten blieb. */
export function datumAusGedcom(roh: string): { datum: Datum; sicher: boolean } | undefined {
  const text = roh.replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  const klammer = /^\((.*)\)$/.exec(text);
  // Bewusst als Freitext gekennzeichnet: nicht nachträglich deuten.
  if (klammer) return klammer[1] ? { datum: { text: klammer[1], art: "freitext" }, sicher: true } : undefined;

  const zwischen = /^BET (.+) AND (.+)$/i.exec(text);
  if (zwischen) {
    const von = leseTag(zwischen[1]!);
    const bis = leseTag(zwischen[2]!);
    if (von && bis) return { datum: bilde("zwischen", von, bis), sicher: true };
  }
  const zusatz = /^(ABT|EST|CAL|BEF|AFT)\.? (.+)$/i.exec(text);
  if (zusatz) {
    const von = leseTag(zusatz[2]!);
    const art = { BEF: "vor", AFT: "nach" }[zusatz[1]!.toUpperCase()] as "vor" | "nach" | undefined;
    if (von) return { datum: bilde(art ?? "um", von), sicher: true };
  }
  const zeitraum = /^(?:FROM (.+?))?(?: ?TO (.+))?$/i.exec(text);
  if (zeitraum) {
    const von = zeitraum[1] ? leseTag(zeitraum[1]) : undefined;
    const bis = zeitraum[2] ? leseTag(zeitraum[2]) : undefined;
    // Für einen Zeitraum hat das Datenmodell keine eigene Art; als Text geht nichts verloren.
    if (!!von === !!zeitraum[1] && !!bis === !!zeitraum[2]) {
      const teile = [von && `von ${zeigeDatum(bilde("genau", von))}`, bis && `bis ${zeigeDatum(bilde("genau", bis))}`];
      return { datum: { text: teile.filter(Boolean).join(" "), art: "freitext" }, sicher: true };
    }
  }
  const genau = leseTag(text);
  if (genau) return { datum: bilde("genau", genau), sicher: true };

  // Manche Programme schreiben Daten in der Landessprache.
  const deutsch = leseDatum(text)!;
  return { datum: deutsch, sicher: deutsch.art !== "freitext" };
}

function schreibeTag({ j, m, t }: Tag): string {
  return [t, m && MONATE[m - 1], j].filter(Boolean).join(" ");
}

export function datumNachGedcom(datum: Datum): string {
  if (datum.art === "freitext" || !datum.von) return `(${datum.text})`;
  const von = schreibeTag(datum.von);
  switch (datum.art) {
    case "um":
      return `ABT ${von}`;
    case "vor":
      return `BEF ${von}`;
    case "nach":
      return `AFT ${von}`;
    case "zwischen":
      return datum.bis ? `BET ${von} AND ${schreibeTag(datum.bis)}` : von;
    default:
      return von;
  }
}
