import { heute, jahreZwischen, sortierwert, zeigeDatum, zeigeJahr } from "@/model/datum";
import type { Ereignis, EreignisArt, Familie, Person, Stammbaum } from "@/model/typen";

export const EREIGNIS_NAMEN: Record<EreignisArt, string> = {
  geburt: "Geburt",
  taufe: "Taufe",
  firmung: "Firmung",
  tod: "Tod",
  begraebnis: "Begräbnis",
  wohnort: "Wohnort",
  heirat: "Heirat",
  scheidung: "Scheidung",
  sonstiges: "Ereignis",
};

/** „vlg. Hofbauer“, hinter dem Nachnamen. */
export const vulgozusatz = (person: Person) => person.vulgoname && `vlg. ${person.vulgoname}`;

export function vollerName(person: Person): string {
  return [person.titel, person.vorname, person.nachname, vulgozusatz(person)].filter(Boolean).join(" ") || "Ohne Namen";
}

/** Ohne Titel, für Listen und Baumkästchen. */
export function kurzName(person: Person): string {
  return [person.vorname, person.nachname, vulgozusatz(person)].filter(Boolean).join(" ") || "Ohne Namen";
}

export function ereignis(datensatz: { ereignisse: Ereignis[] }, art: EreignisArt): Ereignis | undefined {
  return datensatz.ereignisse.find((e) => e.art === art);
}

function vorhanden<T>(werte: (T | undefined)[]): T[] {
  return werte.filter((w): w is T => w !== undefined);
}

export function partnerIds(familie: Familie): string[] {
  return vorhanden([familie.partner1Id, familie.partner2Id]);
}

export function familienVon(baum: Stammbaum, person: Person): Familie[] {
  return vorhanden(person.familienIds.map((id) => baum.familien[id]));
}

export function elternVon(baum: Stammbaum, person: Person): Person[] {
  const familie = person.elternFamilieId ? baum.familien[person.elternFamilieId] : undefined;
  return familie ? vorhanden(partnerIds(familie).map((id) => baum.personen[id])) : [];
}

export function paarname(baum: Stammbaum, familieId: string): string {
  const familie = baum.familien[familieId];
  return familie ? partnerIds(familie).flatMap((id) => (baum.personen[id] ? kurzName(baum.personen[id]) : [])).join(" und ") : "";
}

/** „paar“: Mehr ist über die beiden nicht zu sagen, etwa weil Gäste von Lebenden keine Heirat sehen. */
export type Paarart = "ehe" | "partner" | "getrennt" | "paar";

export function paarart(baum: Stammbaum, familie: Familie, gast = false): Paarart {
  if (ereignis(familie, "scheidung")) return "getrennt";
  if (ereignis(familie, "heirat")) return "ehe";
  const lebt = partnerIds(familie).some((id) => baum.personen[id] && (baum.personen[id].lebt || lebtVielleicht(baum.personen[id])));
  return gast && lebt ? "paar" : "partner";
}

export function kinderVon(baum: Stammbaum, familie: Familie): Person[] {
  return vorhanden(familie.kinderIds.map((id) => baum.personen[id]));
}

export function partnerIn(baum: Stammbaum, familie: Familie, person: Person): Person | undefined {
  const id = partnerIds(familie).find((p) => p !== person.id);
  return id ? baum.personen[id] : undefined;
}

/** Geschwister und Halbgeschwister; halb = nur ein gemeinsamer Elternteil. */
export function geschwisterVon(baum: Stammbaum, person: Person): { person: Person; halb: boolean }[] {
  const eigene = person.elternFamilieId;
  if (!eigene) return [];
  const gefunden = new Map<string, { person: Person; halb: boolean }>();
  const eltern = elternVon(baum, person);
  // Auch wenn von den Eltern niemand bekannt ist, gehören die Kinder einer Familie zusammen.
  const ohneEltern = !eltern.length && baum.familien[eigene];
  for (const familien of ohneEltern ? [[ohneEltern]] : eltern.map((e) => familienVon(baum, e))) {
    for (const familie of familien) {
      for (const kind of kinderVon(baum, familie)) {
        if (kind.id !== person.id && !gefunden.has(kind.id)) {
          gefunden.set(kind.id, { person: kind, halb: familie.id !== eigene });
        }
      }
    }
  }
  return [...gefunden.values()];
}

/** „* 4. Mai 1901 Beispielbach“ – leer, wenn weder Datum noch Ort bekannt sind. */
export function lebenszeile(person: Person, art: "geburt" | "tod"): string | undefined {
  const e = ereignis(person, art);
  if (!e || (!e.datum && !e.ort)) return undefined;
  const angaben = [e.datum && zeigeDatum(e.datum), e.ort].filter(Boolean).join(" · ");
  return `${art === "geburt" ? "*" : "†"} ${angaben}`;
}

/** Kurzform „1901 – 1989“ für Listen und Baumkästchen. */
export function lebensjahre(person: Person): string {
  if (person.lebt) return "";
  const geburt = ereignis(person, "geburt")?.datum;
  const tod = ereignis(person, "tod");
  const von = geburt ? zeigeJahr(geburt) : "?";
  if (!tod) return geburt && von !== "?" ? `* ${von}` : "Daten unbekannt";
  const bis = tod.datum ? zeigeJahr(tod.datum) : "?";
  return von === "?" && bis === "?" ? "Daten unbekannt" : `${von} – ${bis}`;
}

// Ohne Todeseintrag gilt jemand nur bis zu diesem Alter als lebend.
export const HOECHSTALTER = 110;

