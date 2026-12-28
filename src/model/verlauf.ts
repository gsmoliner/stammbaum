import { EREIGNIS_NAMEN, kurzName, partnerIds, vollerName } from "@/model/abfragen";
import { elternangaben, type Urheber } from "@/model/bearbeiten";
import { zeigeDatum } from "@/model/datum";
import { mitStellen, personenAuf } from "@/model/fotos";
import { namenstext } from "@/model/namen";
import type { Basis, Besitzer, Ereignis, Namensaenderung, Familie, Hof, Person, Rueckweg, Stammbaum, VerlaufEintrag } from "@/model/typen";

/**
 * Änderungsverlauf. Zu jeder Änderung steht, was vorher da war; damit lässt sich jeder frühere Stand wiederherstellen,
 * ohne ihn als Ganzes aufzuheben. Orte (nur Lagen) und ausgeblendete Hinweise gehören nicht dazu.
 */
const TEILE = ["personen", "familien", "medien", "hoefe"] as const;
export const VERWALTUNG = new Set(["id", "rev", "geaendert", "geaendertVon"]);
/** Zeichen für alle Rückwege zusammen; der Verlauf wird bei jedem Speichern mit hochgeladen. */
const HOECHSTENS = 400_000;
const DETAILS = 12;

type Felder = Record<string, unknown>;
// Formulare liefern dieselben Angaben oft in anderer Reihenfolge; das ist keine Änderung.
const geordnet = (_: string, wert: unknown) =>
  wert && typeof wert === "object" && !Array.isArray(wert) ? Object.fromEntries(Object.entries(wert).sort(([a], [b]) => (a < b ? -1 : 1))) : wert;
export const gleich = (a: unknown, b: unknown) => a === b || JSON.stringify(a, geordnet) === JSON.stringify(b, geordnet);

/** Was `alt` ausmachte: null, wenn es den Datensatz nicht gab; `undefined`, wenn sich nichts geändert hat. */
function frueher(alt: Basis | undefined, neu: Basis | undefined): Felder | null | undefined {
  if (alt === neu) return undefined;
  if (!alt) return null;
  if (!neu) return { ...alt };
  const [a, n] = [alt, neu] as unknown as [Felder, Felder];
  const anders = [...new Set([...Object.keys(a), ...Object.keys(n)])].filter((f) => !VERWALTUNG.has(f) && !gleich(a[f], n[f]));
  return anders.length ? Object.fromEntries(anders.map((f) => [f, a[f] ?? null])) : undefined;
}

function rueckweg(vorher: Stammbaum, nachher: Stammbaum): Rueckweg | undefined {
  const weg: Rueckweg = {};
  for (const teil of TEILE) {
    const [alt, neu]: Record<string, Basis>[] = [vorher[teil] ?? {}, nachher[teil] ?? {}];
    if (alt === neu) continue;
    const eintraege = [...new Set([...Object.keys(alt!), ...Object.keys(neu!)])].flatMap((id) => {
      const felder = frueher(alt![id], neu![id]);
      return felder === undefined ? [] : [[id, felder] as const];
    });
    if (eintraege.length) weg[teil] = Object.fromEntries(eintraege);
  }
  for (const f of ["titel", "stammpersonId"] as const) {
    if (vorher.meta[f] !== nachher.meta[f]) weg.meta = { ...weg.meta, [f]: vorher.meta[f] ?? null };
  }
  return Object.keys(weg).length ? weg : undefined;
}

/** Schreibt mit, was sich zwischen den beiden Ständen geändert hat. */
export function protokolliere(vorher: Stammbaum, nachher: Stammbaum, urheber: Urheber, text: string): Stammbaum {
  const zurueck = rueckweg(vorher, nachher);
  if (!zurueck) return nachher.verlauf === vorher.verlauf ? nachher : { ...nachher, verlauf: vorher.verlauf };
  const details = beschreibe(vorher, nachher, zurueck);
  const geloescht = Object.keys(zurueck.medien ?? {}).filter((id) => !nachher.medien[id]);
  const eintrag: VerlaufEintrag = {
    zeit: urheber.zeit,
    von: urheber.von,
    text: text === "Gespeichert" ? (benenne(vorher, nachher, zurueck) ?? text) : text,
    personen: betroffene(vorher, nachher, zurueck),
    ...(details.length && { details }),
    ...(geloescht.length && { geloescht }),
    zurueck,
  };
  return { ...nachher, verlauf: kuerze([...vorher.verlauf, eintrag]) };
}

