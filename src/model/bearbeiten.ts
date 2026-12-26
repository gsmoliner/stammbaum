import { elternVon, familienVon, nachkommenIds, partnerIds, partnerIn, vorfahrenIds } from "@/model/abfragen";
import type { Basis, Ereignis, Familie, Geschlecht, Person, Stammbaum } from "@/model/typen";

/** Alle Funktionen lassen den übergebenen Stand unverändert, damit „Rückgängig“ ihn wiederherstellen kann. */

export type Verwandtschaft = "vater" | "mutter" | "partner" | "kind";

export interface Urheber {
  von: string;
  zeit: string;
}

export function neueId(vorsilbe: "p" | "f" | "e" | "m" | "n" | "q" | "k" | "h" | "b"): string {
  // getRandomValues statt randomUUID: Letzteres fehlt außerhalb von HTTPS, etwa beim Testen am Handy.
  const zufall = crypto.getRandomValues(new Uint32Array(3));
  return `${vorsilbe}_${[...zufall].map((n) => n.toString(36)).join("")}`;
}

function neueBasis(id: string, urheber: Urheber): Basis {
  return { id, rev: 1, geaendert: urheber.zeit, geaendertVon: urheber.von };
}

function angefasst<T extends Basis>(datensatz: T, urheber: Urheber): T {
  return { ...datensatz, rev: datensatz.rev + 1, geaendert: urheber.zeit, geaendertVon: urheber.von };
}

export function neuePerson(angaben: Partial<Person> & { geschlecht: Geschlecht }, urheber: Urheber): Person {
  return {
    vorname: "",
    nachname: "",
    ereignisse: [],
    medienIds: [],
    familienIds: [],
    ...angaben,
    ...neueBasis(neueId("p"), urheber),
  };
}

/** Übernimmt geänderte Felder; ist die Person noch nicht im Baum, wird sie angelegt. */
export function speicherePerson(baum: Stammbaum, person: Person, urheber: Urheber): Stammbaum {
  const vorhanden = person.id in baum.personen;
  const neu = vorhanden ? angefasst(person, urheber) : person;
  return {
    ...baum,
    meta: { ...baum.meta, geaendert: urheber.zeit },
    personen: { ...baum.personen, [person.id]: neu },
  };
}

/** Wer darf als Vater, Mutter, Partner oder Kind gewählt werden? Verhindert Kreise und doppelte Eltern. */
export function moeglicheVerwandte(baum: Stammbaum, person: Person, art: Verwandtschaft): Person[] {
  const gesperrt = new Set([person.id]);
  const partner = familienVon(baum, person).map((f) => partnerIn(baum, f, person)?.id);
  if (art === "vater" || art === "mutter") {
    nachkommenIds(baum, person.id).forEach((id) => gesperrt.add(id));
    elternVon(baum, person).forEach((p) => gesperrt.add(p.id));
  } else if (art === "kind") {
    vorfahrenIds(baum, person.id).forEach((id) => gesperrt.add(id));
    partner.forEach((id) => id && gesperrt.add(id));
  } else {
    partner.forEach((id) => id && gesperrt.add(id));
  }
  return Object.values(baum.personen).filter((p) => {
    if (gesperrt.has(p.id)) return false;
    if (art === "vater") return p.geschlecht !== "w";
    if (art === "mutter") return p.geschlecht !== "m";
    return art !== "kind" || !p.elternFamilieId;
  });
}

export function fehlendeEltern(baum: Stammbaum, person: Person): ("vater" | "mutter")[] {
  const eltern = elternVon(baum, person);
  if (eltern.length >= 2 || person.elternNichtHier) return [];
  const da = eltern[0]?.geschlecht;
  if (da === "m") return ["mutter"];
  if (da === "w") return ["vater"];
  return ["vater", "mutter"];
}

/**
 * Verknüpft `andere` mit `person`. Bei einem Kind bestimmt `familieId`, aus welcher Partnerschaft es stammt;
 * ohne Angabe entsteht eine Familie mit nur einem bekannten Elternteil.
 */
