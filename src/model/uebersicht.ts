import { elternVon, familienVon, kinderVon, partnerIds, partnerIn } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";

/** Wie viele Angehörige der Stammbaum dieser Person zeigt: drei Generationen auf- und abwärts samt Partnern. */
export function zaehleAngehoerige(baum: Stammbaum, person: Person, generationen = 3): number {
  const gefunden = new Set([person.id]);
  const gehe = (p: Person, tiefe: number, naechste: (p: Person) => Person[]) => {
    if (!tiefe) return;
    for (const n of naechste(p)) {
      gefunden.add(n.id);
      gehe(n, tiefe - 1, naechste);
    }
  };
  gehe(person, generationen, (p) => elternVon(baum, p));
  gehe(person, generationen, (p) => familienVon(baum, p).flatMap((f) => kinderVon(baum, f)));
  for (const id of [...gefunden]) {
    const p = baum.personen[id]!;
    for (const f of familienVon(baum, p)) {
      const partner = partnerIn(baum, f, p);
      // Partner nur bei der Person selbst und ihren Nachkommen; bei den Vorfahren sind sie schon als Eltern dabei.
      if (partner) gefunden.add(partner.id);
    }
  }
  return gefunden.size - 1;
}

/** Personen, bei denen der Stammbaum viel zeigt; von einem Paar nur eine, sonst wären die Vorschläge fast gleich. */
export function vorschlaegeStammperson(baum: Stammbaum, hoechstens = 4): { person: Person; angehoerige: number }[] {
  const gereiht = Object.values(baum.personen)
    .map((person) => ({ person, angehoerige: zaehleAngehoerige(baum, person) }))
    .sort((a, b) => b.angehoerige - a.angehoerige);
  const gewaehlt: typeof gereiht = [];
  const vergeben = new Set<string>();
  for (const v of gereiht) {
    if (gewaehlt.length === hoechstens) break;
    if (vergeben.has(v.person.id)) continue;
    gewaehlt.push(v);
    familienVon(baum, v.person).flatMap(partnerIds).forEach((id) => vergeben.add(id));
  }
  return gewaehlt;
}

const startpersonen = new WeakMap<Stammbaum["personen"], string | undefined>();

/** Bei wem der Stammbaum beginnt: die gewählte Stammperson, sonst jemand mit vielen Angehörigen. */
export function startpersonId(baum: Stammbaum): string | undefined {
  const gewaehlt = baum.meta.stammpersonId;
  if (gewaehlt && gewaehlt in baum.personen) return gewaehlt;
  if (!startpersonen.has(baum.personen)) {
    startpersonen.set(baum.personen, vorschlaegeStammperson(baum, 1)[0]?.person.id);
  }
  return startpersonen.get(baum.personen);
}

const vergleiche = new Intl.Collator("de").compare;

/** Alle Personen nach Nachname, dann Vorname, in Abschnitte nach Anfangsbuchstaben geteilt. */
export function nachAnfangsbuchstaben(personen: Person[]): { buchstabe: string; personen: Person[] }[] {
  const abschnitte = new Map<string, Person[]>();
  const gereiht = [...personen].sort(
    (a, b) =>
      Number(!a.nachname) - Number(!b.nachname) || vergleiche(a.nachname, b.nachname) || vergleiche(a.vorname, b.vorname),
  );
  for (const p of gereiht) {
    // Ä zu A: So stehen die Abschnitte in derselben Reihenfolge wie im Telefonbuch.
    const erster = p.nachname.normalize("NFD").charAt(0).toUpperCase();
    const buchstabe = /[A-Z]/.test(erster) ? erster : "?";
    abschnitte.set(buchstabe, [...(abschnitte.get(buchstabe) ?? []), p]);
  }
  return [...abschnitte].map(([buchstabe, liste]) => ({ buchstabe, personen: liste }));
}

/** Der Name im Stammbaum und alle späteren, etwa durch Hochzeit. */
const nachnamenVon = (p: Person) => new Set([p.nachname, ...(p.namen ?? []).map((n) => n.name)].filter(Boolean));
export const hiessAuch = (p: Person, name: string) => nachnamenVon(p).has(name);

/** Nachnamen mit Anzahl, alphabetisch. Wer mehrere trug, zählt bei jedem. */
export function nachnamen(personen: Person[]): { name: string; anzahl: number }[] {
  const zahl = new Map<string, number>();
  for (const p of personen) for (const name of nachnamenVon(p)) zahl.set(name, (zahl.get(name) ?? 0) + 1);
  return [...zahl].map(([name, anzahl]) => ({ name, anzahl })).sort((a, b) => vergleiche(a.name, b.name));
}
