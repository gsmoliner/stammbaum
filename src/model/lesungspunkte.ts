import { elternVon, ereignis, familienVon, kurzName, lebtVielleicht, partnerIn } from "@/model/abfragen";
import { neueId, type Urheber } from "@/model/bearbeiten";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { fundname, LEERER_FUNDSTAND, uebernimmFund, zeilenZu, zieleVon, type Fund, type Fundstand, type Quelle } from "@/model/funde";
import type { Auftrag, Leseauftrag, Lesung } from "@/model/lesung";
import { gleicherVorname } from "@/model/suche";
import type { EreignisArt, Person, Stammbaum } from "@/model/typen";

/** Ein Punkt, zu dem der Nutzer „Stimmt“ oder „Stimmt nicht“ sagt. */
export interface Punkt {
  id: string;
  titel: string;
  neu: string;
  /** Was jetzt im Stammbaum steht und ersetzt würde. */
  bisher?: string;
  unsicher?: true;
}

export interface Punkte {
  punkte: Punkt[];
  /** Was im Eintrag steht, sich aber nicht mit einem Tippen eintragen lässt. */
  hinweise: string[];
}

const PERSON = "person";
const PARTNER = "partner";

/** Kurz, was über die Person bekannt ist. Verwandte, die noch leben könnten, bleiben draußen. */
export function beauftrage(baum: Stammbaum, person: Person, link: string | undefined): Auftrag {
  const name = (p: Person) => [kurzName(p), ...(p.weitereNamen ?? [])].join(", ");
  const wann = (p: Person, art: EreignisArt) => {
    const e = ereignis(p, art);
    return [e?.datum && zeigeDatum(e.datum), e?.ort].filter(Boolean).join(", ");
  };
  const zeile = (titel: string, wert: string | undefined) => (wert ? [`${titel}: ${wert}`] : []);
  const verstorben = (p: Person | undefined): p is Person => !!p && !lebtVielleicht(p);
  return {
    v: 1,
    personId: person.id,
    bekannt: [
      ...zeile("Person", name(person)),
      ...zeile("Geburt", wann(person, "geburt")),
      ...zeile("Taufe", wann(person, "taufe")),
      ...zeile("Tod", wann(person, "tod")),
      ...elternVon(baum, person).filter(verstorben).flatMap((p) => zeile("Elternteil", name(p))),
      ...familienVon(baum, person).flatMap((f) => {
        const p = partnerIn(baum, f, person);
        return verstorben(p) ? zeile("Verheiratet mit", name(p)) : [];
      }),
    ],
    ...(link && { link }),
    zeit: new Date().toISOString(),
  };
}

/** Dieselben Bausteine wie bei den Funden einer Recherche, nur ohne deren Ablage in Drive. */
function alsFunde(baum: Stammbaum, person: Person, { id, auftrag }: Leseauftrag, lesung: Lesung) {
  const quelle: Quelle = { titel: lesung.titel ?? "Eintrag im Kirchenbuch, vorgelesen", ...(auftrag.link && { link: auftrag.link }) };
  const sicherheit = lesung.unsicher?.length ? ("wahrscheinlich" as const) : ("sicher" as const);
  const grund = { sicherheit, passt: [], abweichend: [], quellen: [quelle] };

  const ehen = familienVon(baum, person).flatMap((f) => partnerIn(baum, f, person) ?? []);
  const mit = lesung.heirat?.mit;
  // Ohne passenden Namen könnte es eine andere Ehe sein.
  const gemeint = mit ? ehen.filter((p) => mit.split(/\s+/).some((wort) => gleicherVorname(p.vorname, wort))) : ehen;
  const partner = lesung.heirat && gemeint.length === 1 ? gemeint[0] : undefined;

  const stand: Fundstand = {
    ...LEERER_FUNDSTAND,
    zuordnung: { [PERSON]: person.id, ...(partner && { [PARTNER]: partner.id }) },
  };
  const selbst: Fund = {
    ...grund, id: `${id}:person`, person: PERSON, vorname: "", nachname: "", angaben: lesung.angaben ?? {},
    ...(partner && { heirat: { ...(lesung.heirat!.datum && { datum: lesung.heirat!.datum }), ...(lesung.heirat!.ort && { ort: lesung.heirat!.ort }), mit: PARTNER } }),
  };
  const eltern = (["vater", "mutter"] as const).flatMap((rolle): (Fund & { rolle: "vater" | "mutter" })[] => {
    const e = lesung[rolle];
    return e ? [{ ...grund, id: `${id}:${rolle}`, zu: PERSON, rolle, vorname: e.vorname, nachname: e.nachname, angaben: e.beruf ? { beruf: e.beruf } : {} }] : [];
  });
  return { stand, selbst, eltern, partner };
}

