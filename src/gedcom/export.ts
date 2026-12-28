import { datumAusGedcom, datumNachGedcom } from "@/gedcom/datum";
import { maskiere, schreibeZeile } from "@/gedcom/zeilen";
import { alleKinderVon, istUnverheiratet, partnerIds } from "@/model/abfragen";
import { titelVon } from "@/model/titel";
import type { Datum, Elternart, Ereignis, EreignisArt, Familie, Person, Stammbaum } from "@/model/typen";

const TAGS: Record<EreignisArt, string> = {
  geburt: "BIRT",
  taufe: "BAPM",
  firmung: "CONF",
  tod: "DEAT",
  begraebnis: "BURI",
  wohnort: "RESI",
  heirat: "MARR",
  scheidung: "DIV",
  sonstiges: "EVEN",
};

/** `_FREL` und `_MREL` nennen je Elternteil, wie das Kind zu ihm gehört; so schreiben es auch andere Programme. */
const ELTERNART: Record<Elternart, string> = { adoptiv: "Adopted", stief: "Step", pflege: "Foster", unbekannt: "Unknown" };

/** Schreibt GEDCOM 5.5.1 (UTF-8, CRLF). Fotos sind nur als Verweis enthalten. */
export function exportiereGedcom(baum: Stammbaum, version: string): string {
  const zeilen: string[] = [];
  const z = (ebene: number, tag: string, wert?: string, kennung?: string) =>
    zeilen.push(...schreibeZeile(ebene, tag, wert === undefined ? "" : maskiere(wert), kennung));
  const verweis = (ebene: number, tag: string, kennung: string) => zeilen.push(`${ebene} ${tag} ${kennung}`);
  const feld = (ebene: number, tag: string, wert: string | undefined) => wert && z(ebene, tag, wert);

  const personen = Object.values(baum.personen);
  const familien = Object.values(baum.familien);
  const kennungen = vergibKennungen([...personen.map((p) => [p, "I"] as const), ...familien.map((f) => [f, "F"] as const)]);

  z(0, "HEAD");
  z(1, "SOUR", "STAMMBAUM");
  z(2, "VERS", version);
  z(2, "NAME", "Stammbaum");
  verweis(1, "SUBM", "@SUBM@");
  z(1, "GEDC");
  z(2, "VERS", "5.5.1");
  z(2, "FORM", "LINEAGE-LINKED");
  z(1, "CHAR", "UTF-8");
  z(1, "LANG", "German");
  z(0, "SUBM", undefined, "@SUBM@");
  z(1, "NAME", titelVon(baum));

  const datum = (ebene: number, d: Datum, tag = "DATE") => {
    const text = datumNachGedcom(d);
    z(ebene, tag, text);
    // Die Originaleingabe mitgeben, wo das genormte Datum sie nicht wiederherstellt. Fremde Programme übergehen _TEXT.
    if (datumAusGedcom(text)?.datum.text !== d.text) z(ebene + 1, "_TEXT", d.text);
  };

  const ereignis = (e: Ereignis) => {
    const leer = Object.keys(e).length === 2;
    z(1, TAGS[e.art], leer ? "Y" : undefined);
    if (e.datum) datum(2, e.datum);
    if (e.zeit) {
      if (!e.datum) z(2, "DATE");
      z(3, "TIME", e.zeit);
    }
    feld(2, "PLAC", e.ort);
    feld(2, "ADDR", e.adresse);
    feld(2, "PHON", e.telefon);
    feld(2, "CAUS", e.ursache);
    feld(2, "AGE", e.alter);
    if (e.paten) z(2, "NOTE", `Taufpaten: ${e.paten}`);
    feld(2, "NOTE", e.notiz);
  };

  const person = (p: Person) => {
    z(0, "INDI", undefined, kennungen.get(p.id));
    z(1, "NAME", `${p.vorname} /${p.nachname}/`.trim());
    feld(2, "GIVN", p.vorname);
    feld(2, "SURN", p.nachname);
    feld(2, "_RUFNAME", p.rufname);
    if (p.vulgoname) {
      z(2, "_VULGO", p.vulgoname);
      // Noch einmal als weiterer Name, damit er auch in anderen Programmen erscheint.
      z(1, "NAME", `vlg. ${p.vulgoname}`);
      z(2, "TYPE", "aka");
    }
    for (const name of p.weitereNamen ?? []) {
      z(1, "NAME", name);
      z(2, "TYPE", "aka");
    }
    for (const n of p.namen ?? []) {
      z(1, "NAME", `${p.vorname} /${n.name}/`.trim());
      z(2, "TYPE", n.anlass === "heirat" ? "married" : "aka");
      z(2, "SURN", n.name);
      // Für Anlass und Datum eines Namens kennt GEDCOM keine Felder; am ersten erkennt das Einlesen die eigenen Einträge.
      z(2, "_ANLASS", n.anlass ?? "unbekannt");
      if (n.datum) datum(2, n.datum, "_DATE");
    }
    z(1, "SEX", { m: "M", w: "F", u: "U" }[p.geschlecht]);
    feld(1, "TITL", p.titel);
    p.ereignisse.forEach(ereignis);
    feld(1, "OCCU", p.beruf);
    feld(1, "_BERUF_VON", p.berufVon);
    feld(1, "_BERUF_BIS", p.berufBis);
    feld(1, "_HOBBY", p.hobby);
    feld(1, "EDUC", p.ausbildung);
    feld(1, "RELI", p.religion);
    feld(1, "NOTE", p.notiz);
    if (p.verborgen) z(1, "RESN", "confidential");
    feld(1, "_VERTRAULICH", p.vertraulich);
    feld(1, "_VERMOEGEN", p.vermoegen);
    for (const k of p.kirchenbuch ?? []) {
      z(1, "_KIRCHENBUCH", k.link);
      feld(2, "TITL", k.titel);
    }
    for (const id of p.medienIds) {
      const m = baum.medien[id];
      if (!m) continue;
      z(1, "OBJE");
      z(2, "FILE", m.altPfad ?? m.dateiname);
      z(3, "FORM", m.dateiname.split(".").at(-1)!.toLowerCase());
      feld(3, "TITL", m.titel);
      if (m.datum) datum(2, m.datum);
      if (p.hauptfotoId === id) z(2, "_PRIM", "Y");
    }
    // Das Elternpaar für den Baum steht zuerst; daran erkennt es das Einlesen wieder.
    for (const id of [p.elternFamilieId, p.weitereElternFamilieId]) {
      if (!id || !baum.familien[id]) continue;
      verweis(1, "FAMC", kennungen.get(id)!);
      const arten = new Set(partnerIds(baum.familien[id]).map((e) => p.elternArt?.[e]));
      // GEDCOM kennt hier nur eine Angabe für beide Eltern und keine Stiefeltern; das Genaue steht bei der Familie.
      if (arten.size === 1 && arten.has("adoptiv")) z(2, "PEDI", "adopted");
      else if (arten.size === 1 && arten.has("pflege")) z(2, "PEDI", "foster");
      else if (p.weitereElternFamilieId && [...arten].every((a) => !a)) z(2, "PEDI", "birth");
    }
    p.familienIds.forEach((f) => verweis(1, "FAMS", kennungen.get(f)!));
  };

  const familie = (f: Familie) => {
    z(0, "FAM", undefined, kennungen.get(f.id));
    if (f.partner1Id) verweis(1, "HUSB", kennungen.get(f.partner1Id)!);
    if (f.partner2Id) verweis(1, "WIFE", kennungen.get(f.partner2Id)!);
    for (const k of alleKinderVon(baum, f)) {
      verweis(1, "CHIL", kennungen.get(k.id)!);
      if (!partnerIds(f).some((e) => k.elternArt?.[e])) continue;
      const art = (id: string) => (k.elternArt?.[id] ? ELTERNART[k.elternArt[id]] : "Natural");
      if (f.partner1Id) z(2, "_FREL", art(f.partner1Id));
      if (f.partner2Id) z(2, "_MREL", art(f.partner2Id));
    }
    f.ereignisse.forEach(ereignis);
    if (istUnverheiratet(f)) z(1, "_UNVERHEIRATET", "Y");
    feld(1, "NOTE", f.notiz);
  };

  personen.forEach(person);
  familien.forEach(familie);
  z(0, "TRLR");
  return zeilen.join("\r\n") + "\r\n";
}

/** Kennungen aus der Herkunftsdatei behalten, damit sich alte und neue Datei vergleichen lassen. */
function vergibKennungen(saetze: (readonly [Person | Familie, string])[]): Map<string, string> {
  const vergeben = new Map<string, string>();
  const belegt = new Set<string>(["@SUBM@"]);
  for (const [{ id, gedcomId }] of saetze) {
    if (gedcomId && /^@[A-Za-z0-9][^@\s]{0,19}@$/.test(gedcomId) && !belegt.has(gedcomId)) {
      vergeben.set(id, gedcomId);
      belegt.add(gedcomId);
    }
  }
  const zaehler: Record<string, number> = {};
  for (const [{ id }, vorsilbe] of saetze) {
    if (vergeben.has(id)) continue;
    let kennung: string;
    do {
      zaehler[vorsilbe] = (zaehler[vorsilbe] ?? 0) + 1;
      kennung = `@${vorsilbe}${zaehler[vorsilbe]}@`;
    } while (belegt.has(kennung));
    vergeben.set(id, kennung);
    belegt.add(kennung);
  }
  return vergeben;
}
