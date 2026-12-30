import { EREIGNIS_NAMEN, partnerIds, vollerName } from "@/model/abfragen";
import type { Urheber } from "@/model/bearbeiten";
import { zeigeDatum } from "@/model/datum";
import { dokumentName, DOKUMENTARTEN } from "@/model/dokumente";
import { ELTERNARTEN, raeumeElternart } from "@/model/elternart";
import { namenstext } from "@/model/namen";
import type { Basis, Besitzer, Datum, Frage, Dokument, Elternart, Ereignis, EreignisArt, Familie, Hof, Kirchenbucheintrag, Medium, Namensaenderung, PapierkorbEintrag, Person, Stammbaum, VerlaufEintrag } from "@/model/typen";
import { besitzertext, FELDER, gleich, NUR_NAME, protokolliere, VERWALTUNG } from "@/model/verlauf";

const ZWEI_GERAETE = "Änderungen von zwei Geräten zusammengeführt";
export const ZWEI_FENSTER = "Änderungen aus zwei Fenstern zusammengeführt";

/** Hier und in Google Drive oder in einem anderen Fenster verschieden geändert. */
export interface Streitfall {
  schluessel: string;
  /** Um wen es geht. */
  wer: string;
  /** Welche Angabe. */
  was: string;
  hier: string;
  dort: string;
}

/** Antwort je Streitfall. */
export type Wahl = Record<string, "hier" | "dort">;

type Teil = "personen" | "familien" | "medien" | "hoefe";
type Felder = Record<string, unknown>;

const LISTEN = new Set(["familienIds", "kinderIds", "medienIds", "dokumentIds", "weitereNamen", "keineBesitzer"]);
/** Davon hat jeder nur eines: Haben beide eines ergänzt, meinen sie dasselbe. */
const EINMALIG = new Set<EreignisArt>(["geburt", "taufe", "firmung", "tod", "begraebnis"]);
const NAMEN: Record<string, string> = {
  ...FELDER,
  ...NUR_NAME,
  elternFamilieId: "Eltern",
  partner1Id: "Partner",
  partner2Id: "Partner",
  datum: "Datum",
  dokument: "Art und Freigabe",
  name: "Hofname",
  lage: "Lage",
  art: "Art",
  besitz: "Besitz",
  besitzer: "Besitzer",
};
const DETAILS = 12;

/**
 * Führt zusammen, was seit dem gemeinsamen Stand `basis` hier und „dort“ (in Google Drive oder in einem anderen Fenster;
 * `text` nennt es im Verlauf) geändert wurde. Verschiedene
 * Angaben kommen beide hinein, auch bei derselben Person. Haben beide dieselbe Angabe geändert, wird nichts still
 * verworfen: Der Fall steht in `streit`, bis `wahl` ihn beantwortet.
 */
