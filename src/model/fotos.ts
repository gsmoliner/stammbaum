import type { Urheber } from "@/model/bearbeiten";
import type { Basis, Datum, Dokument, Hof, Medium, Person, Stammbaum } from "@/model/typen";
import { suchePersonen } from "@/model/suche";

const angefasst = <T extends Basis>(d: T, u: Urheber): T => ({ ...d, rev: d.rev + 1, geaendert: u.zeit, geaendertVon: u.von });

/** Bild für Listen und Baum: das Hauptfoto, sonst das erste. */
export function hauptfoto(person: Person): string | undefined {
  return person.hauptfotoId ?? person.medienIds[0];
}

/** Dokumente und Fotos stehen bei den Personen in getrennten Listen, sonst gelten dieselben Regeln. */
const listeFuer = (medium: Pick<Medium, "dokument"> | undefined) => (medium?.dokument ? "dokumentIds" : "medienIds");
const idsIn = (person: Person, liste: "dokumentIds" | "medienIds") => person[liste] ?? [];

/** Wer auf einem Foto zu sehen ist oder zu wem ein Dokument gehört. */
export function personenAuf(baum: Stammbaum, medienId: string): Person[] {
  const liste = listeFuer(baum.medien[medienId]);
  return Object.values(baum.personen).filter((p) => idsIn(p, liste).includes(medienId));
}

/** Höfe, zu denen ein Foto gehört. */
export const hoefeAuf = (baum: Stammbaum, medienId: string): Hof[] => Object.values(baum.hoefe ?? {}).filter((h) => h.medienIds.includes(medienId));

/** Für den Papierkorb: was es braucht, um alles an dieselbe Stelle zurückzulegen. */
export function mitStellen(baum: Stammbaum, medium: Medium): GeloeschtesFoto {
  const liste = listeFuer(medium);
  return {
    medium,
    personen: personenAuf(baum, medium.id).map((p) => ({ id: p.id, stelle: idsIn(p, liste).indexOf(medium.id), haupt: p.hauptfotoId === medium.id })),
    ...(hoefeAuf(baum, medium.id).length > 0 && { hoefe: hoefeAuf(baum, medium.id).map((h) => ({ id: h.id, stelle: h.medienIds.indexOf(medium.id) })) }),
  };
}

export interface NeuesFoto {
  /** Kennung des Mediums; bei einem schon bekannten Fotonamen dessen Kennung. */
  id: string;
  dateiname: string;
  personId: string;
  dokument?: Dokument;
}

export function fuegeFotosHinzu(baum: Stammbaum, neue: NeuesFoto[], urheber: Urheber): Stammbaum {
  const personen = { ...baum.personen };
  const medien = { ...baum.medien };
  for (const { id, dateiname, personId, dokument } of neue) {
    const person = personen[personId];
    if (!person) continue;
    if (!medien[id]) {
      medien[id] = { id, dateiname, ...(dokument && { dokument }), rev: 1, geaendert: urheber.zeit, geaendertVon: urheber.von };
    }
    const liste = listeFuer(medien[id]);
    if (idsIn(person, liste).includes(id)) continue;
    personen[personId] = { ...angefasst(person, urheber), [liste]: [...idsIn(person, liste), id] };
  }
  return { ...baum, meta: { ...baum.meta, geaendert: urheber.zeit }, personen, medien };
}

export interface Fotoangaben {
  titel?: string;
  datum?: Datum;
  /** Wer auf dem Foto zu sehen ist. */
  personIds: string[];
  /** Bei diesen Personen ist es das Hauptfoto. */
  hauptfotoVon: string[];
  /** Nur bei Dokumenten. */
  dokument?: Dokument;
}

export function aendereFoto(baum: Stammbaum, id: string, neu: Fotoangaben, urheber: Urheber): Stammbaum {
  const alt = baum.medien[id];
  if (!alt) return baum;
  const medium: Medium = { ...angefasst(alt, urheber), titel: neu.titel, datum: neu.datum, ...(neu.dokument && { dokument: neu.dokument }) };
  const liste = listeFuer(alt);
  const personen = { ...baum.personen };
  for (const p of Object.values(baum.personen)) {
    const soll = neu.personIds.includes(p.id);
    const haupt = soll && neu.hauptfotoVon.includes(p.id);
    const wechsel = haupt !== (p.hauptfotoId === id);
    const ist = idsIn(p, liste).includes(id);
    if (soll === ist && !wechsel) continue;
    const person = { ...angefasst(p, urheber) };
    if (soll !== ist) person[liste] = soll ? [...idsIn(p, liste), id] : idsIn(p, liste).filter((m) => m !== id);
    if (haupt) person.hauptfotoId = id;
    else if (p.hauptfotoId === id) delete person.hauptfotoId;
    personen[p.id] = person;
  }
  return {
    ...baum,
    meta: { ...baum.meta, geaendert: urheber.zeit },
    medien: { ...baum.medien, [id]: medium },
    personen,
  };
}

export interface GeloeschtesFoto {
  medium: Medium;
  personen: { id: string; stelle: number; haupt: boolean }[];
  hoefe?: { id: string; stelle: number }[];
}

