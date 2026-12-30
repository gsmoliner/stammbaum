import { alleElternVon, alleKinderVon, ereignis, familienVon, kurzName, lebensjahre, nichtLeiblich, partnerIn } from "@/model/abfragen";
import { doppeltePaare } from "@/model/doppeltepaare";
import { heute, jahreZwischen, sortierwert, zeigeDatum } from "@/model/datum";
import { kreisschluesse } from "@/model/kreise";
import { vereinfache } from "@/model/suche";
import type { Datum, Person, Stammbaum } from "@/model/typen";
import { fehlendeElternteile, vornamen } from "@/model/zusammengehoerig";

export interface Fund {
  /** Enthält die beanstandeten Angaben: Ändern sie sich, gilt ein „Passt so“ nicht mehr. */
  schluessel: string;
  gruppe: string;
  personId: string;
  /** Zweite beteiligte Person, etwa die mögliche Doppelgängerin. */
  andereId?: string;
  /** Dieses Paar steht zweimal da und lässt sich ohne Verlust zusammenlegen. */
  zusammenlegen?: [vonId: string, nachId: string];
  /** Ein Partner des eingetragenen Elternteils, der bei diesem Kind und seinen Geschwistern dazukommen kann. */
  elternteil?: { kindId: string; moegliche: string[] };
  text: string;
}

const JUENGSTE_ELTERN = 12;
const AELTESTE_ELTERN = 60;

/** Frühester und spätester denkbarer Tag; „um“ mit fünf Jahren Spielraum. */
function grenzen(datum: Datum | undefined): [number, number] | undefined {
  if (!datum?.von) return undefined;
  const { von, bis = von } = datum;
  const [frueh, spaet] = [sortierwert(von), sortierwert({ j: bis.j, m: bis.m ?? 12, t: bis.t ?? 31 })];
  switch (datum.art) {
    case "um":
      return [frueh - 50000, spaet + 50000];
    case "vor":
      return [-Infinity, spaet];
    case "nach":
      return [frueh, Infinity];
    default:
      return [frueh, spaet];
  }
}

/** Nur wenn es auch bei unscharfen Daten sicher ist. */
function sicherVor(a: Datum | undefined, b: Datum | undefined): boolean {
  const [x, y] = [grenzen(a), grenzen(b)];
  return !!x && !!y && x[1] < y[0];
}

