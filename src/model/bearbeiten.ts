import { alleElternVon, elternVon, familienVon, nachkommenIds, partnerIds, partnerIn, vorfahrenIds, weitereKinderVon } from "@/model/abfragen";
import { vereinteEreignisse } from "@/model/doppeltepaare";
import { raeumeElternart } from "@/model/elternart";
import { ergaebeKreis, KREIS } from "@/model/kreise";
import type { Basis, Elternart, Ereignis, Familie, Geschlecht, PapierkorbEintrag, Person, Stammbaum } from "@/model/typen";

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

/** Alle Kinder einer Familie, auch die, bei denen sie das zweite Elternpaar ist. */
const kinderIdsVon = (baum: Stammbaum, familie: Familie) => [...familie.kinderIds, ...weitereKinderVon(baum, familie).map((k) => k.id)];

/**
 * Wer darf als Vater, Mutter, Partner oder Kind gewählt werden? Verhindert Kreise und doppelte Eltern. `anderer`: der
 * zweite Elternteil eines Kindes, denn auch dessen Vorfahren kommen als Kind nicht in Frage.
 */
export function moeglicheVerwandte(baum: Stammbaum, person: Person, art: Verwandtschaft, anderer?: Person): Person[] {
  const gesperrt = new Set([person.id]);
  const partner = familienVon(baum, person).map((f) => partnerIn(baum, f, person)?.id);
  if (art === "vater" || art === "mutter") {
    // Ein neuer Elternteil gilt auch für die Geschwister, also scheiden sie und ihre Nachkommen ebenso aus.
    const familie = baum.familien[person.elternFamilieId ?? ""];
    for (const k of [person.id, ...(familie ? kinderIdsVon(baum, familie) : [])]) {
      gesperrt.add(k);
      nachkommenIds(baum, k).forEach((id) => gesperrt.add(id));
    }
    alleElternVon(baum, person).forEach((p) => gesperrt.add(p.id));
  } else if (art === "kind") {
    for (const elternteil of [person, ...(anderer ? [anderer] : [])]) {
      gesperrt.add(elternteil.id);
      vorfahrenIds(baum, elternteil.id).forEach((id) => gesperrt.add(id));
    }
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

/** Kinder mit genau einem eingetragenen Elternteil, bei denen `person` der zweite sein kann. */
export function kinderMitPlatz(baum: Stammbaum, person: Person): Person[] {
  const gesperrt = new Set([person.id, ...vorfahrenIds(baum, person.id), ...familienVon(baum, person).flatMap((f) => partnerIn(baum, f, person)?.id ?? [])]);
  // `person` käme zur ganzen Familie dazu, auch zu den Geschwistern.
  const geht = (f: Familie | undefined) => !!f && !kinderIdsVon(baum, f).some((id) => gesperrt.has(id));
  return Object.values(baum.personen).filter((k) => geht(baum.familien[k.elternFamilieId ?? ""]) && !alleElternVon(baum, k).includes(person) && !!alsZweiterElternteil(baum, k, person));
}

/** Als was `person` beim Kind noch dazukäme, und neben wem. */
export function alsZweiterElternteil(baum: Stammbaum, kind: Person, person: Person): { rolle: "vater" | "mutter"; neben: Person } | undefined {
  const [neben, ...rest] = elternVon(baum, kind);
  if (!neben || rest.length) return undefined;
  const rolle = fehlendeEltern(baum, kind).find((r) => person.geschlecht === "u" || r === (person.geschlecht === "m" ? "vater" : "mutter"));
  return rolle && { rolle, neben };
}

export function fehlendeEltern(baum: Stammbaum, person: Person): ("vater" | "mutter")[] {
  const eltern = elternVon(baum, person);
  if (eltern.length >= 2 || person.elternNichtHier) return [];
  const da = eltern[0]?.geschlecht;
  if (da === "m") return ["mutter"];
  if (da === "w") return ["vater"];
  return ["vater", "mutter"];
}

/** Statt einer `familieId`: Das Kind kommt mit diesem Elternteil allein in eine eigene Familie. */
export const EIGENE_FAMILIE = "eigene";

/**
 * Verknüpft `andere` mit `person`. Bei einem Kind bestimmt `familieId`, aus welcher Partnerschaft es stammt; ohne Angabe
 * kommt es in die Familie mit nur einem bekannten Elternteil. Mit `EIGENE_FAMILIE` entsteht immer eine neue: Kinder
 * verschiedener Mütter in einer Familie bekämen sonst später stillschweigend dieselbe.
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
    if (ergaebeKreis(stand, [andere.id], alt ? kinderIdsVon(stand, alt) : [person.id])) throw new Error(KREIS);
    // Sind die beiden schon ein Paar, kommen die Kinder dorthin. Sonst stünde dasselbe Paar zweimal da, einmal ohne Heirat.
    const paarfamilie = alt && bisher[0] && familienVon(stand, personen[andere.id]!).find((f) => f.id !== alt.id && partnerIds(f).includes(bisher[0]!));
    if (paarfamilie) return legeZusammen(stand, alt.id, paarfamilie.id, urheber);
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
    const alt = familieId === EIGENE_FAMILIE ? undefined : familieId ? familien[familieId] : alleinige;
    if (ergaebeKreis(stand, alt ? partnerIds(alt) : [person.id], [andere.id])) throw new Error(KREIS);
    const id = setzeFamilie(alt?.id, {
      ...(alt ? {} : person.geschlecht === "w" ? { partner2Id: person.id } : { partner1Id: person.id }),
      kinderIds: nachGeburt(personen, [...(alt?.kinderIds ?? []), andere.id]),
    });
    if (!alt) aendere(person.id, { familienIds: [...person.familienIds, id] });
    aendere(andere.id, { elternFamilieId: id });
  }
  return { ...stand, personen, familien };
}

/** Trägt ein Kind mit einem anderen Elternteil ein, der eben erst dazukommt oder noch kein Partner von `person` ist. */
export function verknuepfeKindMit(baum: Stammbaum, personId: string, kind: Person, anderer: Person, urheber: Urheber): Stammbaum {
  const vorher = new Set(baum.personen[personId]?.familienIds);
  const stand = verknuepfe(baum, personId, anderer, "partner", urheber);
  return verknuepfe(stand, personId, kind, "kind", urheber, stand.personen[personId]!.familienIds.find((f) => !vorher.has(f)));
}

/** Wohin ein falsch zugeordnetes Kind kommt: zu einem Paar, zu einem Elternteil allein oder nirgends hin. */
export type Elternziel = { familieId: string } | { nurBei: string } | "keine";

/**
 * Hängt ein Kind von einer Familie in eine andere um. Betroffen ist nur dieses Elternpaar und nur dieses Kind: Geschwister,
 * das zweite Elternpaar und die Art der Elternschaft bei dem, der bleibt, ändern sich nicht.
 */
export function haengeUm(baum: Stammbaum, kindId: string, vonId: string, ziel: Elternziel, urheber: Urheber): Stammbaum {
  const kind = baum.personen[kindId];
  const von = baum.familien[vonId];
  const platz = kind?.elternFamilieId === vonId ? "elternFamilieId" : kind?.weitereElternFamilieId === vonId ? "weitereElternFamilieId" : undefined;
  if (!kind || !von || !platz) return baum;
  if (ziel === "keine") return aendereFamilie(baum, vonId, { ereignisse: von.ereignisse, notiz: von.notiz, kinderIds: von.kinderIds, entfernt: [kindId] }, urheber);
  if ("familieId" in ziel && (ziel.familieId === vonId || !baum.familien[ziel.familieId])) return baum;
  if (ergaebeKreis(baum, "familieId" in ziel ? partnerIds(baum.familien[ziel.familieId]!) : [ziel.nurBei], [kindId])) return baum;

  const personen = { ...baum.personen };
  const familien = { ...baum.familien };
  let nachId: string;
  if ("familieId" in ziel) nachId = ziel.familieId;
  else {
    const elternteil = personen[ziel.nurBei];
    if (!elternteil) return baum;
    nachId = neueId("f");
    // Derselbe Platz wie bisher: Beim Export hängt daran, wer Vater und wer Mutter ist.
    const zweiter = von.partner2Id === elternteil.id || (von.partner1Id !== elternteil.id && elternteil.geschlecht === "w");
    familien[nachId] = { ...neueBasis(nachId, urheber), ...(zweiter ? { partner2Id: elternteil.id } : { partner1Id: elternteil.id }), kinderIds: [], ereignisse: [] };
    personen[elternteil.id] = { ...angefasst(elternteil, urheber), familienIds: [...elternteil.familienIds, nachId] };
  }

  const neu = { ...angefasst(personen[kindId]!, urheber) };
  const anderer = platz === "elternFamilieId" ? neu.weitereElternFamilieId : neu.elternFamilieId;
  if (anderer === nachId) {
    // Dort steht es schon als zweites Paar; doppelt braucht es das nicht.
    neu.elternFamilieId = nachId;
    delete neu.weitereElternFamilieId;
  } else neu[platz] = nachId;
  personen[kindId] = neu;
  familien[vonId] = { ...von, kinderIds: von.kinderIds.filter((k) => k !== kindId) };
  // Beim zweiten Elternpaar steht das Kind nicht in der Liste der Familie.
  const nach = familien[nachId]!;
  if (neu.elternFamilieId === nachId && !nach.kinderIds.includes(kindId)) {
    familien[nachId] = { ...angefasst(nach, urheber), kinderIds: nachGeburt(personen, [...nach.kinderIds, kindId]) };
  }
  // Bleibt dort nur noch einer, sagt die Familie nichts mehr aus.
  loeseAus(personen, familien, vonId, [], urheber);
  personen[kindId] = raeumeElternart(personen[kindId]!, familien);
  const entfaellt = !familien[vonId] && (von.notiz || von.ereignisse.length);
  return {
    ...baum,
    meta: mitZeit(baum, urheber),
    personen,
    familien,
    papierkorb: entfaellt ? [...baum.papierkorb, { geloescht: urheber.zeit, von: urheber.von, art: "familie", daten: von, ...elternangaben(baum, von.id) }] : baum.papierkorb,
  };
}

/** Verschiebt alles aus der ersten Familie in die zweite, etwa bei einem doppelt eingetragenen Paar; danach gibt es nur noch diese. */
export function legeZusammen(baum: Stammbaum, vonId: string, nachId: string, urheber: Urheber): Stammbaum {
  const { [vonId]: von, ...familien } = baum.familien;
  const nach = familien[nachId];
  if (!von || !nach) return baum;
  const personen = { ...baum.personen };
  for (const p of Object.values(baum.personen)) {
    const erste = p.elternFamilieId === vonId;
    const zweite = p.weitereElternFamilieId === vonId;
    const partner = p.familienIds.includes(vonId);
    if (!erste && !zweite && !partner) continue;
    const neu = { ...angefasst(p, urheber), familienIds: p.familienIds.filter((f) => f !== vonId) };
    if (erste) neu.elternFamilieId = nachId;
    if (zweite) neu.weitereElternFamilieId = nachId;
    // Dasselbe Paar kann nicht zugleich das zweite sein.
    if (neu.elternFamilieId === neu.weitereElternFamilieId) delete neu.weitereElternFamilieId;
    personen[p.id] = neu;
  }
  const notiz = [...new Set([nach.notiz, von.notiz].filter(Boolean))].join("\n\n");
  const ereignisse = vereinteEreignisse(nach, von);
  const unverheiratet = (nach.unverheiratet ?? von.unverheiratet) && !ereignisse.some((e) => e.art === "heirat" || e.art === "scheidung");
  familien[nachId] = {
    ...angefasst(nach, urheber),
    kinderIds: von.kinderIds.reduce((ids, k) => nachGeburt(personen, [...ids, k]), nach.kinderIds),
    ereignisse,
    unverheiratet: unverheiratet || undefined,
    ...(notiz && { notiz }),
  };
  return { ...baum, meta: mitZeit(baum, urheber), personen, familien };
}

/** Trägt `andere` als Kind derselben Eltern ein, auch wenn von diesen Eltern noch niemand bekannt ist. */
export function verknuepfeGeschwister(baum: Stammbaum, personId: string, andere: Person, urheber: Urheber): Stammbaum {
  const stand = andere.id in baum.personen ? baum : speicherePerson(baum, andere, urheber);
  const person = stand.personen[personId];
  const neu = stand.personen[andere.id]!;
  if (!person) throw new Error("Person fehlt");
  if (neu.elternFamilieId) throw new Error("Diese Person hat schon Eltern.");
  const alt = person.elternFamilieId ? stand.familien[person.elternFamilieId] : undefined;
  if (alt && ergaebeKreis(stand, partnerIds(alt), [neu.id])) throw new Error(KREIS);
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
export function nachGeburt(personen: Record<string, Person>, ids: string[]): string[] {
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
  // Wer hier nur das zweite Elternpaar hat, steht nicht in `kinderIds`, gehört aber dazu.
  const zweitkinder = Object.values(personen).filter((p) => p.weitereElternFamilieId === familieId).map((p) => p.id);
  const neu = angefasst({ ...alt, kinderIds: alt.kinderIds.filter((k) => !entfernt.includes(k)) }, urheber);
  if (neu.partner1Id && entfernt.includes(neu.partner1Id)) delete neu.partner1Id;
  if (neu.partner2Id && entfernt.includes(neu.partner2Id)) delete neu.partner2Id;
  const mitglieder = [...partnerIds(neu), ...neu.kinderIds, ...zweitkinder.filter((k) => !entfernt.includes(k))];
  const bleibt = mitglieder.length >= 2;
  if (bleibt) familien[familieId] = neu;
  else delete familien[familieId];
  for (const id of bleibt ? entfernt : [...mitglieder, ...entfernt]) {
    const p = personen[id];
    if (!p) continue;
    const rest = { ...angefasst(p, urheber), familienIds: p.familienIds.filter((f) => f !== familieId) };
    if (rest.elternFamilieId === familieId) delete rest.elternFamilieId;
    if (rest.weitereElternFamilieId === familieId) delete rest.weitereElternFamilieId;
    personen[id] = rest;
    if (!rest.elternFamilieId && rest.weitereElternFamilieId) stelleInDenBaum(personen, familien, id, urheber);
  }
  for (const id of new Set([...alt.kinderIds, ...zweitkinder])) {
    const p = personen[id];
    const sauber = p && raeumeElternart(p, familien);
    if (sauber && sauber !== p) personen[id] = angefasst(sauber, urheber);
  }
}

/** Fehlen die ersten Eltern, rückt das zweite Paar an ihre Stelle, damit die Person im Baum bei jemandem steht. */
function stelleInDenBaum(personen: Record<string, Person>, familien: Record<string, Familie>, id: string, urheber: Urheber) {
  const { weitereElternFamilieId: familieId, ...person } = personen[id]!;
  const familie = familien[familieId!];
  personen[id] = person;
  if (!familie) return;
  personen[id] = { ...person, elternFamilieId: familie.id };
  familien[familie.id] = { ...angefasst(familie, urheber), kinderIds: nachGeburt(personen, [...familie.kinderIds, id]) };
}

const mitZeit = (baum: Stammbaum, urheber: Urheber) => ({ ...baum.meta, geaendert: urheber.zeit });

/** Setzt je Elternteil, ob leiblich (`undefined`), adoptiv, Stief- oder Pflege-. Was fehlt, bleibt, wie es ist. */
export function setzeElternart(baum: Stammbaum, kindId: string, arten: Record<string, Elternart | undefined>, urheber: Urheber): Stammbaum {
  const kind = baum.personen[kindId];
  if (!kind) return baum;
  const { elternArt: bisher, ...rest } = kind;
  const neu = Object.fromEntries(Object.entries({ ...bisher, ...arten }).filter((e): e is [string, Elternart] => !!e[1]));
  const person = raeumeElternart(Object.keys(neu).length ? { ...rest, elternArt: neu } : rest, baum.familien);
  if (JSON.stringify(person.elternArt ?? {}) === JSON.stringify(bisher ?? {})) return baum;
  return { ...baum, meta: mitZeit(baum, urheber), personen: { ...baum.personen, [kindId]: angefasst(person, urheber) } };
}

/** Gibt der Person ein bestehendes Paar als zweites Elternpaar, etwa Mutter und Stiefvater. */
export function setzeWeitereEltern(baum: Stammbaum, kindId: string, familieId: string, arten: Record<string, Elternart | undefined>, urheber: Urheber): Stammbaum {
  const kind = baum.personen[kindId];
  if (!kind || !baum.familien[familieId]) return baum;
  if (!kind.elternFamilieId || kind.elternFamilieId === familieId) throw new Error("Zuerst braucht es andere Eltern.");
  if (kind.weitereElternFamilieId) throw new Error("Es sind schon weitere Eltern eingetragen.");
  if (ergaebeKreis(baum, partnerIds(baum.familien[familieId]), [kindId])) throw new Error(KREIS);
  const mit = { ...baum, meta: mitZeit(baum, urheber), personen: { ...baum.personen, [kindId]: { ...angefasst(kind, urheber), weitereElternFamilieId: familieId } } };
  return setzeElternart(mit, kindId, arten, urheber);
}

/**
 * Ob das zweite Elternpaar besser in den Baum passt: Leibliche gehen Stief- und Pflegeeltern vor, Adoptiveltern bleiben.
 * Nur wenn dabei niemand Leiblicher aus dem Baum rutscht, sonst stünde dort die Mutter ohne den schon eingetragenen Vater.
 */
export function zweitePasstBesser(arten: Record<string, Elternart | undefined>, erste: string[], zweite: string[]): boolean {
  const leiblich = (ids: string[]) => ids.filter((id) => !arten[id]).length;
  return (
    erste.some((id) => arten[id] === "stief" || arten[id] === "pflege") && !erste.some((id) => arten[id] === "adoptiv") &&
    leiblich(zweite) === zweite.length && leiblich(zweite) > leiblich(erste)
  );
}

/**
 * Trägt `andere` ins zweite Elternpaar ein, auf Wunsch gleich mit `mitId`, der schon beim ersten Paar steht: Vater mit
 * Stiefmutter und derselbe Vater mit der leiblichen Mutter. Sind die beiden schon ein Paar, gilt dessen Familie, statt eine
 * doppelte anzulegen.
 */
export function ergaenzeWeitereEltern(baum: Stammbaum, kindId: string, andere: Person, rolle: "vater" | "mutter", art: Elternart | undefined, urheber: Urheber, mitId?: string): Stammbaum {
  const stand = andere.id in baum.personen ? baum : speicherePerson(baum, andere, urheber);
  const kind = stand.personen[kindId];
  if (!kind) throw new Error("Person fehlt");
  const alt = kind.weitereElternFamilieId ? stand.familien[kind.weitereElternFamilieId] : undefined;
  const bisher = alt ? partnerIds(alt) : mitId && stand.personen[mitId] ? [mitId] : [];
  if (bisher.length >= 2) throw new Error("Es sind schon zwei weitere Elternteile eingetragen.");
  if (ergaebeKreis(stand, [andere.id], [kindId])) throw new Error(KREIS);
  const personen = { ...stand.personen };
  const familien = { ...stand.familien };
  const paar = bisher[0] && familienVon(stand, personen[andere.id]!).find((f) => partnerIds(f).includes(bisher[0]!));
  if (paar) {
    if (alt) loeseAus(personen, familien, alt.id, [kindId], urheber);
    personen[kindId] = { ...angefasst(personen[kindId]!, urheber), weitereElternFamilieId: paar.id, ...(kind.elternArt && { elternArt: kind.elternArt }) };
  } else {
    // Gehört die Familie auch anderen Kindern, bekämen die sonst stillschweigend einen zweiten Elternteil dazu.
    const allein = alt && !alt.kinderIds.length && weitereKinderVon(stand, alt).length === 1 ? alt : undefined;
    const plaetze = rolle === "vater" ? [andere.id, bisher[0]] : [bisher[0], andere.id];
    const familie: Familie = {
      ...(allein ? angefasst(allein, urheber) : { ...neueBasis(neueId("f"), urheber), kinderIds: [], ereignisse: [] }),
      ...(plaetze[0] && { partner1Id: plaetze[0] }),
      ...(plaetze[1] && { partner2Id: plaetze[1] }),
    };
    if (!plaetze[0]) delete familie.partner1Id;
    if (!plaetze[1]) delete familie.partner2Id;
    familien[familie.id] = familie;
    for (const id of partnerIds(familie)) {
      const p = personen[id]!;
      if (!p.familienIds.includes(familie.id)) personen[id] = { ...angefasst(p, urheber), familienIds: [...p.familienIds, familie.id] };
    }
    personen[kindId] = { ...angefasst(kind, urheber), weitereElternFamilieId: familie.id };
  }
  const neu = setzeElternart({ ...stand, meta: mitZeit(stand, urheber), personen, familien }, kindId, { [andere.id]: art }, urheber);
  const fertig = neu.personen[kindId]!;
  const ids = (familieId?: string) => (familieId && neu.familien[familieId] ? partnerIds(neu.familien[familieId]) : []);
  return zweitePasstBesser(fertig.elternArt ?? {}, ids(fertig.elternFamilieId), ids(fertig.weitereElternFamilieId)) ? tauscheEltern(neu, kindId, urheber) : neu;
}

/** Welches der beiden Paare im Baum steht. */
export function tauscheEltern(baum: Stammbaum, kindId: string, urheber: Urheber): Stammbaum {
  const kind = baum.personen[kindId];
  const [erste, zweite] = [baum.familien[kind?.elternFamilieId ?? ""], baum.familien[kind?.weitereElternFamilieId ?? ""]];
  if (!kind || !erste || !zweite) return baum;
  return {
    ...baum,
    meta: mitZeit(baum, urheber),
    personen: { ...baum.personen, [kindId]: { ...angefasst(kind, urheber), elternFamilieId: zweite.id, weitereElternFamilieId: erste.id } },
    familien: {
      ...baum.familien,
      [erste.id]: { ...angefasst(erste, urheber), kinderIds: erste.kinderIds.filter((k) => k !== kindId) },
      [zweite.id]: { ...angefasst(zweite, urheber), kinderIds: nachGeburt(baum.personen, [...zweite.kinderIds, kindId]) },
    },
  };
}

export interface Familienaenderung {
  ereignisse: Ereignis[];
  notiz?: string;
  /** Kinder in der gewünschten Reihenfolge. */
  kinderIds: string[];
  /** Partner oder Kinder, die nicht zu dieser Familie gehören. */
  entfernt: string[];
  /** Ohne Angabe bleibt es, wie es ist. */
  unverheiratet?: true;
}

/** Heirat, Scheidung, Notiz und Reihenfolge der Kinder; löst außerdem falsche Verknüpfungen. */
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
      // Wer heiratet, ist nicht mehr „nicht verheiratet“.
      unverheiratet: neu.ereignisse.some((e) => e.art === "heirat" || e.art === "scheidung") ? undefined : (neu.unverheiratet ?? alt.unverheiratet),
      kinderIds: [...gereiht, ...alt.kinderIds.filter((k) => !gereiht.includes(k))],
    },
  };
  const eltern = elternangaben(baum, alt.id);
  if (neu.entfernt.length) loeseAus(personen, familien, familieId, neu.entfernt, urheber);
  const entfaellt = !familien[familieId];
  return {
    ...baum,
    meta: { ...baum.meta, geaendert: urheber.zeit },
    personen,
    familien,
    papierkorb: entfaellt
      ? [...baum.papierkorb, { geloescht: urheber.zeit, von: urheber.von, art: "familie", daten: alt, ...eltern }]
      : baum.papierkorb,
  };
}