export function fuehreZusammen(basis: Stammbaum, hier: Stammbaum, dort: Stammbaum, wer: Urheber, wahl: Wahl = {}, text = ZWEI_GERAETE): { baum: Stammbaum; streit: Streitfall[] } {
  const streit: Streitfall[] = [];

  /** Eine Angabe: Nur einer hat sie geändert, oder der Nutzer entscheidet. */
  function waehle<T>(alt: T, h: T, d: T, fall: () => Streitfall): T {
    if (gleich(h, d) || gleich(h, alt)) return d;
    if (gleich(d, alt)) return h;
    const f = fall();
    if (!wahl[f.schluessel]) streit.push(f);
    return wahl[f.schluessel] === "hier" ? h : d;
  }

  const nenne = (teil: Teil, id: string): string => {
    const finde = <T,>(lies: (b: Stammbaum) => T | undefined) => lies(hier) ?? lies(dort) ?? lies(basis);
    if (teil === "personen") return vollerName(finde((b) => b.personen[id])!);
    if (teil === "medien") return dokumentName(finde((b) => b.medien[id])!);
    if (teil === "hoefe") return `Hof ${finde((b) => b.hoefe?.[id])!.name}`;
    const f = finde((b) => b.familien[id])!;
    const namen = (ids: string[]) => ids.flatMap((p) => finde((b) => b.personen[p]) ?? []).map(vollerName).join(" und ");
    return `Familie ${namen(partnerIds(f)) || namen(f.kinderIds) || "ohne Namen"}`;
  };

  const zeige = (feld: string, wert: unknown): string => {
    if (feld === "verborgen") return wert ? "ausgeblendet" : "sichtbar";
    if (feld === "unverheiratet") return wert ? "ja" : "keine Angabe";
    if (wert === undefined || wert === "") return "keine Angabe";
    if (feld === "datum") return zeigeDatum(wert as Datum);
    if (feld === "geschlecht") return { m: "männlich", w: "weiblich", u: "unbekannt" }[wert as "m" | "w" | "u"];
    if (feld === "elternFamilieId" || feld === "weitereElternFamilieId") return nenne("familien", wert as string);
    if (feld === "partner1Id" || feld === "partner2Id" || feld === "stammpersonId") return nenne("personen", wert as string);
    if (feld === "hauptfotoId") return nenne("medien", wert as string);
    if (feld === "dokument") return `${DOKUMENTARTEN[(wert as Dokument).art]}${(wert as Dokument).frei ? ", für Gäste freigegeben" : ""}`;
    return String(wert);
  };

  /** Listen aus Einträgen mit Kennung. `dasselbe` erkennt, wenn beide unabhängig denselben Eintrag ergänzt haben. */
  function eintraege<T extends { id: string }>(
    alt: T[], h: T[], d: T[], ort: { teil: Teil; id: string }, dasselbe: (a: T, b: T) => boolean, was: (e: T) => string, text: (e: T | undefined) => string,
  ): T[] {
    const neu = (liste: T[]) => liste.filter((e) => !alt.some((a) => a.id === e.id));
    const angeglichen = h.map((e) => {
      const zwilling = neu(h).includes(e) && neu(d).find((x) => dasselbe(e, x));
      return zwilling ? { ...e, id: zwilling.id } : e;
    });
    const ids = [...new Set([...d, ...angeglichen].map((e) => e.id))];
    return ids.flatMap((eid) => {
      const [a, eh, ed] = [alt, angeglichen, d].map((liste) => liste.find((e) => e.id === eid));
      return (
        waehle(a, eh, ed, () => ({
          schluessel: `${ort.teil}/${ort.id}/${eid}`,
          wer: nenne(ort.teil, ort.id),
          was: was((ed ?? eh)!),
          hier: text(eh),
          dort: text(ed),
        })) ?? []
      );
    });
  }

  const ereignisse = (alt: Ereignis[], h: Ereignis[], d: Ereignis[], ort: { teil: Teil; id: string }) =>
    eintraege(alt, h, d, ort, (a, b) => EINMALIG.has(a.art) && a.art === b.art, (e) => EREIGNIS_NAMEN[e.art], ereignistext);
  const namen = (alt: Namensaenderung[] = [], h: Namensaenderung[] = [], d: Namensaenderung[] = [], ort: { teil: Teil; id: string }) => {
    const liste = eintraege(alt, h, d, ort, (a, b) => a.name === b.name && a.anlass === b.anlass, () => "Namensänderung", (n) => namenstext(n) || "keine Angabe");
    return liste.length ? liste : undefined;
  };
  const kirchenbuch = (alt: Kirchenbucheintrag[] = [], h: Kirchenbucheintrag[] = [], d: Kirchenbucheintrag[] = [], ort: { teil: Teil; id: string }) => {
    const liste = eintraege(alt, h, d, ort, (a, b) => a.link === b.link, () => "Kirchenbuch", (k) => (k ? [k.titel, k.link].filter(Boolean).join(" · ") : "keine Angabe"));
    return liste.length ? liste : undefined;
  };

  const besitzer = (alt: Besitzer[] = [], h: Besitzer[] = [], d: Besitzer[] = [], ort: { teil: Teil; id: string }) =>
    eintraege(alt, h, d, ort, (a, b) => !!a.personId && a.personId === b.personId, () => "Besitzer", (b) => [besitzertext(b), b?.quelle].filter(Boolean).join(" · ") || "keine Angabe");

  const elternArt = (alt: Person["elternArt"] = {}, h: Person["elternArt"] = {}, d: Person["elternArt"] = {}, id: string) => {
    const name = (art: Elternart | undefined) => ELTERNARTEN.find((a) => a.wert === (art ?? ""))!.name;
    const eintraege = Object.keys({ ...d, ...h }).flatMap((e): [string, Elternart][] => {
      const art = waehle(alt[e], h[e], d[e], () => ({
        schluessel: `personen/${id}/elternArt/${e}`, wer: nenne("personen", id), was: `Verhältnis zu ${nenne("personen", e)}`, hier: name(h[e]), dort: name(d[e]),
      }));
      return art ? [[e, art]] : [];
    });
    return eintraege.length ? Object.fromEntries(eintraege) : undefined;
  };

  function datensatz(teil: Teil, id: string, alt: Basis | undefined, h: Basis | undefined, d: Basis | undefined): Basis | undefined {
    if (!h || !d) {
      // Neu auf einer Seite, oder gelöscht. Gelöscht und zugleich geändert entscheidet der Nutzer.
      const da = h ?? d;
      if (!alt || !da) return da;
      const anders = geaendert(alt, da);
      if (!anders.length) return undefined;
      const text = `geändert (${[...new Set(anders.map((f) => (f === "ereignisse" ? "Lebensdaten" : (NAMEN[f] ?? "Verknüpfung"))))].join(", ")})`;
      const fall = { schluessel: `${teil}/${id}`, wer: nenne(teil, id), was: "Behalten oder löschen?", hier: h ? text : "gelöscht", dort: d ? text : "gelöscht" };
      if (!wahl[fall.schluessel]) streit.push(fall);
      return wahl[fall.schluessel] === "hier" ? h : d;
    }
    const [a, fh, fd] = [alt ?? {}, h, d] as unknown as [Felder, Felder, Felder];
    const neu: Felder = {};
    for (const f of new Set([...Object.keys(fd), ...Object.keys(fh)])) {
      if (VERWALTUNG.has(f)) continue;
      const wert =
        f === "ereignisse" ? ereignisse((a[f] ?? []) as Ereignis[], (fh[f] ?? []) as Ereignis[], (fd[f] ?? []) as Ereignis[], { teil, id })
        : f === "namen" ? namen(a[f] as Namensaenderung[], fh[f] as Namensaenderung[], fd[f] as Namensaenderung[], { teil, id })
        : f === "kirchenbuch" ? kirchenbuch(a[f] as Kirchenbucheintrag[], fh[f] as Kirchenbucheintrag[], fd[f] as Kirchenbucheintrag[], { teil, id })
        : f === "besitzer" ? besitzer(a[f] as Besitzer[], fh[f] as Besitzer[], fd[f] as Besitzer[], { teil, id })
        : f === "elternArt" ? elternArt(a[f] as Person["elternArt"], fh[f] as Person["elternArt"], fd[f] as Person["elternArt"], id)
        : LISTEN.has(f) ? mische(a[f] as string[], fh[f] as string[], fd[f] as string[])
        : waehle(a[f], fh[f], fd[f], () => ({
            schluessel: `${teil}/${id}/${f}`,
            wer: nenne(teil, id),
            was: NAMEN[f] ?? (f === "notiz" ? "Notiz" : f),
            hier: zeige(f, fh[f]),
            dort: zeige(f, fd[f]),
          }));
      if (wert !== undefined) neu[f] = wert;
    }
    const fertig = { ...neu, id, rev: Math.max(h.rev, d.rev) + 1, geaendert: wer.zeit, geaendertVon: wer.von, ...(d.gedcomId && { gedcomId: d.gedcomId }) };
    return geaendert(d, fertig).length === 0 ? d : geaendert(h, fertig).length === 0 ? h : fertig;
  }

  const fuehre = <T extends Basis>(teil: Teil): Record<string, T> => {
    const [a, h, d] = [basis, hier, dort].map((b) => (b[teil] ?? {}) as unknown as Record<string, T>) as [Record<string, T>, Record<string, T>, Record<string, T>];
    return Object.fromEntries(
      [...new Set([...Object.keys(d), ...Object.keys(h)])].flatMap((id) => {
        const wert = datensatz(teil, id, a[id], h[id], d[id]) as T | undefined;
        return wert ? [[id, wert]] : [];
      }),
    );
  };

  const medien = fuehre<Medium>("medien");
  const { personen, familien } = gleicheAn(fuehre<Person>("personen"), fuehre<Familie>("familien"), medien);
  const hoefe = Object.fromEntries(Object.entries(fuehre<Hof>("hoefe")).map(([id, h]) => [id, h.medienIds.every((m) => m in medien) ? h : { ...h, medienIds: h.medienIds.filter((m) => m in medien) }]));
  const meta = { ...dort.meta, geaendert: wer.zeit };
  meta.titel = waehle(basis.meta.titel, hier.meta.titel, dort.meta.titel, () => ({ schluessel: "titel", wer: "Stammbaum", was: "Name", hier: hier.meta.titel, dort: dort.meta.titel }));
  const stamm = [basis, hier, dort].map((b) => b.meta.stammpersonId) as [string?, string?, string?];
  const stammperson = waehle(...(stamm as [string | undefined, string | undefined, string | undefined]), () => ({
    schluessel: "stammperson", wer: "Stammbaum", was: "Beginnt bei", hier: zeige("stammpersonId", stamm[1]), dort: zeige("stammpersonId", stamm[2]),
  }));
  delete meta.stammpersonId;
  if (stammperson && stammperson in personen) meta.stammpersonId = stammperson;

  // Lagen von Orten sind nur Hilfsangaben und lassen sich jederzeit neu setzen.
  const orte = { ...dort.orte };
  for (const [name, ort] of Object.entries(hier.orte)) if (!gleich(ort, basis.orte[name]) && gleich(dort.orte[name], basis.orte[name])) orte[name] = ort;
  for (const name of Object.keys(basis.orte)) if (!hier.orte[name] && gleich(dort.orte[name], basis.orte[name])) delete orte[name];

  const baum: Stammbaum = {
    ...dort,
    meta,
    personen,
    familien,
    medien,
    ...((hier.hoefe || dort.hoefe) && { hoefe }),
    orte,
    papierkorb: papierkorb(basis, hier, dort).filter((e) => !(kennung(e) in { person: personen, familie: familien, medium: medien, hof: hoefe }[e.art])),
    ignorierteHinweise: mische(basis.ignorierteHinweise, hier.ignorierteHinweise, dort.ignorierteHinweise)!,
  };
  const fragen = mischeFragen(basis.fragen, hier.fragen, dort.fragen);
  if (fragen.length) baum.fragen = fragen;
  else delete baum.fragen;
  return { baum: vermerke(baum, hier, dort, wer, text), streit };
}