/** Unstimmige und fehlende Angaben, die schwerwiegenden Gruppen zuerst. */
export function findeLuecken(baum: Stammbaum, stichtag = heute()): Fund[] {
  const personen = Object.values(baum.personen).sort((a, b) => a.nachname.localeCompare(b.nachname, "de") || a.vorname.localeCompare(b.vorname, "de"));
  const reihenfolge = new Map<string, Fund[]>(
    [
      "Eltern und Kinder vertauscht", "Reihenfolge der Daten", "Alter der Eltern", "Widersprüchliches Alter", "Unklare Daten", "Vielleicht doppelt", "Paar doppelt eingetragen", "Zweiter Elternteil fehlt",
      "Neuer Name ohne Partner", "Ohne Verbindung zur Familie", "Ohne Geburtsdatum",
    ].map((g) => [g, []]),
  );
  const melde = (gruppe: string, art: string, person: Person, text: string, werte: (string | undefined)[], andere?: Person) =>
    reihenfolge.get(gruppe)!.push({
      schluessel: [art, person.id, andere?.id, ...werte].filter(Boolean).join("|"),
      gruppe,
      personId: person.id,
      andereId: andere?.id,
      text,
    });

  for (const { kindId, elternteilId } of kreisschluesse(baum)) {
    const [kind, elternteil] = [baum.personen[kindId]!, baum.personen[elternteilId]!];
    melde(
      "Eltern und Kinder vertauscht", "kreis", kind,
      kind === elternteil ? "Steht bei sich selbst als Elternteil. Ändern lässt sich das auf der Personenseite mit „Falsch zugeordnet?“."
        : `Hat ${kurzName(elternteil)} als Elternteil und ist zugleich selbst Vorfahr von ${kurzName(elternteil)}. Ändern lässt sich das auf der Personenseite unter den falschen Eltern mit „Falsch zugeordnet?“.`,
      [], kind === elternteil ? undefined : elternteil,
    );
  }

  for (const p of personen) {
    const geburt = ereignis(p, "geburt")?.datum;
    const todesfall = ereignis(p, "tod");
    const tod = todesfall?.datum;
    const begraben = ereignis(p, "begraebnis")?.datum;

    if (sicherVor(begraben, tod)) {
      melde("Reihenfolge der Daten", "begraebnis", p, `Begräbnis (${zeigeDatum(begraben!)}) vor dem Tod (${zeigeDatum(tod!)})`, [begraben!.text, tod!.text]);
    }
    if (sicherVor(tod, geburt)) {
      melde("Reihenfolge der Daten", "tod", p, `Tod (${zeigeDatum(tod!)}) vor der Geburt (${zeigeDatum(geburt!)})`, [tod!.text, geburt!.text]);
    }

    for (const e of alleElternVon(baum, p)) {
      // Ein Stiefvater kann jünger sein als eine Mutter je wäre, Adoptiveltern älter.
      if (nichtLeiblich(p, e.id)) continue;
      const dann = ereignis(e, "geburt")?.datum;
      const alter = dann && geburt && jahreZwischen(dann, geburt);
      const zuFrueh = sicherVor(geburt, dann);
      if (!zuFrueh && (!alter || (alter.jahre >= JUENGSTE_ELTERN && alter.jahre <= AELTESTE_ELTERN))) continue;
      const text = zuFrueh
        ? `Geboren ${zeigeDatum(dann!)}, also nach dem Kind ${kurzName(p)} (${zeigeDatum(geburt!)})`
        : `Bei der Geburt von ${kurzName(p)} ${alter!.ungefaehr ? "etwa " : ""}${alter!.jahre} Jahre alt`;
      melde("Alter der Eltern", "eltern", e, text, [dann!.text, geburt!.text], p);
    }

    const angabe = /^(\d+)\s*y?$/.exec(todesfall?.alter ?? "")?.[1];
    const gerechnet = geburt && tod && jahreZwischen(geburt, tod);
    // Ein Jahr Unterschied entsteht schon, wenn jemand „im 80. Lebensjahr“ gemeint hat.
    if (angabe && gerechnet && Math.abs(Number(angabe) - gerechnet.jahre) > (gerechnet.ungefaehr ? 5 : 1)) {
      melde("Widersprüchliches Alter", "alter", p, `Eingetragen sind ${angabe} Jahre, aus Geburt und Tod ergeben sich ${gerechnet.jahre}`, [angabe, geburt.text, tod.text]);
    }

    const alle = [...p.ereignisse, ...familienVon(baum, p).filter((f) => (f.partner1Id ?? f.partner2Id) === p.id).flatMap((f) => f.ereignisse)];
    for (const { datum, id } of alle) {
      // Freitext ohne Ziffern („unbekannt“) ist Absicht.
      if (datum?.art === "freitext" && /\d/.test(datum.text)) {
        melde("Unklare Daten", "datum", p, `„${datum.text}“ lässt sich nicht als Datum lesen`, [id, datum.text]);
      } else if (sicherVor(stichtag, datum)) {
        melde("Unklare Daten", "zukunft", p, `${zeigeDatum(datum!)} liegt in der Zukunft`, [id, datum!.text]);
      }
    }

    if (!alleElternVon(baum, p).length && !familienVon(baum, p).some((f) => (f.partner1Id && f.partner2Id) || alleKinderVon(baum, f).length)) {
      melde("Ohne Verbindung zur Familie", "allein", p, "Keine Eltern, Partner oder Kinder eingetragen", []);
    }
    // Steht ein Partner da, fragt die App schon beim Bearbeiten des Namens nach der Hochzeit.
    if (!familienVon(baum, p).some((f) => partnerIn(baum, f, p))) {
      for (const n of p.namen ?? []) {
        if (n.anlass === "heirat") melde("Neuer Name ohne Partner", "heiratsname", p, `„${n.name}“ seit der Hochzeit, aber mit wem, ist nicht eingetragen`, [n.id, n.name]);
      }
    }
    if (!geburt) melde("Ohne Geburtsdatum", "geburt", p, "Kein Geburtsdatum eingetragen", []);
  }
  for (const { familie, kinder, eingetragen, moegliche } of fehlendeElternteile(baum)) {
    const [einer, ...weitere] = moegliche;
    const wer = `Eingetragen ist bei ${vornamen(kinder)} nur ${kurzName(eingetragen)}.`;
    melde(
      "Zweiter Elternteil fehlt", "elternteil", kinder[0]!,
      weitere.length ? `${wer} Ist jemand davon der andere Elternteil?` : `${wer} Ist ${kurzName(einer!)} ${{ m: "der Vater", w: "die Mutter", u: "der andere Elternteil" }[einer!.geschlecht]}?`,
      [familie.id, ...kinder.map((k) => k.id), ...moegliche.map((m) => m.id)],
    );
    reihenfolge.get("Zweiter Elternteil fehlt")!.at(-1)!.elternteil = { kindId: kinder[0]!.id, moegliche: moegliche.map((m) => m.id) };
  }
  for (const [a, b] of doppelte(baum, personen)) {
    melde("Vielleicht doppelt", "doppelt", a, `Gleicher Name: ${kurzName(a)} (${lebensjahre(a)}) und ${kurzName(b)} (${lebensjahre(b)})`, [], b);
  }
  for (const { paar: [a, b], familien, vereinbar } of doppeltePaare(baum)) {
    const [bleibt, ...weitere] = familien;
    for (const f of weitere) {
      melde(
        "Paar doppelt eingetragen", "paar", a,
        vereinbar(f) ? "Die beiden stehen zweimal als Paar da. Beim Zusammenlegen bleiben alle Kinder und Angaben."
          : "Die beiden stehen zweimal als Paar da, mit verschiedenen Angaben zu Hochzeit oder Scheidung. Haben sie zweimal geheiratet, passt das so. Sonst gleiche die Angaben auf der Personenseite an, dann lassen sie sich zusammenlegen.",
        [bleibt!.id, f.id].sort(), b,
      );
      if (vereinbar(f)) reihenfolge.get("Paar doppelt eingetragen")!.at(-1)!.zusammenlegen = [f.id, bleibt!.id];
    }
  }
  return [...reihenfolge.values()].flat();
}

