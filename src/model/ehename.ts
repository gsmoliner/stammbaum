import { ereignis, familienVon, partnerIds, partnerIn } from "@/model/abfragen";
import { sortierwert } from "@/model/datum";
import { alleNachnamen, geburtsname, istGeburtsname, ohneZusatz, wahlNachHeirat, type Namenswahl } from "@/model/namen";
import type { Datum, Familie, Namensaenderung, Person, Stammbaum } from "@/model/typen";

/*
 * Der Name nach einer bestimmten Hochzeit. In den Daten steht er bei der Person, ohne Verweis auf das Paar; hier wird
 * er der Hochzeit zugeordnet. Bleibt offen, zu welcher er gehört, gilt er als nicht zugeordnet.
 */

export const gleichesDatum = (a?: Datum, b?: Datum) => !!a && !!b && (a.text === b.text || (!!a.von && a.art === b.art && JSON.stringify([a.von, a.bis]) === JSON.stringify([b.von, b.bis])));

const heiratsdatum = (f: Familie) => ereignis(f, "heirat")?.datum;

export function ehenameZu(baum: Stammbaum, familie: Familie, person: Person): Namensaenderung | undefined {
  const alle = (person.namen ?? []).filter((n) => n.anlass === "heirat");
  if (!alle.length) return undefined;
  const amTag = alle.filter((n) => gleichesDatum(n.datum, heiratsdatum(familie)));
  if (amTag.length) return amTag.at(-1);
  const andere = familienVon(baum, person).filter((f) => f.id !== familie.id && partnerIn(baum, f, person));
  const uebrig = alle.filter((n) => !andere.some((f) => gleichesDatum(n.datum, heiratsdatum(f))));
  if (!andere.length && uebrig.length === 1) return uebrig[0];
  const heisstWie = (n: Namensaenderung, f: Familie) => {
    const partner = partnerIn(baum, f, person);
    const teile = n.name.split("-");
    return !!partner && alleNachnamen(partner).map(ohneZusatz).some((x) => x && (x === n.name || teile.includes(x)));
  };
  const passend = uebrig.filter((n) => (!n.datum || !heiratsdatum(familie)) && heisstWie(n, familie) && !andere.some((f) => heisstWie(n, f)));
  return passend.length === 1 ? passend[0] : undefined;
}

/** Ob die andere Ehe nach dieser kam; ohne vergleichbare Daten zählt die Reihenfolge bei der Person. */
function spaeter(person: Person, andere: Familie, diese: Familie): boolean {
  const [a, b] = [heiratsdatum(andere)?.von, heiratsdatum(diese)?.von];
  return a && b ? sortierwert(a) > sortierwert(b) : person.familienIds.indexOf(andere.id) > person.familienIds.indexOf(diese.id);
}

/** Die Namen, die schon vor dieser Hochzeit galten; `wann` ist ihr Datum, wie es gerade im Feld steht. */
export function namenDavor(baum: Stammbaum, familie: Familie, person: Person, wann = heiratsdatum(familie)): Namensaenderung[] {
  const alle = person.namen ?? [];
  const ehename = ehenameZu(baum, familie, person);
  const danach = familienVon(baum, person).flatMap((f) => (f.id !== familie.id && spaeter(person, f, familie) ? (ehenameZu(baum, f, person) ?? []) : []));
  const geschieden = ereignis(familie, "scheidung");
  const stelle = ehename ? alle.indexOf(ehename) : alle.length;
  return alle.filter((n, i) => {
    if (n === ehename || danach.includes(n)) return false;
    if (n.datum?.von && wann?.von) return sortierwert(n.datum.von) <= sortierwert(wann.von);
    if (geschieden && n.anlass === "scheidung" && (!n.datum || gleichesDatum(n.datum, geschieden.datum))) return false;
    return i < stelle;
  });
}

const ANDERS = "anders:";
/** Selbst eingetippter Name als Auswahl. */
export const selbstGetippt = (name: string) => ANDERS + name;
/** Der getippte Name; `undefined`, wenn eine der angebotenen Möglichkeiten gewählt ist. */
export const getippterName = (wert: string | undefined) => (wert?.startsWith(ANDERS) ? wert.slice(ANDERS.length) : undefined);
/** Der Name hinter der Auswahl; leer, wenn nichts einzutragen ist. */
export const gewaehlterName = (wahl: Namenswahl[], wert: string | undefined): string | undefined =>
  (getippterName(wert) ?? wahl.find((w) => w.wert === wert)?.name)?.trim() || undefined;

export interface Namensfrage {
  person: Person;
  wahl: Namenswahl[];
  /** Was schon eingetragen ist; fehlt, wenn dazu nichts dasteht. */
  bisher?: string;
}

/** „Wie hieß … danach?“ für beide; leer, solange jemand vom Paar fehlt. */
export function fragenNachHeirat(baum: Stammbaum, familie: Familie, wann?: Datum): Namensfrage[] {
  const paar = partnerIds(familie).flatMap((id) => baum.personen[id] ?? []);
  if (paar.length !== 2) return [];
  const davor = paar.map((p) => {
    // Ist der Ehename auch der Name im Stammbaum, hieß die Person davor anders, vielleicht unbekannt.
    const auchOben = ehenameZu(baum, familie, p)?.name === p.nachname;
    return { nachname: auchOben ? (geburtsname(p) ?? "") : p.nachname, namen: namenDavor(baum, familie, p, wann) };
  });
  return paar.map((person, i) => {
    const partner = paar[1 - i]!;
    const ehename = ehenameZu(baum, familie, person);
    const wahl = wahlNachHeirat(davor[i]!, davor[1 - i]!);
    if (ehename) return { person, wahl, bisher: wahl.find((w) => w.name === ehename.name)?.wert ?? selbstGetippt(ehename.name) };
    // „geb. Beispiel“ in älteren Beständen: Der Ehename steht dann schon oben als Name im Stammbaum.
    const geboren = person.weitereNamen?.some(istGeburtsname) ? geburtsname(person) : undefined;
    if (geboren && !person.namen?.length && geboren !== person.nachname && person.nachname && ohneZusatz(person.nachname) === ohneZusatz(partner.nachname)) {
      return { person, wahl: wahl.map((w) => (w.wert === "gleich" ? { ...w, text: `${ohneZusatz(person.nachname)}, geb. ${geboren}` } : w)), bisher: "gleich" };
    }
    return { person, wahl };
  });
}
