import { elternVon, ereignis, familienVon, geschwisterVon, kinderVon, partnerIn } from "@/model/abfragen";
import { speicherePerson, type Urheber } from "@/model/bearbeiten";
import { zeigeTag } from "@/model/datum";
import { geburtsname, ohneZusatz } from "@/model/namen";
import { abstand, vereinfache } from "@/model/suche";
import type { Datum, Geschlecht, Person, Stammbaum } from "@/model/typen";

/**
 * Vergleich mit Treffern bei WikiTree. Deren Regeln erlauben Apps nicht, die Daten über die Sitzung hinaus zu
 * behalten: In den Stammbaum kommt deshalb höchstens der Link.
 */
export interface WikiPerson {
  id: number;
  /** Name der Seite, etwa „Muster-12“. */
  seite: string;
  vorname: string;
  nachname: string;
  /** Name nach der Heirat. */
  spaeter: string;
  geschlecht: Geschlecht;
  /** „1822-01-14“, Unbekanntes als „00“; leer, wenn gar nichts bekannt ist. */
  geburt: string;
  tod: string;
  geburtsort: string;
  sterbeort: string;
}

export interface Verwandte {
  eltern: WikiPerson[];
  geschwister: WikiPerson[];
  partner: WikiPerson[];
  kinder: WikiPerson[];
}

/** Genau das, was an WikiTree geht. */
export interface Suchangaben {
  vorname: string;
  nachname: string;
  geburt?: number;
  tod?: number;
  /** Geburtsort; nur, wenn der Nutzer ihn selbst eintippt, weil Orte dort oft anders geschrieben sind. */
  ort?: string;
  /** Jahre davor und danach. */
  spielraum: number;
}

export const adresseVon = (p: Pick<WikiPerson, "seite">) => `https://www.wikitree.com/wiki/${encodeURIComponent(p.seite)}`;

/** Nur was als Ehename eingetragen ist, frei („verh. …“) oder als Namensänderung. */
const ehenamen = (p: Person) => [
  ...(p.weitereNamen ?? []).flatMap((n) => /^verh\.?\s+(.+)$/i.exec(n)?.[1] ?? []),
  ...(p.namen ?? []).filter((n) => n.anlass !== "schreibweise").map((n) => n.name),
];
const schreibweisen = (p: Person) => (p.namen ?? []).filter((n) => n.anlass === "schreibweise").map((n) => n.name);

const wann = (p: Person, art: "geburt" | "tod"): Datum | undefined => {
  const d = ereignis(p, art)?.datum ?? ereignis(p, art === "geburt" ? "taufe" : "begraebnis")?.datum;
  return d?.von || d?.bis ? d : undefined;
};
const jahrVon = (d: Datum | undefined) => (d?.von ?? d?.bis)?.j;

/** Wie weit ein Jahr danebenliegen darf. */
function spielraum(d: Datum): number {
  if (d.art === "genau") return 2;
  if (d.art === "zwischen" && d.von && d.bis) return Math.min(20, d.bis.j - d.von.j + 2);
  return d.art === "um" ? 5 : 10;
}

