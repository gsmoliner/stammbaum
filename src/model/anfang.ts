import { elternVon, familienVon, geschwisterVon, kinderVon, kurzName, partnerIn } from "@/model/abfragen";
import { fehlendeEltern, neueId, neuePerson, verknuepfe, verknuepfeGeschwister, type Urheber, type Verwandtschaft } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { elternwort, geschwisterwort, kindwort } from "@/model/elternart";
import type { Ereignis, Familie, Geschlecht, Person, Stammbaum } from "@/model/typen";

/** Geführter Anfang eines neuen Stammbaums: von sich selbst über Partner und Kinder zu den Großeltern. */
export const SCHRITTE = [
  { id: "du", name: "Du" },
  { id: "familie", name: "Partner und Kinder" },
  { id: "eltern", name: "Eltern" },
  { id: "geschwister", name: "Geschwister" },
  { id: "grosseltern", name: "Großeltern" },
] as const;
export type Schritt = (typeof SCHRITTE)[number]["id"];

/** Jemand, den man in einem Schritt eintragen kann. */
export interface Platz {
  schluessel: string;
  /** „Mutter“, „Kind“ … */
  wer: string;
  /** Unterscheidet gleiche Wörter: „Mutter von Anna“. */
  dazu?: string;
  personId: string;
  art: Verwandtschaft | "geschwister";
  /** Fehlt, wenn danach zu fragen ist. */
  geschlecht?: Geschlecht;
  nachname: string;
  /** Auch nach dem Todestag fragen. */
  mitTod?: true;
}

export interface Entwurf {
  vorname?: string;
  /** Fehlt, solange der vorgeschlagene Name dasteht. */
  nachname?: string;
  geschlecht?: Geschlecht;
  geburt?: string;
  tod?: string;
  /** Beim Kind: aus welcher Partnerschaft; leer heißt unbekannt, ohne Angabe gilt die letzte. */
  familieId?: string;
  /** Beim Partner: gehört nicht zu den Kindern, die schon da sind. */
  nichtElternteil?: true;
}

/** Partnerschaften, aus denen ein Kind stammen kann. */
export const partnerschaften = (baum: Stammbaum, person: Person) =>
  familienVon(baum, person).flatMap((familie) => {
    const partner = partnerIn(baum, familie, person);
    return partner ? [{ familie, partner }] : [];
  });

/** Kinder, bei denen der andere Elternteil noch fehlt. */
export function kinderOhnePartner(baum: Stammbaum, person: Person): { familie: Familie; kinder: Person[] } | undefined {
  for (const familie of familienVon(baum, person)) {
    const kinder = kinderVon(baum, familie);
    if (kinder.length && !partnerIn(baum, familie, person)) return { familie, kinder };
  }
  return undefined;
}

const familieFuerKind = (baum: Stammbaum, person: Person, { familieId }: Entwurf) =>
  familieId === undefined ? partnerschaften(baum, person).at(-1) : partnerschaften(baum, person).find((p) => p.familie.id === familieId);

export function plaetze(baum: Stammbaum, ich: Person, schritt: Schritt, entwuerfe: Record<string, Entwurf> = {}): Platz[] {
  const elternteil = (von: Person, art: "vater" | "mutter", wort: string, dazu?: string): Platz => ({
    schluessel: `${art} ${von.id}`,
    wer: wort,
    ...(dazu && { dazu }),
    personId: von.id,
    art,
    geschlecht: art === "vater" ? "m" : "w",
    // Eingetragen wird der Geburtsname, und der der Mutter ist meist ein anderer.
    nachname: art === "vater" ? von.nachname : "",
    mitTod: true,
  });
  switch (schritt) {
    case "du":
      return [];
    case "familie": {
      const kind = `kind ${ich.id}`;
      const partner = familieFuerKind(baum, ich, entwuerfe[kind] ?? {})?.partner;
      return [
        { schluessel: `partner ${ich.id}`, wer: partnerschaften(baum, ich).length ? "Weitere/r Partner/in" : "Partner/in", personId: ich.id, art: "partner", nachname: "" },
        { schluessel: kind, wer: "Kind", personId: ich.id, art: "kind", nachname: (ich.geschlecht !== "m" && partner?.geschlecht === "m" ? partner : ich).nachname },
      ];
    }
    case "eltern":
      return fehlendeEltern(baum, ich).map((art) => elternteil(ich, art, art === "vater" ? "Vater" : "Mutter"));
    case "geschwister":
      return [{ schluessel: `geschwister ${ich.id}`, wer: "Bruder oder Schwester", personId: ich.id, art: "geschwister", nachname: ich.nachname }];
    case "grosseltern":
      return elternVon(baum, ich).flatMap((e) =>
        fehlendeEltern(baum, e).map((art) => elternteil(e, art, art === "vater" ? "Großvater" : "Großmutter", `${art === "vater" ? "Vater" : "Mutter"} von ${e.vorname || kurzName(e)}`)),
      );
  }
}