/** Der jüngste Teil behält seine Rückwege. Fehlt einer, führt an ihm auch von älteren kein Weg mehr vorbei. */
function kuerze(verlauf: VerlaufEintrag[]): VerlaufEintrag[] {
  let zeichen = 0;
  return verlauf
    .toReversed()
    .map((e) => {
      zeichen += e.zurueck ? JSON.stringify(e.zurueck).length : Infinity;
      if (zeichen <= HOECHSTENS || !e.zurueck) return e;
      const ohne = { ...e };
      delete ohne.zurueck;
      return ohne;
    })
    .reverse();
}

const nurVerknuepft = (felder: Felder | null) => !!felder && Object.keys(felder).every((f) => f === "familienIds" || f === "elternFamilieId");

function betroffene(vorher: Stammbaum, nachher: Stammbaum, weg: Rueckweg): string[] {
  const ids = new Set(Object.keys(weg.personen ?? {}));
  for (const id of Object.keys(weg.familien ?? {})) partnerIds((nachher.familien[id] ?? vorher.familien[id])!).forEach((p) => ids.add(p));
  for (const id of Object.keys(weg.medien ?? {})) personenAuf(nachher, id).forEach((p) => ids.add(p.id));
  return [...ids];
}

function benenne(vorher: Stammbaum, nachher: Stammbaum, weg: Rueckweg): string | undefined {
  const person = Object.entries(weg.personen ?? {}).find(([, felder]) => !nurVerknuepft(felder))?.[0];
  if (person) return `${vollerName((nachher.personen[person] ?? vorher.personen[person])!)} geändert`;
  const [familie] = Object.keys(weg.familien ?? {});
  if (familie) {
    const paar = partnerIds((nachher.familien[familie] ?? vorher.familien[familie])!).flatMap((id) => nachher.personen[id] ?? []);
    return `Familie von ${paar.map(kurzName).join(" und ") || "Unbekannt"} geändert`;
  }
  const medium = nachher.medien[Object.keys(weg.medien ?? {})[0] ?? ""];
  return medium && `${medium.dokument ? "Dokument" : "Foto"} ${medium.titel ?? medium.dateiname} geändert`;
}

export const FELDER: Record<string, string> = {
  vorname: "Vorname",
  nachname: "Nachname",
  vulgoname: "Vulgoname",
  rufname: "Rufname",
  weitereNamen: "Weitere Namen",
  titel: "Titel",
  beruf: "Beruf",
  berufVon: "Beruf von",
  berufBis: "Beruf bis",
  hobby: "Hobby",
  ausbildung: "Ausbildung",
  religion: "Religion",
};
// Bei diesen sagt der Wert nichts oder er ist zu lang.
export const NUR_NAME: Record<string, string> = {
  geschlecht: "Geschlecht",
  notiz: "Lebensgeschichte",
  medienIds: "Fotos",
  dokumentIds: "Dokumente",
  hauptfotoId: "Hauptfoto",
  vertraulich: "Vertrauliche Notiz",
  vermoegen: "Vermögen",
  verborgen: "Sichtbarkeit für Gäste",
  kinderIds: "Kinder",
  unverheiratet: "Nicht verheiratet",
  namen: "Namensänderungen",
  kirchenbuch: "Kirchenbuch",
  weitereElternFamilieId: "Weitere Eltern",
  elternArt: "Leiblich, adoptiv, Stief- oder Pflegeeltern",
};

const vonNach = (name: string, alt: string, neu: string) => (alt === neu ? name : `${name}: ${alt || "leer"} → ${neu || "leer"}`);

