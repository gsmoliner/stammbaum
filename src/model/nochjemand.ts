import { elternVon, ereignis, familienVon, geschwisterVon, kinderVon, kurzName, lebensjahre, nachkommenIds, partnerIn, vorfahrenIds } from "@/model/abfragen";
import { EIGENE_FAMILIE, moeglicheVerwandte, neuePerson, speicherePerson, verknuepfe, verknuepfeGeschwister, type Urheber } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { alleNachnamen } from "@/model/namen";
import { mitNamensluecken, trageEin, trageSicherEin, type Ziel } from "@/model/ergaenzung";
import { abstand, gleicherVorname, vereinfache } from "@/model/suche";
import type { EreignisArt, Geschlecht, Person, Stammbaum } from "@/model/typen";
import { alleinMitKindern, elternteilwort, verknuepfePartner, vornamen } from "@/model/zusammengehoerig";

type Art = "elternteil" | "partner" | "geschwister" | "kind";

/** Nur die nächsten Verwandten: Weiter weg wüsste der Eigentümer nicht, wohin die Person gehört. */
export const ROLLEN = {
  bruder: { name: "Bruder", art: "geschwister", geschlecht: "m" },
  schwester: { name: "Schwester", art: "geschwister", geschlecht: "w" },
  sohn: { name: "Sohn", art: "kind", geschlecht: "m" },
  tochter: { name: "Tochter", art: "kind", geschlecht: "w" },
  partnerin: { name: "Partnerin", art: "partner", geschlecht: "w" },
  partner: { name: "Partner", art: "partner", geschlecht: "m" },
  mutter: { name: "Mutter", art: "elternteil", geschlecht: "w" },
  vater: { name: "Vater", art: "elternteil", geschlecht: "m" },
} as const satisfies Record<string, { name: string; art: Art; geschlecht: Geschlecht }>;
export type Rolle = keyof typeof ROLLEN;

/** „Der hatte doch noch einen Bruder“: jemand, der im Stammbaum vielleicht fehlt. */
export interface NochJemand {
  rolle: Rolle;
  vorname: string;
  nachname: string;
  geburt: string;
  tod: string;
  /** Auch ohne Datum; fehlt bei Briefen aus früheren Fassungen. */
  verstorben?: true;
  /** Woher man es weiß. */
  quelle: string;
  /** Kind aus einer anderen Beziehung. */
  andere: boolean;
  /** Nur für die Bearbeiter des Stammbaums. */
  vertraulich: string;
  /** Bei einem Kind aus dem Baum heraus: in welcher Partnerschaft. */
  familieId?: string;
}

export const LEERE_PERSON: NochJemand = { rolle: "bruder", vorname: "", nachname: "", geburt: "", tod: "", quelle: "", andere: false, vertraulich: "" };

export const LAENGSTES_VERTRAULICHES = 2000;

export const nochJemandDa = (n: NochJemand) => [n.vorname, n.nachname, n.geburt, n.tod, n.quelle, n.vertraulich].some((t) => t.trim()) || !!n.verstorben;

/** Kommt von außen, daher nur Bekanntes übernehmen. */
export function liesNochJemand(o: Record<string, unknown>, text: (w: unknown, n?: number) => string): NochJemand | undefined {
  if (typeof o.rolle !== "string" || !Object.hasOwn(ROLLEN, o.rolle)) return undefined;
  const n: NochJemand = {
    rolle: o.rolle as Rolle,
    vorname: text(o.vorname),
    nachname: text(o.nachname),
    geburt: text(o.geburt),
    tod: text(o.tod),
    ...(o.verstorben === true && { verstorben: true }),
    quelle: text(o.quelle),
    andere: o.andere === true,
    vertraulich: text(o.vertraulich, LAENGSTES_VERTRAULICHES),
    ...(text(o.familieId) && { familieId: text(o.familieId) }),
  };
  return nochJemandDa(n) ? n : undefined;
}

export function verwandteAls(baum: Stammbaum, person: Person, art: Art): Person[] {
  if (art === "elternteil") return elternVon(baum, person);
  if (art === "geschwister") return geschwisterVon(baum, person).map((g) => g.person);
  return familienVon(baum, person).flatMap((f) => (art === "kind" ? kinderVon(baum, f) : (partnerIn(baum, f, person) ?? [])));
}