/** Beide Eltern heißen im Baum nach der Geburt; „neu“ darf nur sein, wer sicher noch nicht dasteht. */
const NEU = "neu";
const ELTERN = { vater: "Vater", mutter: "Mutter" } as const;

export function punkteVon(baum: Stammbaum, person: Person, auftrag: Leseauftrag): Punkte {
  const { lesung } = auftrag;
  if (!lesung?.lesbar) return { punkte: [], hinweise: [] };
  const { stand, selbst, eltern, partner } = alsFunde(baum, person, auftrag, lesung);
  const unsicher = (id: string) => (lesung.unsicher?.includes(id) ? { unsicher: true as const } : {});
  const punkte: Punkt[] = zeilenZu(baum, stand, selbst, `da:${person.id}`).map(({ id, titel, neu, bisher }) => ({ id, titel, neu, ...(bisher && { bisher }), ...unsicher(id) }));
  const hinweise: string[] = [];

  for (const f of eltern) {
    const name = fundname(f);
    const { ziele, aehnliche, besetzt } = zieleVon(baum, stand, f);
    const da = elternVon(baum, person).find((e) => ziele[0]?.wert === `da:${e.id}`);
    if (da) continue;
    if (besetzt) hinweise.push(`${ELTERN[f.rolle]} laut Eintrag: ${name}. Im Stammbaum steht ${kurzName(besetzt)}.`);
    else if (aehnliche.length || ziele[0]?.wert !== NEU) hinweise.push(`${ELTERN[f.rolle]} laut Eintrag: ${name}. Vielleicht steht ${aehnliche[0] ? kurzName(aehnliche[0]) : name} schon im Stammbaum, bitte trage die Verbindung selbst ein.`);
    else punkte.push({ id: f.rolle, titel: `${ELTERN[f.rolle]} (neu im Stammbaum)`, neu: [name, f.angaben.beruf].filter(Boolean).join(", "), ...unsicher(f.rolle) });
  }
  if (lesung.heirat && !partner) {
    const { datum, ort, mit } = lesung.heirat;
    const wann = [datum && zeigeDatum(leseDatum(datum)!), ort].filter(Boolean).join(", ");
    hinweise.push(`Hochzeit laut Eintrag: ${[mit && `mit ${mit}`, wann].filter(Boolean).join(", ")}. Diese Ehe steht so nicht im Stammbaum, bitte trage sie selbst ein.`);
  }
  return { punkte, hinweise };
}

/** Trägt genau einen bestätigten Punkt ein, dazu Quelle und Link. */
export function bestaetige(baum: Stammbaum, personId: string, auftrag: Leseauftrag, punktId: string, wer: Urheber): Stammbaum {
  const person = baum.personen[personId];
  if (!person || !auftrag.lesung) return baum;
  const { stand, selbst, eltern } = alsFunde(baum, person, auftrag, auftrag.lesung);
  // Zwischen Anzeigen und Tippen kann sich etwas geändert haben.
  if (!punkteVon(baum, person, auftrag).punkte.some((p) => p.id === punktId)) return baum;
  const elternteil = eltern.find((f) => f.rolle === punktId);
  if (elternteil) {
    const zeilen = new Set(zeilenZu(baum, stand, elternteil, NEU).map((z) => z.id));
    return uebernimmFund(baum, stand, elternteil, { ziel: NEU, zeilen, neueId: neueId("p") }, wer);
  }
  return uebernimmFund(baum, stand, selbst, { ziel: `da:${personId}`, zeilen: new Set([punktId]), neueId: "" }, wer);
}