/** „Geburt: 1852 → um 1853 · Musterdorf“, solange es nur um eine Person oder Familie geht. */
function beschreibe(vorher: Stammbaum, nachher: Stammbaum, weg: Rueckweg): string[] {
  const personen = Object.entries(weg.personen ?? {}).filter(([, f]) => !nurVerknuepft(f));
  if (!personen.length && !weg.familien && weg.hoefe) return hofdetails(vorher, nachher, weg.hoefe);
  const alle = personen.length ? personen : Object.entries(weg.familien ?? {});
  const [id, felder] = alle[0] ?? [];
  if (!id || !felder || alle.length > 1) return [];
  const alt = (vorher.personen[id] ?? vorher.familien[id]) as unknown as Felder;
  const neu = (nachher.personen[id] ?? nachher.familien[id]) as unknown as Felder | undefined;
  if (!neu) return [];
  const text = (wert: unknown) => (Array.isArray(wert) ? wert.join(", ") : typeof wert === "string" ? wert : "");
  return Object.keys(felder)
    .flatMap((f) => {
      if (f === "ereignisse") return ereignisse(alt[f] as Ereignis[], neu[f] as Ereignis[]);
      if (f === "namen") return namen(alt[f] as Namensaenderung[] | undefined, neu[f] as Namensaenderung[] | undefined);
      if (FELDER[f]) return vonNach(FELDER[f], text(alt[f]), text(neu[f]));
      if (f === "notiz" && id in nachher.familien) return "Notiz";
      return NUR_NAME[f] ?? [];
    })
    .slice(0, DETAILS);
}

const HOFFELDER: Record<string, string> = { name: "Hofname", lage: "Lage", art: "Art", besitz: "Besitz" };

function hofdetails(vorher: Stammbaum, nachher: Stammbaum, weg: NonNullable<Rueckweg["hoefe"]>): string[] {
  const [id, felder] = Object.entries(weg)[0]!;
  const [alt, neu] = [vorher.hoefe?.[id], nachher.hoefe?.[id]];
  if (!neu) return [];
  const besitzer = (h: Hof | undefined) => h?.besitzer ?? [];
  const anders = [...new Set([...besitzer(alt), ...besitzer(neu)].map((b) => b.id))].flatMap((b) => {
    const [a, n] = [alt, neu].map((h) => besitzer(h).find((x) => x.id === b));
    return gleich(a, n) ? [] : [vonNach("Besitzer", besitzertext(a), besitzertext(n))];
  });
  const texte = Object.keys(felder ?? {}).flatMap((f) => (HOFFELDER[f] ? vonNach(HOFFELDER[f], String((alt as unknown as Felder)?.[f] ?? ""), String((neu as unknown as Felder)[f] ?? "")) : []));
  return [...texte, ...anders].slice(0, DETAILS);
}

/** „Karl Muster, 1905 – 1930, an den Sohn“ */
export function besitzertext(b: Besitzer | undefined): string {
  if (!b) return "";
  const jahre = [b.von && zeigeDatum(b.von), b.bis && zeigeDatum(b.bis)];
  return [b.name, jahre.some(Boolean) && jahre.map((j) => j || "?").join(" – "), b.wie, b.vermutet && "vermutet"].filter(Boolean).join(", ");
}

function namen(alt: Namensaenderung[] = [], neu: Namensaenderung[] = []): string[] {
  const ids = new Set([...alt, ...neu].map((n) => n.id));
  return [...ids].flatMap((id) => {
    const [a, n] = [alt, neu].map((liste) => liste.find((x) => x.id === id));
    return gleich(a, n) ? [] : [vonNach("Namensänderung", namenstext(a), namenstext(n))];
  });
}

function ereignisse(alt: Ereignis[], neu: Ereignis[]): string[] {
  const kurz = (e: Ereignis | undefined) => [e?.datum && zeigeDatum(e.datum), e?.ort].filter(Boolean).join(" · ");
  const ids = new Set([...alt, ...neu].map((e) => e.id));
  return [...ids].flatMap((id) => {
    const [a, n] = [alt, neu].map((liste) => liste.find((e) => e.id === id));
    if (gleich(a, n)) return [];
    const name = EREIGNIS_NAMEN[(n ?? a)!.art];
    if (!n) return [`${name} entfernt${kurz(a) && ` (${kurz(a)})`}`];
    return [vonNach(name, kurz(a), kurz(n))];
  });
}

