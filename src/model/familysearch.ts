import { elternVon, ereignis, familienVon, HOECHSTALTER, lebtVielleicht, partnerIn } from "@/model/abfragen";
import { geburtsname, ohneZusatz } from "@/model/namen";
import type { Datum, Person, Stammbaum } from "@/model/typen";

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

interface Name {
  vorname: string;
  nachname: string;
}

/** Nur der erste Vorname und der Geburtsname ohne Hofnamen; `undefined`, wenn beides fehlt. */
function suchname(p: Person): Name | undefined {
  const vorname = p.vorname.replace(/\?/g, "").trim().split(/[\s,(]+/)[0] ?? "";
  const nachname = ohneZusatz(geburtsname(p) ?? p.nachname).replace(/\?/g, "").trim();
  return vorname || nachname ? { vorname, nachname } : undefined;
}

/** Heißt die Frau wie der Mann, ist es vermutlich ihr Ehename. In den Kirchenbüchern steht ihr Geburtsname. */
const ohneEhename = (frau: Name, mann?: Name): Name | undefined =>
  mann?.nachname !== frau.nachname ? frau : frau.vorname ? { vorname: frau.vorname, nachname: "" } : undefined;

export interface Mitgesuchte {
  vater?: Name;
  mutter?: Name;
  partner?: Name;
}

/**
 * Eltern und Ehepartner, die mitgesucht werden können. Nie jemand, der noch leben könnte: Es braucht eigene Lebensdaten,
 * oder das gemeinsame Ereignis (Geburt des Kindes, Heirat, Tod) liegt länger zurück, als ein Mensch lebt.
 */
export function mitgesuchte(baum: Stammbaum, p: Person, jahr = new Date().getFullYear()): Mitgesuchte {
  const langeHer = (...daten: (Datum | undefined)[]) =>
    daten.some((d) => d?.von && d.art !== "nach" && d.art !== "freitext" && jahr - (d.bis ?? d.von).j - (d.art === "um" ? 5 : 0) > HOECHSTALTER);
  const tod = wann(p, "tod");
  const eltern = elternVon(baum, p).filter((e) => !lebtVielleicht(e, jahr) || langeHer(wann(p, "geburt"), tod));
  const name = (geschlecht: "m" | "w") => {
    const e = eltern.find((x) => x.geschlecht === geschlecht);
    return e && suchname(e);
  };
  const [vater, mutterRoh] = [name("m"), name("w")];
  const mutter = mutterRoh && ohneEhename(mutterRoh, vater);
  const eigener = suchname(p);
  // FamilySearch kennt nur einen Ehepartner; bei mehreren zählt der erste, nach dem gesucht werden darf.
  const [partner] = familienVon(baum, p).flatMap((f) => {
    const x = partnerIn(baum, f, p);
    const n = x && (!lebtVielleicht(x, jahr) || langeHer(ereignis(f, "heirat")?.datum, tod)) ? suchname(x) : undefined;
    return (n && (x?.geschlecht === "w" ? ohneEhename(n, eigener) : n)) ?? [];
  });
  return { ...(vater && { vater }), ...(mutter && { mutter }), ...(partner && { partner }) };
}

const felder = (vorne: string, n?: Name) => ({
  ...(n?.vorname && { [`${vorne}GivenName`]: n.vorname }),
  ...(n?.nachname && { [`${vorne}Surname`]: n.nachname }),
});

/**
 * Adresse der vorausgefüllten Suche bei FamilySearch; `undefined` ohne Namen. Hinaus gehen nur Namen, ein Zeitraum und
 * Kärnten. Die Felder der Adresse sind nicht dokumentiert, am 26.12.2026 ausprobiert.
 */
export function familysearchLink(p: Person, mit: Mitgesuchte = {}): string | undefined {
  const name = suchname(p);
  if (!name) return undefined;
  const [geburt, tod] = [wann(p, "geburt"), wann(p, "tod")];
  const jahre = (geburt ?? tod) && zeitraum((geburt ?? tod)!);
  const feld = geburt ? "q.birthLikeDate" : "q.deathLikeDate";
  const angaben = new URLSearchParams({
    ...(name.vorname && { "q.givenName": name.vorname }),
    ...(name.nachname && { "q.surname": name.nachname }),
    ...(jahre && { [`${feld}.from`]: String(jahre[0]), [`${feld}.to`]: String(jahre[1]) }),
    "q.anyPlace": ORT,
    ...felder("q.father", mit.vater),
    ...felder("q.mother", mit.mutter),
    ...felder("q.spouse", mit.partner),
  });
  return `https://www.familysearch.org/de/search/record/results?${angaben}`;
}
