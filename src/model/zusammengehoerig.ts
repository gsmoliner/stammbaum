import { alleElternVon, elternVon, ereignis, familienVon, kinderVon, kurzName, nachkommenIds, nichtLeiblich, partnerIds, partnerIn, vorfahrenIds } from "@/model/abfragen";
import { moeglicheVerwandte, verknuepfe, type Urheber, type Verwandtschaft } from "@/model/bearbeiten";
import { jahreZwischen } from "@/model/datum";
import { ergaebeKreis } from "@/model/kreise";
import type { Familie, Geschlecht, Person, Stammbaum } from "@/model/typen";

/** Wen es beim Eintragen noch betrifft: Wer ein Kind, einen Partner oder einen Elternteil einträgt, soll es nur einmal tun müssen. */

export interface AlleinMitKindern {
  familie: Familie;
  kinder: Person[];
}

/** Kinder, bei denen neben `person` noch kein anderer Elternteil steht, je Familie. */
export const alleinMitKindern = (baum: Stammbaum, person: Person): AlleinMitKindern[] =>
  familienVon(baum, person).flatMap((familie) => {
    const kinder = kinderVon(baum, familie);
    return kinder.length && !partnerIn(baum, familie, person) ? [{ familie, kinder }] : [];
  });

/** Dasselbe, aber nur, wo `partner` dazukommen kann, ohne sein eigener Vorfahr zu werden. */
export const kannDazu = (baum: Stammbaum, person: Person, partner?: Person): AlleinMitKindern[] =>
  alleinMitKindern(baum, person).filter(({ familie }) => !partner || !(partner.id in baum.personen) || !ergaebeKreis(baum, [partner.id], familie.kinderIds));

/** Als was jemand neben `person` bei den Kindern steht. */
export const rolleNeben = (person: Pick<Person, "geschlecht">, partner: Pick<Person, "geschlecht">): "vater" | "mutter" =>
  partner.geschlecht === "m" || (partner.geschlecht === "u" && person.geschlecht === "w") ? "vater" : "mutter";

export const elternteilwort = (g: Geschlecht) => ({ m: "Vater", w: "Mutter", u: "Elternteil" })[g];

const verbinde = (namen: string[]) => (namen.length > 1 ? `${namen.slice(0, -1).join(", ")} und ${namen.at(-1)}` : (namen[0] ?? ""));
export const vornamen = (personen: Person[]) => verbinde(personen.map((p) => p.vorname || kurzName(p)));

/** Der Partner kommt in die Familien, in denen `personId` bisher allein mit Kindern steht; ohne solche entsteht eine neue Partnerschaft. */
export function verknuepfePartner(baum: Stammbaum, personId: string, partner: Person, familienIds: readonly string[], urheber: Urheber): Stammbaum {
  const person = baum.personen[personId];
  const kinder = person ? alleinMitKindern(baum, person).filter(({ familie }) => familienIds.includes(familie.id)).map((a) => a.kinder[0]!) : [];
  if (!kinder.length) return verknuepfe(baum, personId, partner, "partner", urheber);
  return kinder.reduce((stand, kind) => verknuepfe(stand, kind.id, partner, rolleNeben(person!, partner), urheber), baum);
}

const partnerVon = (baum: Stammbaum, person: Person): Person[] => [...new Set(familienVon(baum, person).flatMap((f) => partnerIn(baum, f, person) ?? []))];

/** Steht schon ein Elternteil da, sind dessen Partner die naheliegenden für den anderen. */
export function naheliegendeEltern(baum: Stammbaum, kind: Person, rolle: "vater" | "mutter"): Person[] {
  const [einziger, ...rest] = elternVon(baum, kind);
  if (!einziger || rest.length) return [];
  const passende = new Set(moeglicheVerwandte(baum, kind, rolle).map((p) => p.id));
  return partnerVon(baum, einziger).filter((p) => passende.has(p.id));
}

/** Kommt `elternteil` als Erster dazu: Wer von seinen Partnern könnte der andere Elternteil sein? */
export function andereElternDazu(baum: Stammbaum, kind: Person, elternteil: Person, rolle: "vater" | "mutter"): Person[] {
  if (elternVon(baum, kind).length || !(elternteil.id in baum.personen)) return [];
  const passende = new Set(moeglicheVerwandte(baum, kind, rolle === "vater" ? "mutter" : "vater").map((p) => p.id));
  return partnerVon(baum, elternteil).filter((p) => passende.has(p.id));
}