export function verknuepfe(
  baum: Stammbaum,
  personId: string,
  andere: Person,
  art: Verwandtschaft,
  urheber: Urheber,
  familieId?: string,
): Stammbaum {
  const stand = andere.id in baum.personen ? baum : speicherePerson(baum, andere, urheber);
  const personen = { ...stand.personen };
  const familien = { ...stand.familien };
  const person = personen[personId];
  if (!person) throw new Error("Person fehlt");

  const aendere = (id: string, felder: Partial<Person>) => {
    personen[id] = { ...angefasst(personen[id]!, urheber), ...felder };
  };
  const setzeFamilie = (id: string | undefined, felder: Partial<Familie>): string => {
    const alt = id ? familien[id] : undefined;
    const basis = alt
      ? angefasst(alt, urheber)
      : { ...neueBasis(neueId("f"), urheber), kinderIds: [], ereignisse: [] };
    familien[basis.id] = { ...basis, ...felder };
    return basis.id;
  };

  if (art === "vater" || art === "mutter") {
    const alt = person.elternFamilieId ? familien[person.elternFamilieId] : undefined;
    const bisher = alt ? partnerIds(alt) : [];
    if (bisher.length >= 2) throw new Error("Es sind schon zwei Elternteile eingetragen.");
    const paar = art === "vater" ? [andere.id, bisher[0]] : [bisher[0], andere.id];
    const id = setzeFamilie(alt?.id, {
      partner1Id: paar[0],
      partner2Id: paar[1],
      kinderIds: alt?.kinderIds ?? [person.id],
    });
    aendere(andere.id, { familienIds: [...personen[andere.id]!.familienIds, id] });
    if (!alt) aendere(person.id, { elternFamilieId: id });
  } else if (art === "partner") {
    const paar = person.geschlecht === "w" ? [andere.id, person.id] : [person.id, andere.id];
    const id = setzeFamilie(undefined, { partner1Id: paar[0], partner2Id: paar[1] });
    aendere(person.id, { familienIds: [...person.familienIds, id] });
    aendere(andere.id, { familienIds: [...personen[andere.id]!.familienIds, id] });
  } else {
    if (personen[andere.id]!.elternFamilieId) throw new Error("Diese Person hat schon Eltern.");
    // Eine Familie mit unbekanntem zweitem Elternteil wiederverwenden, statt je Kind eine neue anzulegen.
    const alleinige = familienVon(stand, person).find((f) => partnerIds(f).length === 1);
    const alt = familieId ? familien[familieId] : alleinige;
    const id = setzeFamilie(alt?.id, {
      ...(alt ? {} : person.geschlecht === "w" ? { partner2Id: person.id } : { partner1Id: person.id }),
      kinderIds: nachGeburt(personen, [...(alt?.kinderIds ?? []), andere.id]),
    });
    if (!alt) aendere(person.id, { familienIds: [...person.familienIds, id] });
    aendere(andere.id, { elternFamilieId: id });
  }
  return { ...stand, personen, familien };
}

/** Trägt `andere` als Kind derselben Eltern ein, auch wenn von diesen Eltern noch niemand bekannt ist. */
export function verknuepfeGeschwister(baum: Stammbaum, personId: string, andere: Person, urheber: Urheber): Stammbaum {
  const stand = andere.id in baum.personen ? baum : speicherePerson(baum, andere, urheber);
  const person = stand.personen[personId];
  const neu = stand.personen[andere.id]!;
  if (!person) throw new Error("Person fehlt");
  if (neu.elternFamilieId) throw new Error("Diese Person hat schon Eltern.");
  const alt = person.elternFamilieId ? stand.familien[person.elternFamilieId] : undefined;
  const familie: Familie = alt
    ? { ...angefasst(alt, urheber), kinderIds: nachGeburt(stand.personen, [...alt.kinderIds, neu.id]) }
    : { ...neueBasis(neueId("f"), urheber), kinderIds: nachGeburt(stand.personen, [person.id, neu.id]), ereignisse: [] };
  const mitEltern = (p: Person) => ({ ...angefasst(p, urheber), elternFamilieId: familie.id });
  return {
    ...stand,
    personen: { ...stand.personen, [neu.id]: mitEltern(neu), ...(!alt && { [person.id]: mitEltern(person) }) },
    familien: { ...stand.familien, [familie.id]: familie },
  };
}

// Nur nach vorne reihen, wenn beide Geburtsdaten bekannt sind; sonst bleibt die Reihenfolge der Eingabe.
function nachGeburt(personen: Record<string, Person>, ids: string[]): string[] {
  const neu = ids.at(-1)!;
  const jahr = (id: string) => {
    const von = personen[id]?.ereignisse.find((e) => e.art === "geburt")?.datum?.von;
    return von && von.j * 10000 + (von.m ?? 0) * 100 + (von.t ?? 0);
  };
  const geburt = jahr(neu);
  const bisher = ids.slice(0, -1);
  const stelle = geburt === undefined ? -1 : bisher.findIndex((id) => (jahr(id) ?? -Infinity) > geburt);
  return stelle < 0 ? ids : [...bisher.slice(0, stelle), neu, ...bisher.slice(stelle)];
}

