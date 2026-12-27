import { alleElternVon, alleKinderVon, ereignis, familienVon, geschwisterVon, kurzName, partnerIn } from "@/model/abfragen";
import { jahreZwischen, sortierwert } from "@/model/datum";
import { elternwort, geschwisterwort, kindwort } from "@/model/elternart";
import type { Ereignis, Geschlecht, Person, Stammbaum } from "@/model/typen";

export interface Zeitpunkt {
  schluessel: string;
  ereignis: Ereignis;
  /** Was geschah, z. B. „Sohn Peter Muster geboren“. */
  text: string;
  /** Andere Person, um die es geht; fehlt bei eigenen Ereignissen. */
  person?: Person;
  /** Alter der Hauptperson, z. B. „24 Jahre“; leer vor der Geburt und nach dem Tod. */
  alter?: string;
}

export interface Umfang {
  kinder: boolean;
  geschwister: boolean;
}

const EIGENE: Record<Ereignis["art"], string> = {
  geburt: "Geboren",
  taufe: "Getauft",
  firmung: "Gefirmt",
  tod: "Gestorben",
  begraebnis: "Begraben",
  wohnort: "Wohnort",
  heirat: "Geheiratet",
  scheidung: "Geschieden",
  sonstiges: "Ereignis",
};

const nach = (g: Geschlecht, m: string, w: string, u: string) => ({ m, w, u })[g];

/** Das Leben einer Person der Reihe nach, auf Wunsch mit Partnern, Kindern, Eltern und Geschwistern. */
export function zeitleiste(baum: Stammbaum, person: Person, umfang: Umfang): Zeitpunkt[] {
  const punkte: Zeitpunkt[] = [];
  const geburt = ereignis(person, "geburt")?.datum;
  const tod = ereignis(person, "tod")?.datum;
  const alterBei = (e: Ereignis): string | undefined => {
    if (!geburt || !e.datum?.von || e.art === "geburt" && person.ereignisse.includes(e)) return undefined;
    if (tod?.von && sortierwert(e.datum.von) > sortierwert(tod.von)) return undefined;
    const alter = jahreZwischen(geburt, e.datum);
    return alter && `${alter.ungefaehr ? "etwa " : ""}${alter.jahre} ${alter.jahre === 1 ? "Jahr" : "Jahre"}`;
  };
  const dazu = (e: Ereignis | undefined, text: string, andere?: Person) => {
    if (e) punkte.push({ schluessel: `${andere?.id ?? ""} ${e.id}`, ereignis: e, text, person: andere, alter: alterBei(e) });
  };
  const leben = (p: Person, wer: string) => {
    dazu(ereignis(p, "geburt"), `${wer} ${kurzName(p)} geboren`, p);
    dazu(ereignis(p, "tod"), `${wer} ${kurzName(p)} gestorben`, p);
  };

  for (const e of person.ereignisse) dazu(e, EIGENE[e.art]);
  for (const f of familienVon(baum, person)) {
    const partner = partnerIn(baum, f, person);
    const mit = partner ? ` ${kurzName(partner)}` : "";
    for (const e of f.ereignisse) dazu(e, e.art === "scheidung" ? `Geschieden von${mit || " …"}` : `${EIGENE[e.art]}${mit && `:${mit}`}`, partner);
    if (!umfang.kinder) continue;
    if (partner) dazu(ereignis(partner, "tod"), `${nach(partner.geschlecht, "Partner", "Partnerin", "Partner/in")}${mit} gestorben`, partner);
    for (const k of alleKinderVon(baum, f)) leben(k, kindwort(k, person));
  }
  if (umfang.geschwister) {
    for (const e of alleElternVon(baum, person)) dazu(ereignis(e, "tod"), `${elternwort(person, e)} ${kurzName(e)} gestorben`, e);
    for (const g of geschwisterVon(baum, person)) leben(g.person, geschwisterwort({ ...g, halb: false }));
  }
  // Gleiches Jahr ohne Tag: Geburt zuerst, Tod und Begräbnis zuletzt.
  const rang = (e: Ereignis) => ({ geburt: 0, taufe: 1, tod: 3, begraebnis: 4 })[e.art as "geburt"] ?? 2;
  const wert = ({ ereignis: e }: Zeitpunkt) => (e.datum?.von ? sortierwert(e.datum.von) : Infinity);
  return punkte.sort((a, b) => {
    const [x, y] = [wert(a), wert(b)];
    return x === y ? rang(a.ereignis) - rang(b.ereignis) : x - y;
  });
}