/** Bruder oder Schwester: noch ohne Eltern und nicht selbst Vorfahr oder Nachkomme. */
export function moeglicheGeschwister(baum: Stammbaum, person: Person): Person[] {
  const gesperrt = new Set([person.id, ...vorfahrenIds(baum, person.id), ...nachkommenIds(baum, person.id)]);
  return Object.values(baum.personen).filter((p) => !gesperrt.has(p.id) && !p.elternFamilieId);
}

/** Warum jemand in dieser Rolle nicht wählbar ist, in wenigen Worten. `elternteil`: gleich, ob Vater oder Mutter. */
export function grundWarumNicht(baum: Stammbaum, person: Person, rolle: Verwandtschaft | "elternteil" | "geschwister", p: Person): string {
  const wer = person.vorname || kurzName(person);
  if (p.id === person.id) return "Das ist die Person selbst";
  const eltern = elternVon(baum, p);
  const schonEltern = `Hat schon Eltern: ${vornamen(eltern)}`;
  if (rolle === "partner") return `Steht schon bei ${wer}`;
  if (rolle === "vater" || rolle === "mutter" || rolle === "elternteil") {
    if (alleElternVon(baum, person).some((e) => e.id === p.id)) return `Steht schon bei den Eltern von ${wer}`;
    if (nachkommenIds(baum, person.id).has(p.id)) return `Stammt selbst von ${wer} ab`;
    if (person.elternFamilieId && p.elternFamilieId === person.elternFamilieId) return `Gehört zu den Geschwistern von ${wer}`;
    if (rolle === "vater" && p.geschlecht === "w") return "Ist als Frau eingetragen";
    if (rolle === "mutter" && p.geschlecht === "m") return "Ist als Mann eingetragen";
    return "Zählt schon zu den Nachkommen";
  }
  if (vorfahrenIds(baum, person.id).has(p.id)) return `Gehört zu den Vorfahren von ${wer}`;
  if (rolle === "geschwister") {
    if (nachkommenIds(baum, person.id).has(p.id)) return `Stammt selbst von ${wer} ab`;
    return eltern.length ? schonEltern : "Lässt sich hier nicht wählen";
  }
  if (partnerVon(baum, person).some((x) => x.id === p.id)) return `Ist mit ${wer} ein Paar`;
  if (eltern.some((e) => e.id === person.id)) return `Steht schon bei den Kindern von ${wer}`;
  const nachfahre = partnerVon(baum, person).find((x) => vorfahrenIds(baum, x.id).has(p.id));
  if (nachfahre) return `Gehört zu den Vorfahren von ${nachfahre.vorname || kurzName(nachfahre)}`;
  return eltern.length ? schonEltern : "Zählt schon zu den Vorfahren";
}

/** Wie „+ Geschwister“ gemeint ist: als Kind derselben Eltern; ohne eingetragene Eltern hängt es an der Person selbst. */
export function geschwisterBezug(baum: Stammbaum, person: Person): { person: Person; art: Verwandtschaft; familieId?: string; geschwister: Person } {
  const [elternteil] = elternVon(baum, person);
  return { person: elternteil ?? person, art: "kind", ...(elternteil && { familieId: person.elternFamilieId }), geschwister: person };
}

export interface FehlenderElternteil {
  familie: Familie;
  kinder: Person[];
  eingetragen: Person;
  moegliche: Person[];
}

const JUENGSTE_ELTERN = 12;

/** Kinder mit nur einem Elternteil, obwohl der einen Partner hat. Meist wurde nur vergessen, beide zu verbinden. */
export function fehlendeElternteile(baum: Stammbaum): FehlenderElternteil[] {
  return Object.values(baum.familien).flatMap((familie) => {
    const [einziger, ...rest] = partnerIds(familie).flatMap((id) => baum.personen[id] ?? []);
    const kinder = kinderVon(baum, familie);
    if (!einziger || rest.length || !kinder.length || kinder.some((k) => nichtLeiblich(k, einziger.id) || k.elternNichtHier)) return [];
    const moegliche = partnerVon(baum, einziger).filter(
      (p) => !ergaebeKreis(baum, [p.id], familie.kinderIds) && !kinder.some((k) => alleElternVon(baum, k).includes(p) || zuJung(p, k)),
    );
    return moegliche.length ? [{ familie, kinder, eingetragen: einziger, moegliche }] : [];
  });
}

/** Wer selbst noch ein Kind oder gar nicht geboren war, wird nicht vorgeschlagen. */
function zuJung(elternteil: Person, kind: Person): boolean {
  const [a, b] = [ereignis(elternteil, "geburt")?.datum, ereignis(kind, "geburt")?.datum];
  if (!a?.von || !b?.von) return false;
  if (b.von.j < a.von.j) return true;
  const alter = jahreZwischen(a, b);
  return !!alter && alter.jahre < JUENGSTE_ELTERN;
}