/** Ein Eintrag für alles von hier: Die einzelnen Rückwege gälten nur für den Stand ohne die Änderungen von dort. */
function vermerke(baum: Stammbaum, hier: Stammbaum, dort: Stammbaum, wer: Urheber, text: string): Stammbaum {
  const schluessel = (v: VerlaufEintrag) => `${v.zeit}/${v.von}/${v.text}`;
  const bekannt = new Set(dort.verlauf.map(schluessel));
  const texte = [...new Set(hier.verlauf.filter((v) => !bekannt.has(schluessel(v))).map((v) => v.text))].slice(0, DETAILS);
  const mit = protokolliere(dort, baum, wer, text);
  if (mit.verlauf === dort.verlauf || !texte.length) return mit;
  return { ...mit, verlauf: [...mit.verlauf.slice(0, -1), { ...mit.verlauf.at(-1)!, details: texte }] };
}

const geaendert = (alt: Basis, neu: Basis): string[] => {
  const [a, n] = [alt, neu] as unknown as [Felder, Felder];
  return [...new Set([...Object.keys(a), ...Object.keys(n)])].filter((f) => !VERWALTUNG.has(f) && f !== "gedcomId" && !gleich(a[f], n[f]));
};

/** Listen ohne Widerspruch: Was einer ergänzt, kommt dazu, was einer entfernt, fällt weg. */
function mische(alt: string[] = [], h: string[] | undefined, d: string[] | undefined): string[] | undefined {
  if (!h && !d) return undefined;
  if (gleich(h ?? [], alt)) return d;
  if (gleich(d ?? [], alt)) return h;
  const [lh, ld] = [h ?? [], d ?? []];
  return [...ld.filter((x) => lh.includes(x) || !alt.includes(x)), ...lh.filter((x) => !ld.includes(x) && !alt.includes(x))];
}