function doppelte(baum: Stammbaum, personen: Person[]): [Person, Person][] {
  const nachName = new Map<string, Person[]>();
  for (const p of personen) {
    if (!p.vorname || !p.nachname) continue;
    const name = vereinfache(`${p.vorname} ${p.nachname}`);
    nachName.set(name, [...(nachName.get(name) ?? []), p]);
  }
  const paare: [Person, Person][] = [];
  for (const gruppe of nachName.values()) {
    gruppe.forEach((a, i) => {
      for (const b of gruppe.slice(i + 1)) if (vielleichtGleich(baum, a, b)) paare.push([a, b]);
    });
  }
  return paare;
}

/** Gleiche Namen vererben sich oft: Eltern und Kind sowie Personen mit klar anderen Daten sind nicht dieselben. */
function vielleichtGleich(baum: Stammbaum, a: Person, b: Person): boolean {
  if (alleElternVon(baum, a).includes(b) || alleElternVon(baum, b).includes(a)) return false;
  let gleich = 0;
  for (const art of ["geburt", "tod"] as const) {
    const [x, y] = [ereignis(a, art)?.datum, ereignis(b, art)?.datum];
    if (!x?.von || !y?.von) continue;
    if (sicherVor(x, y) || sicherVor(y, x)) return false;
    gleich++;
  }
  // Ganz ohne Vergleichsdaten nur melden, wenn einer von beiden gar keine Daten hat.
  return gleich > 0 || !datiert(a) || !datiert(b);
}

const datiert = (p: Person) => p.ereignisse.some((e) => (e.art === "geburt" || e.art === "tod") && e.datum?.von);

export function passtSo(baum: Stammbaum, schluessel: string, zeit: string): Stammbaum {
  return { ...baum, meta: { ...baum.meta, geaendert: zeit }, ignorierteHinweise: [...baum.ignorierteHinweise, schluessel] };
}

export function dochZeigen(baum: Stammbaum, schluessel: string, zeit: string): Stammbaum {
  return { ...baum, meta: { ...baum.meta, geaendert: zeit }, ignorierteHinweise: baum.ignorierteHinweise.filter((s) => s !== schluessel) };
}
