import { alleNachnamen } from "@/model/namen";
import type { Person, Stammbaum } from "@/model/typen";

/**
 * Gleicht alte und neue Schreibweisen an: Müller = Mueller = Muller, Weiß = Weiss, Groß-/Kleinschreibung egal.
 * Beide Seiten der Suche laufen hier durch, daher stört es nicht, dass auch „neue“ verkürzt wird.
 */
export function vereinfache(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([aou])e/g, "$1")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Tippfehler-Abstand; ein Vertauscher („Freidrich“) zählt als ein Fehler. */
export function abstand(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const gleich = a[i - 1] === b[j - 1] ? 0 : 1;
      let wert = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + gleich);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        wert = Math.min(wert, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = wert;
    }
  }
  return d[a.length]![b.length]!;
}

export const gleicherVorname = (a: string, b: string) => {
  const [x, y] = [a, b].map((n) => vereinfache(n).split(" ")[0]);
  return !!x && x === y;
};

// 0 = genau, höher = schlechter, undefined = passt nicht
export function bewerteWort(gesucht: string, wort: string): number | undefined {
  if (wort === gesucht) return 0;
  if (wort.startsWith(gesucht)) return 1;
  // Bei Jahreszahlen und Hausnummern ist eine andere Ziffer kein Tippfehler: 1920 ist nicht 1921.
  if (/^\d+$/.test(gesucht)) return undefined;
  if (gesucht.length >= 3 && wort.includes(gesucht)) return 2;
  const erlaubt = gesucht.length >= 8 ? 2 : gesucht.length >= 4 ? 1 : 0;
  if (!erlaubt) return undefined;
  // Auch halb getippte Namen mit Tippfehler finden: gegen den Wortanfang vergleichen.
  const fehler = Math.min(abstand(gesucht, wort), abstand(gesucht, wort.slice(0, gesucht.length)));
  return fehler <= erlaubt ? 2 + fehler : undefined;
}

const VULGO = /^(vlg|vulgo)$/;

export function suchePersonen(baum: Stammbaum, eingabe: string, hoechstens = 12): Person[] {
  const getippt = vereinfache(eingabe).split(" ").filter(Boolean);
  // „vlg.“ steht überall vor dem Hofnamen, gespeichert ist er ohne. Allein getippt findet es alle mit Hofnamen.
  const ohne = getippt.filter((g) => !VULGO.test(g));
  const mitHof = ohne.length < getippt.length;
  const gesucht = ohne.length ? ohne : getippt;
  if (!gesucht.length) return [];
  const treffer: { person: Person; punkte: number }[] = [];
  for (const person of Object.values(baum.personen)) {
    const jahre = person.ereignisse
      .filter((e) => e.art === "geburt" || e.art === "tod")
      .map((e) => e.datum?.von?.j ?? "");
    const woerter = vereinfache(
      [person.vorname, person.rufname, ...alleNachnamen(person), ...(person.vulgoname ? ["vlg vulgo"] : []), ...jahre].join(" "),
    ).split(" ");
    // Wer nach dem Hof sucht, will zuerst sehen, wer einen hat, und nicht, wer so heißt.
    let punkte = mitHof && !person.vulgoname ? 1 : 0;
    const alle = gesucht.every((g) => {
      const beste = Math.min(...woerter.map((w) => bewerteWort(g, w) ?? Infinity));
      punkte += beste;
      return beste < Infinity;
    });
    if (alle) treffer.push({ person, punkte });
  }
  return treffer
    .sort((a, b) => a.punkte - b.punkte || a.person.vorname.localeCompare(b.person.vorname, "de"))
    .slice(0, hoechstens)
    .map((t) => t.person);
}