/** Eine Frage lässt sich nur stellen oder abhaken; wer das getan hat, setzt sich durch. */
function mischeFragen(alt: Frage[] = [], h: Frage[] = [], d: Frage[] = []): Frage[] {
  const finde = (liste: Frage[], id: string) => liste.find((f) => f.id === id);
  return [...new Set([...d, ...h].map((f) => f.id))].flatMap((id) => {
    const [a, fh, fd] = [finde(alt, id), finde(h, id), finde(d, id)];
    return (gleich(fh, a) ? fd : fh) ?? [];
  });
}

function ereignistext(e: Ereignis | undefined): string {
  if (!e) return "keine Angabe";
  const { datum, zeit, ort, adresse, telefon, ursache, alter, paten, notiz } = e;
  return [datum && zeigeDatum(datum), zeit, ort, adresse, telefon, ursache, alter && `Alter ${alter}`, paten, notiz].filter(Boolean).join(" · ") || "ohne Angaben";
}

const kennung = ({ art, daten }: PapierkorbEintrag): string => {
  if (art === "person") return (daten as { person: Person }).person.id;
  if (art === "hof") return (daten as Hof).id;
  return art === "familie" ? (daten as Familie).id : (daten as { medium: Medium }).medium.id;
};

function papierkorb(...staende: [Stammbaum, Stammbaum, Stammbaum]): PapierkorbEintrag[] {
  const schluessel = (e: PapierkorbEintrag) => `${e.geloescht}/${e.art}/${kennung(e)}`;
  const [alt, h, d] = staende.map((b) => new Map(b.papierkorb.map((e) => [schluessel(e), e]))) as [Map<string, PapierkorbEintrag>, Map<string, PapierkorbEintrag>, Map<string, PapierkorbEintrag>];
  return [...new Map([...d, ...h])]
    .filter(([k]) => (h.has(k) && d.has(k)) || !alt.has(k))
    .map(([, e]) => e)
    .sort((a, b) => a.geloescht.localeCompare(b.geloescht));
}

