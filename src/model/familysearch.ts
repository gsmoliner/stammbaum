import { ereignis } from "@/model/abfragen";
import { geburtsname, ohneZusatz } from "@/model/namen";
import type { Datum, Person } from "@/model/typen";

/** Als „beliebiger Ort“, damit auch Trauungen und Sterbefälle zählen, bei denen kein Geburtsort steht. */
const ORT = "Kärnten, Österreich";

const wann = (p: Person, art: "geburt" | "tod"): Datum | undefined => {
  const d = ereignis(p, art)?.datum ?? ereignis(p, art === "geburt" ? "taufe" : "begraebnis")?.datum;
  return d?.von || d?.bis ? d : undefined;
};

/** Jahre von und bis, so weit, wie das Datum danebenliegen darf. */
function zeitraum(d: Datum): [number, number] {
  const [von, bis] = [(d.von ?? d.bis)!.j, (d.bis ?? d.von)!.j];
  if (d.art === "vor") return [von - 20, bis];
  if (d.art === "nach") return [von, bis + 20];
  const spielraum = d.art === "genau" || d.art === "zwischen" ? 2 : d.art === "um" ? 5 : 10;
  return [von - spielraum, bis + spielraum];
}

/**
 * Adresse der vorausgefüllten Suche bei FamilySearch; `undefined` ohne Namen. Hinaus gehen nur der erste Vorname, der
 * Geburtsname ohne Hofnamen und ein Zeitraum. Die Felder der Adresse sind nicht dokumentiert, am 26.12.2026 ausprobiert.
 */
export function familysearchLink(p: Person): string | undefined {
  const vorname = p.vorname.replace(/\?/g, "").trim().split(/[\s,(]+/)[0] ?? "";
  const nachname = ohneZusatz(geburtsname(p) ?? p.nachname).replace(/\?/g, "").trim();
  if (!vorname && !nachname) return undefined;
  const [geburt, tod] = [wann(p, "geburt"), wann(p, "tod")];
  const jahre = (geburt ?? tod) && zeitraum((geburt ?? tod)!);
  const feld = geburt ? "q.birthLikeDate" : "q.deathLikeDate";
  const angaben = new URLSearchParams({
    ...(vorname && { "q.givenName": vorname }),
    ...(nachname && { "q.surname": nachname }),
    ...(jahre && { [`${feld}.from`]: String(jahre[0]), [`${feld}.to`]: String(jahre[1]) }),
    "q.anyPlace": ORT,
  });
  return `https://www.familysearch.org/de/search/record/results?${angaben}`;
}
