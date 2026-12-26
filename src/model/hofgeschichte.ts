import { elternVon, ereignis, familienVon, partnerIn } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";

/** Wie der Hof an die nächste Person kam. */
export type Uebergabe = "anfang" | "sohn" | "tochter" | "schwiegerkind" | "witwe" | "offen";

/** Ein Abschnitt, den die App nur aus Lebensdaten schätzt; ein Vulgoname allein beweist keinen Besitz. */
export interface Vorschlag {
  /** Fehlt in Zeiten, in denen niemand in Frage kommt. */
  person?: Person;
  von?: number;
  bis?: number;
  wie: Uebergabe;
  /** Woraus das Anfangsjahr geschätzt ist. */
  grund?: "tod" | "heirat" | "geburt";
}

/** So alt muss jemand beim Tod des Vorgängers sein, um den Hof gleich zu übernehmen. */
const ERWACHSEN = 18;
/** Ohne Hochzeit in den üblichen Jahren gilt die frühere Großjährigkeit. */
const GROSSJAEHRIG = 24;
const SPAETE_HEIRAT = 35;

const jahr = (d: { ereignisse: Person["ereignisse"] }, art: "geburt" | "tod" | "heirat") => ereignis(d, art)?.datum?.von?.j;
const heiratsjahr = (baum: Stammbaum, p: Person) => {
  const jahre = familienVon(baum, p).flatMap((f) => jahr(f, "heirat") ?? []);
  return jahre.length ? Math.min(...jahre) : undefined;
};
const nachGeburt = (a: Person, b: Person) => (jahr(a, "geburt") ?? Infinity) - (jahr(b, "geburt") ?? Infinity) || a.id.localeCompare(b.id);
const partnerVon = (baum: Stammbaum, p: Person) => familienVon(baum, p).flatMap((f) => partnerIn(baum, f, p) ?? []);

/** Alle mit diesem Vulgonamen, die nicht auf dem Band stehen, etwa Geschwister, bleiben der Anzeige überlassen. */
export function schlageHofgeschichteVor(baum: Stammbaum, vulgoname: string): Vorschlag[] {
  const alle = Object.values(baum.personen).filter((p) => p.vulgoname === vulgoname).sort(nachGeburt);
  const dabei = new Set(alle.map((p) => p.id));
  /** Kinder mit demselben Vulgonamen; wer selbst wieder solche Kinder oder einen solchen Partner hat, blieb eher am Hof. */
  const kinder = (p: Person) =>
    familienVon(baum, p).flatMap((f) => f.kinderIds).filter((id) => dabei.has(id)).map((id) => baum.personen[id]!).sort(nachGeburt);
  const geblieben = (p: Person) => (kinder(p).length ? 4 : 0) + (partnerVon(baum, p).some((q) => dabei.has(q.id)) ? 2 : 0) + (p.geschlecht === "m" ? 1 : 0);
  const nachfolger = (p: Person) => kinder(p).sort((a, b) => geblieben(b) - geblieben(a) || nachGeburt(a, b))[0];

  const vergeben = new Set<string>();
  const band: Vorschlag[] = [];
  const anfaenge = alle.filter((p) => !elternVon(baum, p).some((e) => dabei.has(e.id)) && !partnerVon(baum, p).some((q) => dabei.has(q.id) && elternVon(baum, q).some((e) => dabei.has(e.id))));
  for (const anfang of anfaenge) {
    // Von Geschwistern nur jemand: Alle tragen den Vulgonamen vom Elternhaus.
    const besser = anfaenge.some((p) => p !== anfang && p.elternFamilieId && p.elternFamilieId === anfang.elternFamilieId && (geblieben(p) - geblieben(anfang) || nachGeburt(anfang, p)) > 0);
    if (vergeben.has(anfang.id) || besser) continue;
    let person: Person | undefined = anfang;
    let vorher: Person | undefined;
    while (person && !vergeben.has(person.id)) {
      // Führt der Weg über eine Tochter und trägt ihr Mann den Vulgonamen, ging der Hof an ihn.
      const mann: Person | undefined = vorher && person.geschlecht === "w" ? partnerVon(baum, person).find((q) => dabei.has(q.id)) : undefined;
      const halter: Person = mann ?? person;
      [person, halter].forEach((p) => vergeben.add(p.id));
      partnerVon(baum, person).filter((q) => dabei.has(q.id)).forEach((q) => vergeben.add(q.id));
      haengeAn(baum, band, halter, vorher, mann ? "schwiegerkind" : person.geschlecht === "w" ? "tochter" : "sohn");
      vorher = halter;
      person = nachfolger(person) ?? (mann && nachfolger(mann));
    }
    const letzter = band.at(-1);
    if (letzter?.person) letzter.bis = jahr(letzter.person, "tod");
  }
  return band.sort((a, b) => (a.von ?? -Infinity) - (b.von ?? -Infinity));
}

function selbstaendig(p: Person, heirat: number | undefined): Pick<Vorschlag, "von" | "grund"> {
  const geburt = jahr(p, "geburt");
  if (heirat !== undefined && (geburt === undefined || heirat - geburt <= SPAETE_HEIRAT)) return { von: heirat, grund: "heirat" };
  if (geburt === undefined) return {};
  return { von: Math.min(geburt + GROSSJAEHRIG, jahr(p, "tod") ?? Infinity), grund: "geburt" };
}

function haengeAn(baum: Stammbaum, band: Vorschlag[], neu: Person, vorher: Person | undefined, wie: Uebergabe) {
  const heirat = heiratsjahr(baum, neu);
  if (!vorher) {
    band.push({ person: neu, wie: "anfang", ...selbstaendig(neu, heirat) });
    return;
  }
  const ende = band.at(-1)!;
  const tod = jahr(vorher, "tod");
  const [geboren, gestorben] = [jahr(neu, "geburt"), jahr(neu, "tod")];
  if (tod === undefined || (gestorben !== undefined && gestorben <= tod)) {
    // Vor dem Tod des Vorgängers übergeben, vermutlich zur Hochzeit.
    ende.bis = heirat;
    band.push({ person: neu, wie, von: heirat, grund: heirat ? "heirat" : undefined });
    return;
  }
  ende.bis = tod;
  if (geboren === undefined || tod - geboren >= ERWACHSEN) {
    band.push({ person: neu, wie, von: tod, grund: "tod" });
    return;
  }
  // Beim Tod des Vorgängers war der Nachfolger noch ein Kind.
  const { von: ab = tod, grund } = selbstaendig(neu, heirat);
  const witwe = partnerVon(baum, vorher).filter((q) => (jahr(q, "tod") ?? Infinity) > tod).sort(nachGeburt).at(-1);
  const bis = Math.min(ab, (witwe && jahr(witwe, "tod")) ?? ab);
  if (witwe) band.push({ person: witwe, wie: "witwe", von: tod, bis, grund: "tod" });
  if (!witwe || bis < ab) band.push({ wie: "offen", von: witwe ? bis : tod, bis: ab });
  band.push({ person: neu, wie, von: ab, grund });
}