/** Wie alt jemand wurde. Ein gespeichertes Alter ist genauer als eine Schätzung aus unvollständigen Daten. */
export function sterbealter(person: Person): { jahre: number; ungefaehr: boolean } | undefined {
  const geburt = ereignis(person, "geburt")?.datum;
  const tod = ereignis(person, "tod");
  const alter = geburt && tod?.datum ? jahreZwischen(geburt, tod.datum) : undefined;
  if (alter && !alter.ungefaehr) return alter;
  const gespeichert = /^(\d+)\s*y?$/.exec(tod?.alter ?? "")?.[1];
  return gespeichert ? { jahre: Number(gespeichert), ungefaehr: false } : alter;
}

export function alterText(person: Person, stichtag = heute()): string | undefined {
  const geburt = ereignis(person, "geburt")?.datum;
  const tod = ereignis(person, "tod");
  if (tod) {
    const alter = sterbealter(person);
    if (alter && !alter.ungefaehr) return `wurde ${jahreWort(alter.jahre)} alt`;
    if (tod.alter) return `Alter: ${tod.alter}`;
    return alter ? `wurde etwa ${jahreWort(alter.jahre)} alt` : undefined;
  }
  const alter = geburt ? jahreZwischen(geburt, stichtag) : undefined;
  if (!alter || alter.jahre > HOECHSTALTER) return undefined;
  return `${alter.ungefaehr ? "etwa " : ""}${jahreWort(alter.jahre)} alt`;
}

/** Verstorben laut Eintrag oder weil es das Geburtsjahr nicht anders zulässt. */
export function istVerstorben(person: Person): boolean {
  return !person.lebt && !lebtVielleicht(person);
}

/** Für das Baumkästchen: „* 1958 · 68 Jahre“, „* 1923 · † 1994, mit 71“ oder „* 1850 · Tod unbekannt“. */
export function kastenzeile(person: Person, stichtag = heute()): string {
  if (person.lebt) return "";
  const geburt = ereignis(person, "geburt")?.datum;
  const jahr = geburt && zeigeJahr(geburt);
  const tod = ereignis(person, "tod");
  const teile = jahr && jahr !== "?" ? [`* ${jahr}`] : [];
  const mitAlter = (alter: { jahre: number; ungefaehr: boolean } | undefined) =>
    alter && (alter.ungefaehr ? "etwa " : "") + alter.jahre;
  if (tod) {
    const bis = tod.datum ? zeigeJahr(tod.datum) : "?";
    const alter = mitAlter(sterbealter(person));
    teile.push(`†${bis === "?" ? "" : ` ${bis}`}${alter === undefined ? "" : alter === "0" ? ", im 1. Jahr" : `, mit ${alter}`}`);
  } else if (ereignis(person, "begraebnis")) {
    teile.push("†");
  } else if (!lebtVielleicht(person, stichtag.von?.j)) {
    teile.push("Tod unbekannt");
  } else {
    const alter = geburt ? jahreZwischen(geburt, stichtag) : undefined;
    if (alter && alter.jahre <= HOECHSTALTER) teile.push(`${alter.ungefaehr ? "etwa " : ""}${jahreWort(alter.jahre)}`);
  }
  return teile.join(" · ") || "Daten unbekannt";
}

/** Ohne Todeseintrag im Zweifel lebend, außer das Geburtsjahr schließt es aus. */
export function lebtVielleicht(person: Person, jahr = new Date().getFullYear()): boolean {
  if (ereignis(person, "tod") || ereignis(person, "begraebnis")) return false;
  const geburt = ereignis(person, "geburt")?.datum;
  // Bei „nach 1850“ ist offen, wie lange danach; bei „um“ gelten fünf Jahre Spielraum.
  if (!geburt?.von || geburt.art === "nach" || geburt.art === "freitext") return true;
  const spaetestens = (geburt.bis ?? geburt.von).j + (geburt.art === "um" ? 5 : 0);
  return jahr - spaetestens <= HOECHSTALTER;
}

function jahreWort(jahre: number): string {
  return jahre === 1 ? "1 Jahr" : `${jahre} Jahre`;
}

export function nachkommenIds(baum: Stammbaum, startId: string): Set<string> {
  return sammle(startId, (id) => {
    const person = baum.personen[id];
    return person ? familienVon(baum, person).flatMap((f) => f.kinderIds) : [];
  });
}

export function vorfahrenIds(baum: Stammbaum, startId: string): Set<string> {
  return sammle(startId, (id) => {
    const person = baum.personen[id];
    return person ? elternVon(baum, person).map((p) => p.id) : [];
  });
}

function sammle(startId: string, naechste: (id: string) => string[]): Set<string> {
  const gefunden = new Set<string>();
  const offen = naechste(startId);
  while (offen.length) {
    const id = offen.pop()!;
    if (gefunden.has(id)) continue;
    gefunden.add(id);
    offen.push(...naechste(id));
  }
  return gefunden;
}

export function alleOrte(baum: Stammbaum): string[] {
  const orte = [...Object.values(baum.personen), ...Object.values(baum.familien)].flatMap((d) =>
    vorhanden(d.ereignisse.map((e) => e.ort)),
  );
  return [...new Set(orte)].sort((a, b) => a.localeCompare(b, "de"));
}

/** Geburt zuerst, Tod und Begräbnis zuletzt; dazwischen nach Datum. Ohne Datum bleibt die eingegebene Reihenfolge. */
export function nachZeit(ereignisse: Ereignis[]): Ereignis[] {
  const rang = (e: Ereignis) => ({ geburt: 0, tod: 2, begraebnis: 3 })[e.art as "geburt" | "tod" | "begraebnis"] ?? 1;
  const wert = (e: Ereignis) => (e.datum?.von ? sortierwert(e.datum.von) : Infinity);
  return [...ereignisse].sort((a, b) => rang(a) - rang(b) || (wert(a) === wert(b) ? 0 : wert(a) - wert(b)));
}
