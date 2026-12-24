import { elternVon, familienVon, kinderVon, kurzName, partnerIn } from "@/model/abfragen";
import { alleNachnamen } from "@/model/namen";
import type { Person, Stammbaum } from "@/model/typen";

/** Wie weit verwandt jemand höchstens ist, dass der bloße Vorname genügt: Urenkel, Neffen, Schwiegerkinder. */
const NAHE = 3;

const woerter = (text: string) => text.toLocaleLowerCase("de").match(/[\p{L}\p{M}]+/gu) ?? [];

// Lieber einmal zu oft: Diese Muster entscheiden nur, was der Nutzer selbst lesen soll.
const MUSTER: [RegExp, string][] = [
  [/[^\s@]+@[^\s@]+\.\p{L}{2,}/u, "enthält eine E-Mail-Adresse"],
  [/(?:\+|\b00?)\d[\d\s/()-]{6,}\d/, "enthält vielleicht eine Telefonnummer"],
  [/\p{L}{2,}(?:straße|strasse|gasse|weg|platz|allee)\s+\d/iu, "enthält vielleicht eine Adresse"],
  [/krank|krebs|demen[zt]|alzheimer|depress|diabet|tumor|infarkt|schlaganfall|operi|operation|\bleid(?:en|et)\b|behinder/i, "erwähnt vielleicht eine Krankheit"],
];

/** Kennungen aller, die über höchstens `NAHE` Schritte (Eltern, Kinder, Partner) verbunden sind. */
function nahe(baum: Stammbaum, start: Person): Set<string> {
  const gefunden = new Set([start.id]);
  let rand = [start];
  for (let i = 0; i < NAHE; i++) {
    rand = rand
      .flatMap((p) => [...elternVon(baum, p), ...familienVon(baum, p).flatMap((f) => [partnerIn(baum, f, p), ...kinderVon(baum, f)])])
      .filter((p) => p !== undefined)
      .filter((p) => !gefunden.has(p.id) && gefunden.add(p.id));
  }
  return gefunden;
}

/**
 * Welche Lebensgeschichten man vor dem Freigeben lesen sollte, je Person mit dem Grund. Geprüft wird auf Namen
 * derer, die `geschuetzt` sind, und auf Muster. Spitznamen und Umschreibungen erkennt das nicht.
 */
export function bitteLesen(baum: Stammbaum, auswahl: Person[], geschuetzt: (person: Person) => boolean): Map<string, string> {
  const namen = Object.values(baum.personen).filter(geschuetzt).map((person) => ({
    person,
    vornamen: [...woerter(person.vorname), ...woerter(person.rufname ?? "")].filter((w) => w.length > 2),
    nachnamen: alleNachnamen(person).flatMap(woerter).filter((w) => w.length > 2),
  }));
  const gruende = new Map<string, string>();
  for (const p of auswahl) {
    if (!p.notiz) continue;
    const folge = woerter(p.notiz);
    const alle = new Set(folge);
    const nachbarn = new Set(folge.flatMap((w, i) => (folge[i + 1] ? [`${w} ${folge[i + 1]}`, `${folge[i + 1]} ${w}`] : [])));
    const verwandt = nahe(baum, p);
    const genannt = namen.find(({ person, vornamen, nachnamen }) =>
      person.id !== p.id &&
      vornamen.some((v) =>
        verwandt.has(person.id)
          ? alle.has(v) || alle.has(`${v}s`)
          : nachnamen.some((n) => [`${v} ${n}`, `${v} ${n}s`, `${v}s ${n}`].some((paar) => nachbarn.has(paar))),
      ),
    );
    const grund = genannt ? `nennt vielleicht ${kurzName(genannt.person)}` : MUSTER.find(([muster]) => muster.test(p.notiz!))?.[1];
    if (grund) gruende.set(p.id, grund);
  }
  return gruende;
}