/** Hält für den Papierkorb fest, was bei den Kindern einer Familie über ihre Eltern steht. */
export function elternangaben(baum: Stammbaum, ...familienIds: string[]): Pick<PapierkorbEintrag, "eltern"> {
  const kinder = Object.values(baum.personen).filter(
    (p) => (p.elternArt || p.weitereElternFamilieId) && familienIds.some((f) => f === p.elternFamilieId || f === p.weitereElternFamilieId),
  );
  if (!kinder.length) return {};
  return {
    eltern: Object.fromEntries(
      kinder.map(({ id, elternFamilieId, weitereElternFamilieId, elternArt }) => [id, { ...(elternFamilieId && { elternFamilieId }), ...(weitereElternFamilieId && { weitereElternFamilieId }), ...(elternArt && { elternArt }) }]),
    ),
  };
}

/** Legt die Person in den Papierkorb und löst ihre Verknüpfungen. */
export function loeschePerson(baum: Stammbaum, personId: string, urheber: Urheber): Stammbaum {
  const person = baum.personen[personId];
  if (!person) return baum;
  const personen = { ...baum.personen };
  const familien = { ...baum.familien };
  delete personen[personId];

  const betroffen = [person.elternFamilieId, person.weitereElternFamilieId, ...person.familienIds].filter((id): id is string => !!id);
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
        ...elternangaben(baum, ...betroffen),
      },
    ],
  };
}
