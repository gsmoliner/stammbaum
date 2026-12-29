import { alleElternVon, nichtLeiblich, partnerIds, weitereElternVon } from "@/model/abfragen";
import type { Elternart, Geschlecht, Person, Stammbaum } from "@/model/typen";

/** Auswahl beim Bearbeiten; leiblich hat keinen Eintrag in den Daten. */
export const ELTERNARTEN: { wert: Elternart | ""; name: string }[] = [
  { wert: "", name: "leiblich" },
  { wert: "adoptiv", name: "adoptiv" },
  { wert: "stief", name: "Stief-" },
  { wert: "pflege", name: "Pflege-" },
  { wert: "unbekannt", name: "nicht bekannt" },
];

const VORSILBE: Record<Elternart, string> = { adoptiv: "Adoptiv", stief: "Stief", pflege: "Pflege", unbekannt: "" };

/** „Vater“ → „Adoptivvater“. */
export const mitVorsilbe = (wort: string, art: Elternart | undefined): string =>
  art && VORSILBE[art] ? VORSILBE[art] + wort.charAt(0).toLowerCase() + wort.slice(1) : wort;

const nach = (g: Geschlecht, m: string, w: string, u: string) => (g === "m" ? m : g === "w" ? w : u);
const UNKLAR = " (ob leiblich, ist nicht bekannt)";

/** Was `elternteil` für `kind` ist: „Vater“, „Stiefmutter“ … */
export const elternwort = (kind: Person, elternteil: Person): string =>
  mitVorsilbe(nach(elternteil.geschlecht, "Vater", "Mutter", "Elternteil"), nichtLeiblich(kind, elternteil.id));

/** Was `kind` für `elternteil` ist: „Tochter“, „Pflegesohn“ … */
export const kindwort = (kind: Person, elternteil: Person): string =>
  mitVorsilbe(nach(kind.geschlecht, "Sohn", "Tochter", "Kind"), nichtLeiblich(kind, elternteil.id));

/** Für Listen von Angehörigen: sagt auch, wenn offen ist, ob jemand leiblich ist. */
export const mitUnklarem = (wort: string, kind: Person, elternteil: Person): string =>
  kind.elternArt?.[elternteil.id] === "unbekannt" ? wort + UNKLAR : wort;

/** Nur wenn es eigens zu sagen ist: „Adoptivmutter“, sonst nichts. */
export const besonderesElternwort = (kind: Person, elternteil: Person): string | undefined => (nichtLeiblich(kind, elternteil.id) ? elternwort(kind, elternteil) : undefined);
export const besonderesKindwort = (kind: Person, elternteil: Person): string | undefined => (nichtLeiblich(kind, elternteil.id) ? kindwort(kind, elternteil) : undefined);

export function geschwisterwort({ person, halb, art }: { person: Person; halb: boolean; art?: Elternart }): string {
  const wort = nach(person.geschlecht, "Bruder", "Schwester", "Geschwister");
  return halb ? `Halb${wort.toLowerCase()}` : mitVorsilbe(wort, art);
}

/** Überschrift über dem zweiten Elternpaar. */
export function titelWeitereEltern(baum: Stammbaum, kind: Person): string {
  const weitere = weitereElternVon(baum, kind);
  const arten = new Set(weitere.map((e) => kind.elternArt?.[e.id] ?? "leiblich"));
  // „Stiefeltern“ über nur einem Stiefvater wäre falsch.
  if (arten.size !== 1 || weitere.length < 2) return "Weitere Eltern";
  const [art] = arten;
  if (art === "leiblich") return "Leibliche Eltern";
  return art === "unbekannt" ? "Weitere Eltern" : mitVorsilbe("Eltern", art);
}

const AM_KIND: Record<Elternart, string> = { adoptiv: "adoptiert", stief: "Stiefkind", pflege: "Pflegekind", unbekannt: "ungeklärt" };

/** Steht im Baum an der Linie zu diesen Eltern; leer, wenn alle leiblich sind. */
export function linientext(kind: Person, eltern: Person[]): string | undefined {
  const besondere = eltern.filter((e) => kind.elternArt?.[e.id]);
  if (!besondere.length) return undefined;
  const arten = new Set(besondere.map((e) => kind.elternArt![e.id]!));
  if (besondere.length === eltern.length && arten.size === 1) return AM_KIND[[...arten][0]!];
  return besondere.map((e) => (nichtLeiblich(kind, e.id) ? elternwort(kind, e) : AM_KIND.unbekannt)).join(", ");
}

export const hatElternangaben = (p: Person): boolean => !!p.elternArt || !!p.weitereElternFamilieId;

/** Ob der Schalter für solche Angaben überhaupt etwas ändern würde. */
export const gibtElternangaben = (baum: Stammbaum): boolean => Object.values(baum.personen).some(hatElternangaben);

const schlichte = new WeakMap<Stammbaum, Stammbaum>();

/** Der Stammbaum, wie er ohne Stief-, Adoptiv- und Pflegeeltern aussieht: jeder nur bei den Eltern, die für den Baum gewählt sind. */
export function ohneElternangaben(baum: Stammbaum): Stammbaum {
  const da = schlichte.get(baum);
  if (da) return da;
  const schlicht = gibtElternangaben(baum)
    ? { ...baum, personen: Object.fromEntries(Object.entries(baum.personen).map(([id, p]) => [id, hatElternangaben(p) ? ohneAngaben(p) : p])) }
    : baum;
  schlichte.set(baum, schlicht);
  return schlicht;
}

export function ohneAngaben(p: Person): Person {
  const rest = { ...p };
  delete rest.elternArt;
  delete rest.weitereElternFamilieId;
  return rest;
}

/** Streicht, was auf niemanden mehr zeigt: Einträge zu Eltern, die in keinem der beiden Paare stehen. */
export function raeumeElternart(person: Person, familien: Stammbaum["familien"]): Person {
  if (!person.elternArt) return person;
  const eltern = new Set([person.elternFamilieId, person.weitereElternFamilieId].flatMap((id) => (id && familien[id] ? partnerIds(familien[id]) : [])));
  const alle = Object.entries(person.elternArt);
  const bleiben = alle.filter(([id]) => eltern.has(id));
  if (bleiben.length === alle.length) return person;
  const rest = { ...person };
  delete rest.elternArt;
  return bleiben.length ? { ...rest, elternArt: Object.fromEntries(bleiben) } : rest;
}

/**
 * Für Gäste: Was über die Eltern steht, erfahren sie nur, wenn weder das Kind noch die betreffenden Eltern leben. Sonst
 * bleibt allein das Elternpaar, das für den Baum gewählt ist.
 */
export function elternangabenFuerGaeste(baum: Stammbaum, person: Person, lebt: (id: string) => boolean): Person {
  if (!hatElternangaben(person)) return person;
  if (lebt(person.id) || alleElternVon(baum, person).some((e) => lebt(e.id))) return ohneAngaben(person);
  return person;
}