/** Ob sich der Stand gleich nach dem Eintrag `stelle` wiederherstellen lässt; -1 ist der vor allen Einträgen. */
export const erreichbar = (verlauf: VerlaufEintrag[], stelle: number) =>
  stelle < verlauf.length - 1 && verlauf.slice(stelle + 1).every((e) => e.zurueck);

const familienUm = (p: Person) => [p.elternFamilieId, p.weitereElternFamilieId, ...p.familienIds].filter((id): id is string => !!id);

/** Nimmt alles nach dem Eintrag `stelle` zurück. Was dabei wegfällt, liegt danach im Papierkorb. */
export function zurueckZu(baum: Stammbaum, stelle: number, urheber: Urheber): Stammbaum {
  if (!erreichbar(baum.verlauf, stelle)) return baum;
  const teile: Record<(typeof TEILE)[number], Record<string, Felder>> = {
    personen: { ...baum.personen } as unknown as Record<string, Felder>,
    familien: { ...baum.familien } as unknown as Record<string, Felder>,
    medien: { ...baum.medien } as unknown as Record<string, Felder>,
    hoefe: { ...baum.hoefe } as unknown as Record<string, Felder>,
  };
  const meta: Felder = { ...baum.meta, geaendert: urheber.zeit };
  const setze = (ziel: Felder, felder: Felder) => {
    for (const [f, wert] of Object.entries(felder)) {
      if (wert === null) delete ziel[f];
      else ziel[f] = wert;
    }
  };
  for (const { zurueck } of baum.verlauf.slice(stelle + 1).reverse()) {
    if (zurueck!.meta) setze(meta, zurueck!.meta);
    for (const teil of TEILE) {
      for (const [id, felder] of Object.entries(zurueck![teil] ?? {})) {
        if (!felder) delete teile[teil][id];
        else setze((teile[teil][id] = { ...teile[teil][id] }), felder);
      }
    }
  }
  for (const teil of TEILE) {
    for (const [id, d] of Object.entries(teile[teil])) {
      const jetzt = baum[teil]?.[id];
      if ((d as unknown) === jetzt) continue;
      const rev = Math.max(jetzt?.rev ?? 0, d.rev as number) + 1;
      teile[teil][id] = frueher(jetzt, d as unknown as Basis) === undefined ? (jetzt as unknown as Felder) : { ...d, rev, geaendert: urheber.zeit, geaendertVon: urheber.von };
    }
  }
  const { personen, familien, medien, hoefe } = teile as unknown as Required<Pick<Stammbaum, (typeof TEILE)[number]>>;
  const eintrag = { geloescht: urheber.zeit, von: urheber.von };
  const daIn = (art: string, daten: unknown) => {
    if (art === "person") return (daten as { person: Person }).person.id in personen;
    if (art === "familie") return (daten as Familie).id in familien;
    if (art === "hof") return (daten as Hof).id in hoefe;
    return (daten as { medium: Basis }).medium.id in medien;
  };
  return {
    ...baum,
    meta: meta as unknown as Stammbaum["meta"],
    personen,
    familien,
    medien,
    ...((baum.hoefe || Object.keys(hoefe).length > 0) && { hoefe }),
    papierkorb: [
      ...baum.papierkorb.filter((e) => !daIn(e.art, e.daten)),
      ...Object.values(baum.personen).filter((p) => !(p.id in personen)).map((person) => ({
        ...eintrag,
        art: "person" as const,
        daten: { person, familien: familienUm(person).map((id) => baum.familien[id]).filter(Boolean) },
        ...elternangaben(baum, ...familienUm(person)),
      })),
      ...Object.values(baum.medien).filter((m) => !(m.id in medien)).map((medium) => ({
        ...eintrag,
        art: "medium" as const,
        daten: mitStellen(baum, medium),
      })),
      ...Object.values(baum.hoefe ?? {}).filter((h) => !(h.id in hoefe)).map((daten) => ({ ...eintrag, art: "hof" as const, daten })),
    ],
  };
}
