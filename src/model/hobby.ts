import { speicherePerson, type Urheber } from "@/model/bearbeiten";
import type { Person, Stammbaum } from "@/model/typen";
import { protokolliere } from "@/model/verlauf";

/** Text im Änderungsverlauf; daran findet der Hinweis auf der Startseite den Eintrag wieder. */
export const HOBBY_TEXT = "Hobby in ein eigenes Feld übernommen";

/** WinAhnen hat kein Feld dafür, daher stand es als eigene Zeile beim Beruf: „Hobby - Fotografieren“. */
export function trenneHobby(beruf = ""): { beruf?: string; hobby: string } | undefined {
  const hobbys: string[] = [];
  const rest = beruf.split("\n").filter((zeile) => {
    const [, hobby] = /^\s*hobb(?:y|ys|ies)\b[\s:–-]*(\S.*)$/iu.exec(zeile) ?? [];
    if (hobby) hobbys.push(hobby.trim());
    return !hobby;
  });
  return hobbys.length ? { beruf: rest.join("\n").trim() || undefined, hobby: hobbys.join("\n") } : undefined;
}

/** Wie bei den Vulgonamen: Auf jedem Gerät muss dasselbe herauskommen, daher stammt die Zeit aus den Daten. */
export function uebernimmHobbys(baum: Stammbaum): Stammbaum {
  const neu = Object.values(baum.personen).flatMap((p) => {
    const teile = p.hobby ? undefined : trenneHobby(p.beruf);
    if (!teile) return [];
    const person: Person = { ...p, ...teile };
    if (!person.beruf) delete person.beruf;
    return [[p.id, person] as const];
  });
  if (!neu.length) return baum;
  const zeit = [baum.meta.geaendert, baum.verlauf.at(-1)?.zeit ?? ""].sort().at(-1)!;
  return protokolliere(baum, { ...baum, personen: { ...baum.personen, ...Object.fromEntries(neu) } }, { von: "lokal", zeit }, HOBBY_TEXT);
}

export interface Hobbyuebernahme {
  person: Person;
  /** Beruf, wie er vorher dastand. */
  vorher: string;
}

/** Was die Umstellung geändert hat und seither niemand angerührt hat. */
export function hobbyUebernahmen(baum: Stammbaum): { zeit: string; liste: Hobbyuebernahme[] } {
  const eintrag = baum.verlauf.findLast((e) => e.text === HOBBY_TEXT);
  const liste = Object.entries(eintrag?.zurueck?.personen ?? {}).flatMap(([id, felder]): Hobbyuebernahme[] => {
    const person = baum.personen[id];
    const vorher = felder?.beruf;
    if (!person || typeof vorher !== "string") return [];
    const teile = trenneHobby(vorher);
    return teile && person.hobby === teile.hobby && person.beruf === teile.beruf ? [{ person, vorher }] : [];
  });
  return { zeit: eintrag?.zeit ?? "", liste };
}

export function nimmHobbysZurueck(baum: Stammbaum, urheber: Urheber): Stammbaum {
  return hobbyUebernahmen(baum).liste.reduce((stand, { person, vorher }) => speicherePerson(stand, { ...person, beruf: vorher, hobby: undefined }, urheber), baum);
}