const HOECHSTENS_AEHNLICHE = 4;

/** Wer im Stammbaum dieselbe Person sein könnte: Name fast gleich, Geburtsjahr passt oder fehlt. */
export const aehnliche = (baum: Stammbaum, person: Person, n: NochJemand): Person[] => aehnlichWie(baum, { ...n, geschlecht: ROLLEN[n.rolle].geschlecht }, person.id);

export function aehnlichWie(baum: Stammbaum, n: Pick<NochJemand, "vorname" | "nachname" | "geburt"> & { geschlecht: Geschlecht }, ausser?: string): Person[] {
  const [vorname] = vereinfache(n.vorname).split(" ");
  if (!vorname) return [];
  const nah = (a: string, b: string) => abstand(a, b) <= (Math.min(a.length, b.length) > 3 ? 1 : 0);
  const nachname = vereinfache(n.nachname);
  const geburt = leseDatum(n.geburt)?.von?.j;
  return Object.values(baum.personen)
    .filter((p) => {
      if (p.id === ausser || (p.geschlecht !== "u" && n.geschlecht !== "u" && p.geschlecht !== n.geschlecht)) return false;
      const vornamen = vereinfache(`${p.vorname} ${p.rufname ?? ""}`).split(" ").filter(Boolean);
      if (!vornamen.some((v) => nah(v, vorname))) return false;
      const nachnamen = alleNachnamen(p).flatMap((x) => vereinfache(x).split(" ")).filter(Boolean);
      if (nachname && nachnamen.length && !nachname.split(" ").some((x) => nachnamen.some((y) => nah(x, y)))) return false;
      const jahr = ereignis(p, "geburt")?.datum?.von?.j;
      return geburt === undefined || jahr === undefined || Math.abs(geburt - jahr) <= 5;
    })
    .slice(0, HOECHSTENS_AEHNLICHE);
}

/** Dürfte `p` in dieser Rolle eingetragen werden? Verhindert Kreise und doppelte Eltern. */
function verknuepfbar(baum: Stammbaum, person: Person, { rolle, andere }: NochJemand, p: Person): boolean {
  const { art } = ROLLEN[rolle];
  if (art === "geschwister") return !p.elternFamilieId && !vorfahrenIds(baum, person.id).has(p.id) && !nachkommenIds(baum, person.id).has(p.id);
  if (art === "elternteil" && elternVon(baum, person).length >= 2) return false;
  // Bei nur einer Partnerschaft kommt ein Kind in diese (`uebernimmNochJemand`).
  const familie = art === "kind" && person.familienIds.length === 1 && !andere ? baum.familien[person.familienIds[0]!] : undefined;
  return moeglicheVerwandte(baum, person, art === "elternteil" ? (rolle as "vater" | "mutter") : art, familie && partnerIn(baum, familie, person)).some((m) => m.id === p.id);
}

/** Wo der Vorschlag hinkönnte, das Wahrscheinlichste zuerst. Ohne Ziel lässt er sich nicht übernehmen. */
export function vorschlagNochJemand(baum: Stammbaum, person: Person, n: NochJemand): { ziele: Ziel[]; aehnliche: Person[] } {
  const { art } = ROLLEN[n.rolle];
  const schonDa = verwandteAls(baum, person, art);
  const wer = (p: Person) => [kurzName(p), lebensjahre(p)].filter(Boolean).join(", ");
  const gleiche = schonDa.filter((p) => gleicherVorname(p.vorname, n.vorname));
  const andere = aehnliche(baum, person, n).filter((p) => !gleiche.includes(p));
  return {
    ziele: [
      ...gleiche.map((p) => ({ wert: `da:${p.id}`, name: `${wer(p)}: schon eingetragen` })),
      ...neueZiele(baum, person, n),
      ...andere.filter((p) => schonDa.includes(p) || verknuepfbar(baum, person, n, p)).map((p) => ({ wert: `da:${p.id}`, name: `Ist ${wer(p)}` })),
    ],
    aehnliche: [...gleiche, ...andere],
  };
}