/** Wer in einem Schritt schon dasteht. */
export function eingetragen(baum: Stammbaum, ich: Person, schritt: Schritt): { person: Person; wort: string }[] {
  switch (schritt) {
    case "du":
      return [{ person: ich, wort: "" }];
    case "familie":
      return familienVon(baum, ich).flatMap((f) => {
        const partner = partnerIn(baum, f, ich);
        const wort = { m: "Partner", w: "Partnerin", u: "Partner/in" }[partner?.geschlecht ?? "u"];
        return [...(partner ? [{ person: partner, wort }] : []), ...kinderVon(baum, f).map((person) => ({ person, wort: kindwort(person, ich) }))];
      });
    case "eltern":
      return elternVon(baum, ich).map((person) => ({ person, wort: elternwort(ich, person) }));
    case "geschwister":
      return geschwisterVon(baum, ich).map((g) => ({ person: g.person, wort: geschwisterwort(g) }));
    case "grosseltern":
      return elternVon(baum, ich).flatMap((e) => elternVon(baum, e).map((person) => ({ person, wort: `${elternwort(e, person)} von ${e.vorname || kurzName(e)}` })));
  }
}

const gefuellt = (text: string | undefined) => !!text?.trim();
/** Ob jemand etwas eingegeben hat; der vorgeschlagene Nachname allein zählt nicht. */
export const begonnen = (e: Entwurf | undefined) => !!e && [e.vorname, e.nachname, e.geburt, e.tod].some(gefuellt);
export const hatNamen = (platz: Pick<Platz, "nachname">, e: Entwurf) => gefuellt(e.vorname) || gefuellt(e.nachname ?? platz.nachname);

export function personAus(platz: Pick<Platz, "nachname" | "geschlecht">, e: Entwurf, urheber: Urheber): Person {
  const ereignisse = ([["geburt", e.geburt], ["tod", e.tod]] as const).flatMap(([art, text]): Ereignis[] => {
    const datum = leseDatum(text ?? "");
    return datum ? [{ id: neueId("e"), art, datum }] : [];
  });
  return neuePerson(
    { vorname: e.vorname?.trim() ?? "", nachname: (e.nachname ?? platz.nachname).trim(), geschlecht: platz.geschlecht ?? e.geschlecht ?? "u", ereignisse },
    urheber,
  );
}

export function trageEin(baum: Stammbaum, platz: Platz, entwurf: Entwurf, neu: Person, urheber: Urheber): Stammbaum {
  const { personId, art } = platz;
  const person = baum.personen[personId];
  if (!person) return baum;
  if (art === "geschwister") return verknuepfeGeschwister(baum, personId, neu, urheber);
  if (art === "kind") return verknuepfe(baum, personId, neu, art, urheber, familieFuerKind(baum, person, entwurf)?.familie.id);
  const offen = art === "partner" && !entwurf.nichtElternteil ? kinderOhnePartner(baum, person) : undefined;
  if (!offen) return verknuepfe(baum, personId, neu, art, urheber);
  // Kinder waren zuerst da: Der Partner kommt in ihre Familie, sonst stünden sie bei nur einem Elternteil.
  const rolle = neu.geschlecht === "m" || (neu.geschlecht === "u" && person.geschlecht === "w") ? "vater" : "mutter";
  return verknuepfe(baum, offen.kinder[0]!.id, neu, rolle, urheber);
}

/** „Erste Schritte“, soweit sich am Stammbaum ablesen lässt, dass sie getan sind. */
export function getaneSchritte(baum: Stammbaum, ich: Person | undefined): ReadonlySet<string> {
  const eltern = ich ? elternVon(baum, ich) : [];
  const medien = Object.values(baum.medien);
  return new Set(
    Object.entries({
      eltern: eltern.length > 0,
      grosseltern: eltern.some((e) => elternVon(baum, e).length > 0),
      geschwister: !!ich && (geschwisterVon(baum, ich).length > 0 || familienVon(baum, ich).some((f) => f.kinderIds.length > 0)),
      foto: medien.some((m) => !m.dokument),
      dokument: medien.some((m) => m.dokument),
      geschichte: Object.values(baum.personen).some((p) => p.notiz),
    }).flatMap(([id, getan]) => (getan ? [id] : [])),
  );
}
