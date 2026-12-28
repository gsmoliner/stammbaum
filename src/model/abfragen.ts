import { heute, jahreZwischen, sortierwert, zeigeDatum, zeigeJahr } from "@/model/datum";
import type { Datum, Elternart, Ereignis, EreignisArt, Familie, Person, Stammbaum } from "@/model/typen";

export const EREIGNIS_NAMEN: Record<EreignisArt, string> = {
  geburt: "Geburt",
  taufe: "Taufe",
  firmung: "Firmung",
  tod: "Tod",
  begraebnis: "Begräbnis",
  wohnort: "Wohnort",
  heirat: "Hochzeit",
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

/**
 * Die Familien einer Person, die früheste zuerst: nach der Hochzeit, sonst nach dem ersten gemeinsamen Kind. Was sich zeitlich
 * nicht einordnen lässt, behält seinen Platz. Nur zum Zeigen, gespeichert bleibt die eingetragene Reihenfolge.
 */
export function partnerschaftenVon(baum: Stammbaum, person: Person): Familie[] {
  const tag = (d?: Datum) => (d?.von && d.art !== "freitext" ? sortierwert(d.von) : Infinity);
  const beginn = (f: Familie) => {
    const heirat = tag(ereignis(f, "heirat")?.datum);
    return heirat < Infinity ? heirat : Math.min(Infinity, ...kinderVon(baum, f).map((k) => tag(ereignis(k, "geburt")?.datum)));
  };
  const alle = familienVon(baum, person);
  const datiert = alle.map((f) => ({ f, wert: beginn(f) })).filter(({ wert }) => wert < Infinity);
  const plaetze = new Set(datiert.map(({ f }) => f));
  datiert.sort((a, b) => a.wert - b.wert);
  return alle.map((f) => (plaetze.has(f) ? datiert.shift()!.f : f));
}

export function elternVon(baum: Stammbaum, person: Person): Person[] {
  const familie = person.elternFamilieId ? baum.familien[person.elternFamilieId] : undefined;
  return familie ? vorhanden(partnerIds(familie).map((id) => baum.personen[id])) : [];
}

/** Das zweite Elternpaar; wer schon im ersten steht, etwa die Mutter neben dem Stiefvater, fehlt. */
export function weitereElternVon(baum: Stammbaum, person: Person): Person[] {
  const familie = person.weitereElternFamilieId ? baum.familien[person.weitereElternFamilieId] : undefined;
  if (!familie) return [];
  const erste = new Set(elternVon(baum, person));
  return vorhanden(partnerIds(familie).map((id) => baum.personen[id])).filter((p) => !erste.has(p));
}

export const alleElternVon = (baum: Stammbaum, person: Person): Person[] => [...elternVon(baum, person), ...weitereElternVon(baum, person)];

const zweitkinder = new WeakMap<Stammbaum["personen"], Map<string, Person[]>>();

/** Kinder, bei denen diese Familie das zweite Elternpaar ist. */
export function weitereKinderVon(baum: Stammbaum, familie: Familie): Person[] {
  let nachFamilie = zweitkinder.get(baum.personen);
  if (!nachFamilie) {
    nachFamilie = new Map();
    for (const p of Object.values(baum.personen)) {
      const id = p.weitereElternFamilieId;
      if (id) nachFamilie.set(id, [...(nachFamilie.get(id) ?? []), p]);
    }
    zweitkinder.set(baum.personen, nachFamilie);
  }
  return nachFamilie.get(familie.id) ?? [];
}

export const alleKinderVon = (baum: Stammbaum, familie: Familie): Person[] => [...kinderVon(baum, familie), ...weitereKinderVon(baum, familie)];

/** Adoptiv-, Stief- oder Pflegekind; ist die Art nur nicht bekannt, gilt es wie leiblich. */
export function nichtLeiblich(kind: Person, elternteilId: string): Exclude<Elternart, "unbekannt"> | undefined {
  const art = kind.elternArt?.[elternteilId];
  return art === "unbekannt" ? undefined : art;
}

const elternfamilien = (p: Person) => vorhanden([p.elternFamilieId, p.weitereElternFamilieId]);

/** Dieselben leiblichen Eltern, auch wenn von ihnen nur einer oder niemand bekannt ist. */
export function sindVollgeschwister(baum: Stammbaum, a: Person, b: Person): boolean {
  const [vonA, vonB] = [elternfamilien(a), elternfamilien(b)];
  return vonA.some((id) => {
    const familie = baum.familien[id];
    if (!familie || !vonB.includes(id)) return false;
    const nicht = partnerIds(familie).filter((e) => nichtLeiblich(a, e) || nichtLeiblich(b, e));
    if (!nicht.length) return true;
    // Beide haben denselben Stiefvater und dieselbe Mutter: Ohne Angabe eines anderen Vaters spricht nichts für „halb“.
    const andere = (alle: string[]) => alle.filter((f) => f !== id).join();
    return nicht.length < partnerIds(familie).length && nicht.every((e) => nichtLeiblich(a, e) && nichtLeiblich(b, e)) && andere(vonA) === andere(vonB);
  });
}

export function paarname(baum: Stammbaum, familieId: string): string {
  const familie = baum.familien[familieId];
  return familie ? partnerIds(familie).flatMap((id) => (baum.personen[id] ? kurzName(baum.personen[id]) : [])).join(" und ") : "";
}

export const PARTNERWORT = "Partner/in";

/** Beschriftung zum Hinzufügen: Wo schon jemand steht, ist es eine weitere Partnerschaft. */
export const partnerwort = (baum: Stammbaum, person: Person): string =>
  familienVon(baum, person).some((f) => partnerIn(baum, f, person)) ? "Weiterer Partner" : PARTNERWORT;

/** Jemand hat „Nicht verheiratet“ gewählt; ohne diese Angabe ist nur nichts eingetragen. */
export const istUnverheiratet = (familie: Familie): boolean => !!familie.unverheiratet && !ereignis(familie, "heirat") && !ereignis(familie, "scheidung");

/** „paar“: Mehr ist über die beiden nicht zu sagen, etwa weil Gäste von Lebenden keine Heirat sehen. */
export type Paarart = "ehe" | "partner" | "getrennt" | "paar";

export function paarart(baum: Stammbaum, familie: Familie, gast = false): Paarart {
  if (ereignis(familie, "scheidung")) return "getrennt";
  if (ereignis(familie, "heirat")) return "ehe";
  const lebt = partnerIds(familie).some((id) => baum.personen[id] && (baum.personen[id].lebt || lebtVielleicht(baum.personen[id])));
  return gast && lebt ? "paar" : "partner";
}

/**
 * Mit wem jemand jetzt zusammen ist: weder geschieden noch verwitwet, eine Ehe geht vor. Bei Verstorbenen die letzte
 * Partnerschaft, wenn sie nicht geschieden wurde. Was Gäste nicht wissen dürfen, zählt nicht mit.
 */
export function aktuellePartnerschaft(baum: Stammbaum, person: Person, gast = false): Familie | undefined {
  const alle = partnerschaftenVon(baum, person).filter((f) => partnerIn(baum, f, person));
  const besteht = (f: Familie) => ["ehe", "partner"].includes(paarart(baum, f, gast)) && (istVerstorben(person) || !istVerstorben(partnerIn(baum, f, person)!));
  const letzte = alle.at(-1);
  return (!istVerstorben(person) && alle.findLast((f) => ereignis(f, "heirat") && besteht(f))) || (letzte && besteht(letzte) ? letzte : undefined);
}

/** Hatte einer von beiden mehrere Partner, und ist es diese Partnerschaft nicht mehr? */
export const istFruehere = (baum: Stammbaum, familie: Familie, gast = false): boolean =>
  vorhanden(partnerIds(familie).map((id) => baum.personen[id])).some((p) =>
    familienVon(baum, p).filter((f) => partnerIn(baum, f, p)).length > 1 && aktuellePartnerschaft(baum, p, gast)?.id !== familie.id);

export function kinderVon(baum: Stammbaum, familie: Familie): Person[] {
  return vorhanden(familie.kinderIds.map((id) => baum.personen[id]));
}

export function partnerIn(baum: Stammbaum, familie: Familie, person: Person): Person | undefined {
  const id = partnerIds(familie).find((p) => p !== person.id);
  return id ? baum.personen[id] : undefined;
}

/**
 * Alle, mit denen es einen gemeinsamen Elternteil gibt. halb = nur ein gemeinsamer leiblicher, art = verbunden nur über
 * Adoptiv-, Stief- oder Pflegeeltern.
 */
export function geschwisterVon(baum: Stammbaum, person: Person): { person: Person; halb: boolean; art?: Elternart }[] {
  const gefunden = new Map<string, { person: Person; halb: boolean; art?: Elternart }>();
  const eltern = alleElternVon(baum, person);
  // Auch wenn von den Eltern niemand bekannt ist, gehören die Kinder einer Familie zusammen.
  const ohneEltern = elternfamilien(person).flatMap((id) => (baum.familien[id] && !partnerIds(baum.familien[id]).some((e) => baum.personen[e]) ? baum.familien[id] : []));
  for (const familien of [ohneEltern, ...eltern.map((e) => familienVon(baum, e))]) {
    for (const familie of familien) {
      for (const kind of alleKinderVon(baum, familie)) {
        if (kind.id === person.id || gefunden.has(kind.id)) continue;
        const gemeinsame = eltern.filter((e) => alleElternVon(baum, kind).includes(e));
        const arten = gemeinsame.map((e) => nichtLeiblich(person, e.id) ?? nichtLeiblich(kind, e.id));
        const art = arten.every(Boolean) ? arten[0] : undefined;
        gefunden.set(kind.id, { person: kind, halb: !art && !sindVollgeschwister(baum, person, kind), ...(art && { art }) });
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
    return person ? familienVon(baum, person).flatMap((f) => [...f.kinderIds, ...weitereKinderVon(baum, f).map((k) => k.id)]) : [];
  });
}

export function vorfahrenIds(baum: Stammbaum, startId: string): Set<string> {
  return sammle(startId, (id) => {
    const person = baum.personen[id];
    return person ? alleElternVon(baum, person).map((p) => p.id) : [];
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