function neueZiele(baum: Stammbaum, person: Person, n: NochJemand): Ziel[] {
  const { art } = ROLLEN[n.rolle];
  const eltern = elternVon(baum, person);
  if (art === "partner") {
    const wort = elternteilwort(ROLLEN[n.rolle].geschlecht);
    return [{ wert: "neu", name: "Neue Partnerschaft" }, ...alleinMitKindern(baum, person).map(({ familie, kinder }) => ({ wert: `neu:${familie.id}`, name: `Neue Partnerschaft, auch ${wort} von ${vornamen(kinder)}` }))];
  }
  if (art === "elternteil") return eltern.length < 2 ? [{ wert: "neu", name: "Neu eintragen" }] : [];
  if (art === "geschwister") {
    const gleich = { wert: "neu", name: eltern.length ? "Neu, gleiche Eltern" : "Neu, Eltern noch unbekannt" };
    return [gleich, ...(eltern.length > 1 ? eltern.map((e) => ({ wert: `neu-bei:${e.id}`, name: `Neu, nur Kind von ${kurzName(e)}` })) : [])];
  }
  const familien = familienVon(baum, person).sort((a, b) => Number(b.id === n.familieId) - Number(a.id === n.familieId)).map((f) => {
    const partner = partnerIn(baum, f, person);
    return { wert: `neu:${f.id}`, name: `Neu, Kind mit ${partner ? kurzName(partner) : "Unbekannt"}` };
  });
  if (!familien.length) return [{ wert: "neu", name: "Neu eintragen" }];
  const eigenes = { wert: `neu-bei:${person.id}`, name: "Neu, aus einer anderen Beziehung" };
  return n.andere ? [eigenes, ...familien] : [...familien, eigenes];
}

/** Trägt die Person ein. Ist sie schon da, werden nur Lücken gefüllt. */
export function uebernimmNochJemand(baum: Stammbaum, personId: string, n: NochJemand, ziel: string, verborgen: boolean, wer: Urheber): Stammbaum {
  const { art, geschlecht } = ROLLEN[n.rolle];
  const person = baum.personen[personId]!;
  const vertraulich = [n.vertraulich, n.quelle && `Woher: ${n.quelle}`].filter(Boolean).join("\n");
  const luecke = (p: Person, was: EreignisArt, text: string) =>
    ereignis(p, was)?.datum ? p.ereignisse : trageEin(p.ereignisse, was, { datum: leseDatum(text) });
  const ergaenze = (p: Person): Person => {
    const geboren = { ...p, ereignisse: luecke(p, "geburt", n.geburt) };
    const gestorben = luecke(geboren, "tod", n.tod);
    return {
      ...geboren,
      ereignisse: n.verstorben && !ereignis(p, "begraebnis") ? trageSicherEin(gestorben, "tod") : gestorben,
      ...(vertraulich && { vertraulich: [p.vertraulich, vertraulich].filter(Boolean).join("\n\n") }),
    };
  };

  const [weg, id = ""] = ziel.split(":");
  let andere: Person;
  let stand = baum;
  if (weg === "da") {
    const da = baum.personen[id];
    if (!da) return baum;
    andere = ergaenze(mitNamensluecken(da, { ...n, geschlecht }));
    stand = speicherePerson(baum, andere, wer);
    if (verwandteAls(baum, person, art).some((p) => p.id === id)) return stand;
  } else {
    andere = ergaenze(neuePerson({ vorname: n.vorname, nachname: n.nachname, geschlecht, ...(verborgen && { verborgen: true }) }, wer));
  }

  if (art === "elternteil") return verknuepfe(stand, personId, andere, n.rolle as "vater" | "mutter", wer);
  if (art === "partner") return verknuepfePartner(stand, personId, andere, weg === "neu" && id ? [id] : [], wer);
  if (weg === "neu-bei") return verknuepfe(stand, id, andere, "kind", wer, EIGENE_FAMILIE);
  if (art === "geschwister") return verknuepfeGeschwister(stand, personId, andere, wer);
  const einzige = person.familienIds.length === 1 && !n.andere ? person.familienIds[0] : undefined;
  return verknuepfe(stand, personId, andere, "kind", wer, weg === "neu" && id ? id : einzige);
}