/** Nimmt jemanden aus einer Familie. Bliebe dort nur eine Person übrig, entfällt die Familie, denn sie sagt nichts mehr aus. */
function loeseAus(
  personen: Record<string, Person>,
  familien: Record<string, Familie>,
  familieId: string,
  entfernt: string[],
  urheber: Urheber,
) {
  const alt = familien[familieId];
  if (!alt) return;
  const neu = angefasst({ ...alt, kinderIds: alt.kinderIds.filter((k) => !entfernt.includes(k)) }, urheber);
  if (neu.partner1Id && entfernt.includes(neu.partner1Id)) delete neu.partner1Id;
  if (neu.partner2Id && entfernt.includes(neu.partner2Id)) delete neu.partner2Id;
  const mitglieder = [...partnerIds(neu), ...neu.kinderIds];
  const bleibt = mitglieder.length >= 2;
  if (bleibt) familien[familieId] = neu;
  else delete familien[familieId];
  for (const id of bleibt ? entfernt : [...mitglieder, ...entfernt]) {
    const p = personen[id];
    if (!p) continue;
    const rest = { ...angefasst(p, urheber), familienIds: p.familienIds.filter((f) => f !== familieId) };
    if (rest.elternFamilieId === familieId) delete rest.elternFamilieId;
    personen[id] = rest;
  }
}

export interface Familienaenderung {
  ereignisse: Ereignis[];
  notiz?: string;
  /** Kinder in der gewünschten Reihenfolge. */
  kinderIds: string[];
  /** Partner oder Kinder, die nicht zu dieser Familie gehören. */
  entfernt: string[];
}

/** Heirat, Scheidung, Notiz und Reihenfolge der Kinder; löst außerdem falsche Verknüpfungen. */
/** „Geheiratet, Näheres unbekannt“: Datum und Ort lassen sich später ergänzen. */
export function trageHeiratEin(baum: Stammbaum, familieId: string, urheber: Urheber): Stammbaum {
  const familie = baum.familien[familieId];
  if (!familie || familie.ereignisse.some((e) => e.art === "heirat")) return baum;
  const { kinderIds, notiz } = familie;
  const ereignisse = [{ id: neueId("e"), art: "heirat" as const }, ...familie.ereignisse];
  return aendereFamilie(baum, familieId, { ereignisse, notiz, kinderIds, entfernt: [] }, urheber);
}

export function aendereFamilie(baum: Stammbaum, familieId: string, neu: Familienaenderung, urheber: Urheber): Stammbaum {
  const alt = baum.familien[familieId];
  if (!alt) return baum;
  const personen = { ...baum.personen };
  // Kinder, die inzwischen dazugekommen sind, stehen nicht in der Auswahl und bleiben hinten angereiht.
  const gereiht = neu.kinderIds.filter((k) => alt.kinderIds.includes(k));
  const familien = {
    ...baum.familien,
    [familieId]: {
      ...angefasst(alt, urheber),
      ereignisse: neu.ereignisse,
      notiz: neu.notiz,
      kinderIds: [...gereiht, ...alt.kinderIds.filter((k) => !gereiht.includes(k))],
    },
  };
  if (neu.entfernt.length) loeseAus(personen, familien, familieId, neu.entfernt, urheber);
  const entfaellt = !familien[familieId];
  return {
    ...baum,
    meta: { ...baum.meta, geaendert: urheber.zeit },
    personen,
    familien,
    papierkorb: entfaellt
      ? [...baum.papierkorb, { geloescht: urheber.zeit, von: urheber.von, art: "familie", daten: alt }]
      : baum.papierkorb,
  };
}

/** Legt die Person in den Papierkorb und löst ihre Verknüpfungen. */
export function loeschePerson(baum: Stammbaum, personId: string, urheber: Urheber): Stammbaum {
  const person = baum.personen[personId];
  if (!person) return baum;
  const personen = { ...baum.personen };
  const familien = { ...baum.familien };
  delete personen[personId];

  const betroffen = [person.elternFamilieId, ...person.familienIds].filter((id): id is string => !!id);
  for (const id of betroffen) loeseAus(personen, familien, id, [personId], urheber);

  const meta = { ...baum.meta, geaendert: urheber.zeit };
  if (meta.stammpersonId === personId) delete meta.stammpersonId;
  return {
    ...baum,
    meta,
    personen,
    familien,
    // Familien mitsichern: Ohne sie ließe sich die Person nicht vollständig wiederherstellen.
    papierkorb: [
      ...baum.papierkorb,
      {
        geloescht: urheber.zeit,
        von: urheber.von,
        art: "person",
        daten: { person, familien: betroffen.map((id) => baum.familien[id]) },
      },
    ],
  };
}