/**
 * Beide Enden jeder Verknüpfung passend machen: Hat einer eine Person gelöscht, die der andere eben verknüpft hat,
 * zeigte sonst etwas ins Leere. Für Kinder gilt, was bei der Person steht, für Partner, was bei der Familie steht.
 */
export function gleicheAn(personen: Record<string, Person>, familien: Record<string, Familie>, medien: Record<string, Medium>) {
  const kinder = new Map<string, string[]>();
  const zweitkinder = new Map<string, number>();
  for (const p of Object.values(personen)) {
    if (p.elternFamilieId) kinder.set(p.elternFamilieId, [...(kinder.get(p.elternFamilieId) ?? []), p.id]);
    if (p.weitereElternFamilieId) zweitkinder.set(p.weitereElternFamilieId, (zweitkinder.get(p.weitereElternFamilieId) ?? 0) + 1);
  }
  for (const [id, alt] of Object.entries(familien)) {
    const eigene = kinder.get(id) ?? [];
    const f = { ...alt, kinderIds: [...alt.kinderIds.filter((k) => eigene.includes(k)), ...eigene.filter((k) => !alt.kinderIds.includes(k))] };
    if (f.partner1Id && !personen[f.partner1Id]) delete f.partner1Id;
    if (f.partner2Id && (!personen[f.partner2Id] || f.partner2Id === f.partner1Id)) delete f.partner2Id;
    // Eine Familie aus einer Person verbindet niemanden.
    if (partnerIds(f).length + f.kinderIds.length + (zweitkinder.get(id) ?? 0) < 2) delete familien[id];
    else if (!gleich(f, alt)) familien[id] = f;
  }
  const alsPartner = new Map<string, string[]>();
  for (const f of Object.values(familien)) for (const p of partnerIds(f)) alsPartner.set(p, [...(alsPartner.get(p) ?? []), f.id]);
  for (const [id, alt] of Object.entries(personen)) {
    const eigene = alsPartner.get(id) ?? [];
    const p = {
      ...alt,
      familienIds: [...alt.familienIds.filter((f) => eigene.includes(f)), ...eigene.filter((f) => !alt.familienIds.includes(f))],
      medienIds: alt.medienIds.filter((m) => m in medien),
      ...(alt.dokumentIds && { dokumentIds: alt.dokumentIds.filter((m) => m in medien) }),
    };
    if (p.elternFamilieId && !familien[p.elternFamilieId]) delete p.elternFamilieId;
    if (p.weitereElternFamilieId && (!familien[p.weitereElternFamilieId] || p.weitereElternFamilieId === p.elternFamilieId)) delete p.weitereElternFamilieId;
    // Ohne erstes Elternpaar rückt das zweite nach, sonst stünde die Person im Baum bei niemandem.
    if (p.weitereElternFamilieId && !p.elternFamilieId) {
      const familie = familien[p.weitereElternFamilieId]!;
      familien[familie.id] = { ...familie, kinderIds: [...familie.kinderIds, id] };
      p.elternFamilieId = familie.id;
      delete p.weitereElternFamilieId;
    }
    if (p.hauptfotoId && !p.medienIds.includes(p.hauptfotoId)) delete p.hauptfotoId;
    const sauber = raeumeElternart(p, familien);
    if (!gleich(sauber, alt)) personen[id] = sauber;
  }
  return { personen, familien };
}