/** Vorschlag für die Suche nach dieser Person. */
export function suchangaben(p: Person): Suchangaben {
  const vorname = p.vorname.trim().split(/[\s,(]+/)[0] ?? "";
  const nachname = ohneZusatz(geburtsname(p) ?? p.nachname);
  const [geburt, tod] = [wann(p, "geburt"), wann(p, "tod")];
  const datum = geburt ?? tod;
  return { vorname, nachname, ...(geburt ? { geburt: jahrVon(geburt) } : tod && { tod: jahrVon(tod) }), spielraum: datum ? spielraum(datum) : SPIELRAUM };
}

/** Bei selbst eingetippten Jahren. */
const SPIELRAUM = 5;

/** Die Felder der Suche, so wie sie am Bildschirm stehen. */
export type Suchfelder = Record<"vorname" | "nachname" | "geburt" | "tod" | "ort", string>;

export const alsFelder = (a?: Suchangaben): Suchfelder => ({
  vorname: a?.vorname ?? "", nachname: a?.nachname ?? "", geburt: String(a?.geburt ?? ""), tod: String(a?.tod ?? ""), ort: a?.ort ?? "",
});

/** Was hinausgeht, oder woran es noch fehlt. */
export function ausFeldern(f: Suchfelder, vorschlag?: Suchangaben): Suchangaben | string {
  const [vorname, nachname, ort] = [f.vorname.trim(), f.nachname.trim(), f.ort.trim()];
  if (!vorname && !nachname) return "Bitte zumindest einen Vornamen oder Nachnamen eingeben.";
  const jahre = [f.geburt.trim(), f.tod.trim()];
  if (jahre.some((j) => j && !/^1\d{3}$|^20\d\d$/.test(j))) return "Bitte das Jahr mit vier Ziffern eingeben, zum Beispiel 1822.";
  const [geburt, tod] = jahre.map((j) => (j ? Number(j) : undefined));
  const wieVorgeschlagen = vorschlag && geburt === vorschlag.geburt && tod === vorschlag.tod;
  return { vorname, nachname, ...(geburt && { geburt }), ...(tod && { tod }), ...(ort && { ort }), spielraum: wieVorgeschlagen ? vorschlag.spielraum : SPIELRAUM };
}

/** Gleicht deutsche, lateinische und slowenische Schreibweisen an: Joseph, Josephus, Josef; Matthias, Mathias. */
const klang = (wort: string) =>
  vereinfache(wort).replace(/ph/g, "f").replace(/ck?/g, "k").replace(/y/g, "i").replace(/th/g, "t").replace(/(.)\1+/g, "$1").replace(/(us|es|is|a|e)$/, "");
const nah = (a: string, b: string) => abstand(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 4 ? 1 : 0);

/** Zwei Namen, die nur so ähnlich sind, dass der Nutzer beide sehen soll: „Josef“ und „Joseph“. */
type Paar = [eigener: string, deren: string];

/** Nennt das ähnlichste Paar: `true`, wenn ein Wort genau übereinstimmt, `undefined`, wenn nichts passt. */
function vergleiche(eigene: string[], deren: string[]): true | Paar | undefined {
  const teile = (namen: string[]) => namen.flatMap((n) => n.split(/[\s\-,()/.]+/)).filter((w) => klang(w).length > 1);
  const [e, d] = [teile(eigene), teile(deren)];
  if (e.some((x) => d.some((y) => vereinfache(x) === vereinfache(y)))) return true;
  for (const x of e) for (const y of d) if (nah(klang(x), klang(y))) return [x, y];
  return undefined;
}

/** `aehnlich` nennt, was nicht genau gleich geschrieben ist; `undefined`, wenn der Name nicht passt. */
export function vergleicheNamen(p: Person, w: WikiPerson): { aehnlich: Paar[] } | undefined {
  if (p.geschlecht !== "u" && w.geschlecht !== "u" && p.geschlecht !== w.geschlecht) return undefined;
  const vorname = vergleiche([p.vorname, p.rufname ?? ""], [w.vorname]);
  // Im Stammbaum steht der Geburtsname. Der spätere Name dort zählt nur gegen einen hier eingetragenen Ehenamen, sonst
  // passt zufällig jede, die in eine ähnlich heißende Familie geheiratet hat.
  const nachname =
    vergleiche([geburtsname(p) ?? p.nachname, ...schreibweisen(p)].map(ohneZusatz), [w.nachname]) ?? vergleiche(ehenamen(p).map(ohneZusatz), [w.spaeter]);
  if (!vorname || !nachname) return undefined;
  return { aehnlich: [vorname, nachname].filter((x) => x !== true) };
}

const teile = (datum: string) => datum.split("-").map(Number) as [number, number, number];

/** Länder und Titel in Ortsangaben sagen nichts darüber, ob es derselbe Ort ist. */
const ALLGEMEIN = new Set(
  "osterreich austria deutschland germany italien italia slowenien slovenia karnten carinthia steiermark styria tirol tyrol salzburg krain carniola kaisertum kaiserreich konigreich herzogtum erzherzogtum heiliges romisches reich holy roman empire austrian duchy of pfarre pfarramt parish sankt saint bezirk land ungarn hungary".split(" "),
);
const orte = (ort: string) => vereinfache(ort).split(" ").filter((w) => w.length >= 4 && !ALLGEMEIN.has(w));

export interface Bewertung {
  punkte: number;
  /** „Geburtstag stimmt überein“ und Ähnliches. */
  passt: string[];
  /** Nur ähnlich geschriebene Namen, hier und dort. */
  aehnlich: Paar[];
  abweichend: string[];
}

function abstandText(tage: number): string {
  const [n, eins, viele] = tage <= 31 ? [tage, "Tag", "Tage"] : tage <= 366 ? [Math.round(tage / 30.4), "Monat", "Monate"] : [Math.round(tage / 365.25), "Jahr", "Jahre"];
  return `${n} ${n === 1 ? eins : viele}`;
}

/** `undefined`, wenn Name oder Daten dagegen sprechen. Ein gleiches Datum bei anderem Namen zählt nie. */
export function bewerte(p: Person, w: WikiPerson): Bewertung | undefined {
  const name = vergleicheNamen(p, w);
  if (!name) return undefined;
  const b: Bewertung = { punkte: 0, passt: [], abweichend: [], aehnlich: name.aehnlich };
  for (const [art, silbe] of [["geburt", "Geburts"], ["tod", "Sterbe"]] as const) {
    const d = wann(p, art);
    if (d && w[art]) {
      const [j, m, t] = teile(w[art]);
      const unterschied = Math.abs(jahrVon(d)! - j);
      if (unterschied > spielraum(d)) return undefined;
      const tag = d.art === "genau" ? d.von : undefined;
      if (tag?.m && tag.t && m && t) {
        const tage = Math.round(Math.abs(Date.UTC(j, m - 1, t) - Date.UTC(tag.j, tag.m - 1, tag.t)) / 86_400_000);
        // Taufe statt Geburt, ein Lesefehler im Kirchenbuch: Kleine Abweichungen sagen kaum etwas.
        b.punkte += !tage ? 4 : tage <= 31 ? 3 : tage <= 366 ? 2 : 1;
        if (tage) b.abweichend.push(`${silbe}tag ${abstandText(tage)} anders`);
        else b.passt.push(`${silbe}tag`);
      } else {
        b.punkte += unterschied ? 1 : 2;
        b.passt.push(unterschied ? `${silbe}jahr ungefähr` : `${silbe}jahr`);
      }
    }
    const eigene = orte(ereignis(p, art)?.ort ?? "");
    const deren = orte(w[art === "geburt" ? "geburtsort" : "sterbeort"]);
    if (!eigene.length || !deren.length) continue;
    const gleich = eigene.some((o) => deren.some((x) => nah(o, x)));
    if (gleich) b.punkte += 2;
    if (gleich) b.passt.push(`${silbe}ort`);
    // Wie weit entfernt, weiß die App nicht; Leute zogen auch um. Daher nur nennen und weiter unten einreihen.
    else b.abweichend.push(`anderer ${silbe}ort`);
  }
  return b;
}

/** Darunter stimmt außer dem Namen kaum etwas überein. */
const GENUG = 3;

export interface Treffer extends Bewertung {
  wer: WikiPerson;
}

export const schluesselFuer = (personId: string, id: number) => `wikitree:${personId}:${id}`;

/** Was passen könnte, das Wahrscheinlichste zuerst; `rest` ist, wo zu wenig übereinstimmt. */
export function ordne(baum: Stammbaum, person: Person, gefunden: WikiPerson[]): { treffer: Treffer[]; rest: WikiPerson[]; abgelehnt: number } {
  const nein = new Set(baum.ignorierteHinweise);
  const offen = gefunden.filter((wer) => !nein.has(schluesselFuer(person.id, wer.id)));
  const treffer = offen
    .flatMap((wer) => {
      const b = bewerte(person, wer);
      return b && b.punkte >= GENUG ? [{ wer, ...b }] : [];
    })
    .sort((a, b) => b.punkte - b.abweichend.length - (a.punkte - a.abweichend.length));
  return { treffer, rest: offen.filter((wer) => !treffer.some((t) => t.wer === wer)), abgelehnt: gefunden.length - offen.length };
}

/** Wer von den nächsten Verwandten im Stammbaum dieselbe Person sein dürfte. */
export function schonDa(baum: Stammbaum, person: Person, art: keyof Verwandte, w: WikiPerson): Person | undefined {
  const familien = familienVon(baum, person);
  const kreis = {
    eltern: () => elternVon(baum, person),
    geschwister: () => geschwisterVon(baum, person).map((g) => g.person),
    partner: () => familien.flatMap((f) => partnerIn(baum, f, person) ?? []),
    kinder: () => familien.flatMap((f) => kinderVon(baum, f)),
  }[art]();
  return kreis.find((p) => {
    const d = wann(p, "geburt");
    return vergleicheNamen(p, w) && (!d || !w.geburt || Math.abs(jahrVon(d)! - teile(w.geburt)[0]) <= spielraum(d));
  });
}

export const zeigeWikidatum = (datum: string) => {
  if (!datum) return "";
  const [j, m, t] = teile(datum);
  return zeigeTag({ j, ...(m && { m }), ...(m && t && { t }) });
};

export const hatLink = (p: Person, w: WikiPerson) => !!p.vertraulich?.split(/\s/).includes(adresseVon(w));

/** Hält nur fest, wo etwas steht. In der vertraulichen Notiz, damit Gäste nichts Ungeprüftes sehen. */
export function merkeLink(baum: Stammbaum, personId: string, w: WikiPerson, wer: Urheber): Stammbaum {
  const p = baum.personen[personId];
  if (!p || hatLink(p, w)) return baum;
  const zeile = `WikiTree, noch zu prüfen: ${adresseVon(w)}`;
  return speicherePerson(baum, { ...p, vertraulich: [p.vertraulich, zeile].filter(Boolean).join("\n") }, wer);
}