export function loescheFoto(baum: Stammbaum, id: string, urheber: Urheber): Stammbaum {
  const medium = baum.medien[id];
  if (!medium) return baum;
  const daten = mitStellen(baum, medium);
  const ohne = aendereFoto(baum, id, { titel: medium.titel, datum: medium.datum, personIds: [], hauptfotoVon: [] }, urheber);
  const medien = { ...baum.medien };
  delete medien[id];
  const hoefe = { ...baum.hoefe };
  for (const h of hoefeAuf(baum, id)) hoefe[h.id] = { ...angefasst(h, urheber), medienIds: h.medienIds.filter((m) => m !== id) };
  return {
    ...ohne,
    ...(baum.hoefe && { hoefe }),
    medien,
    papierkorb: [...baum.papierkorb, { geloescht: urheber.zeit, von: urheber.von, art: "medium", daten }],
  };
}

/** Teil von `stelleWiederHer`: setzt ein gelöschtes Foto bei allen Personen wieder ein, die es noch gibt. */
export function holeFotoZurueck(baum: Stammbaum, { medium, personen: frueher, hoefe: anHoefen = [] }: GeloeschtesFoto, urheber: Urheber): Stammbaum {
  const personen = { ...baum.personen };
  const liste = listeFuer(medium);
  for (const { id, stelle, haupt } of frueher) {
    const p = personen[id];
    if (!p || idsIn(p, liste).includes(medium.id)) continue;
    const ids = idsIn(p, liste);
    personen[id] = { ...angefasst(p, urheber), [liste]: [...ids.slice(0, stelle), medium.id, ...ids.slice(stelle)], ...(haupt && !p.hauptfotoId && { hauptfotoId: medium.id }) };
  }
  const hoefe = { ...baum.hoefe };
  for (const { id, stelle } of anHoefen) {
    const h = hoefe[id];
    if (h && !h.medienIds.includes(medium.id)) hoefe[id] = { ...angefasst(h, urheber), medienIds: h.medienIds.toSpliced(stelle, 0, medium.id) };
  }
  return { ...baum, ...(baum.hoefe && { hoefe }), personen, medien: { ...baum.medien, [medium.id]: angefasst(medium, urheber) } };
}

const ohneEndung = (name: string) => name.replace(/\.[a-z]{3,4}$/, "");
const gleichNamig = (name: string) => name.normalize("NFC").trim().toLowerCase();

export type Zuordnung =
  /** Der Fotoname steht im Stammbaum, die Person ist damit bekannt. */
  | { art: "bekannt"; medienId: string; personIds: string[] }
  /** Zu diesem Fotonamen gibt es schon ein Bild. */
  | { art: "vorhanden"; medienId: string; personIds: string[] }
  /** Kein eindeutiger Fotoname; allenfalls klingt der Name nach jemandem. */
  | { art: "offen"; vorschlag?: string };

/** Zu wem gehört eine Bilddatei? Verglichen wird mit den Fotonamen aus WinAhnen, sonst mit den Personennamen. */
export function ordneZu(baum: Stammbaum, dateiname: string, hatBild: (medienId: string) => boolean): Zuordnung {
  const name = gleichNamig(dateiname);
  const medien = Object.values(baum.medien).filter((m) => !m.dokument);
  const genau = medien.filter((m) => gleichNamig(m.dateiname) === name);
  const aehnlich = medien.filter((m) => ohneEndung(gleichNamig(m.dateiname)) === ohneEndung(name));
  const treffer = genau.length ? genau : aehnlich;
  if (treffer.length === 1) {
    const id = treffer[0]!.id;
    const personIds = personenAuf(baum, id).map((p) => p.id);
    if (hatBild(id)) return { art: "vorhanden", medienId: id, personIds };
    if (personIds.length) return { art: "bekannt", medienId: id, personIds };
  }
  // Nur vollständige Namensteile vergleichen; Kameranamen wie „IMG_1234“ ergeben damit keinen Vorschlag.
  const woerter = ohneEndung(dateiname).replace(/[^\p{L}]+/gu, " ").trim();
  const gefunden = woerter.split(" ").length >= 2 ? suchePersonen(baum, woerter, 2) : [];
  return { art: "offen", ...(gefunden.length === 1 && { vorschlag: gefunden[0]!.id }) };
}

/**
 * Nach erneutem Einlesen haben alle Medien neue Kennungen. Gleichnamige Fotos behalten hier die alte, sonst fände
 * die App ihre Bilder nicht wieder.
 */
export function behalteFotos(neu: Stammbaum, alt: Stammbaum): Stammbaum {
  const eindeutig = (baum: Stammbaum) => {
    const nachName = new Map<string, string | undefined>();
    for (const m of Object.values(baum.medien)) {
      const name = gleichNamig(m.dateiname);
      nachName.set(name, nachName.has(name) ? undefined : m.id);
    }
    return nachName;
  };
  const alte = eindeutig(alt);
  const ersatz = new Map([...eindeutig(neu)].flatMap(([name, id]) => {
    const alteId = alte.get(name);
    return id && alteId ? [[id, alteId] as const] : [];
  }));
  if (!ersatz.size) return neu;
  const um = (id: string) => ersatz.get(id) ?? id;
  return {
    ...neu,
    medien: Object.fromEntries(Object.values(neu.medien).map((m) => [um(m.id), { ...m, id: um(m.id) }])),
    personen: Object.fromEntries(
      Object.entries(neu.personen).map(([id, p]) => [
        id,
        { ...p, medienIds: p.medienIds.map(um), ...(p.hauptfotoId && { hauptfotoId: um(p.hauptfotoId) }) },
      ]),
    ),
  };
}
