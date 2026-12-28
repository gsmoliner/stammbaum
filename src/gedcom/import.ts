import { datumAusGedcom } from "@/gedcom/datum";
import { istVerweis, klartext, leseZeilen, type Eintrag } from "@/gedcom/zeilen";
import { neueId, type Urheber } from "@/model/bearbeiten";
import { NEUER_TITEL } from "@/model/titel";
import type { Basis, Elternart, Ereignis, EreignisArt, Familie, Medium, NamensAnlass, Person, Stammbaum } from "@/model/typen";
import { pruefeLink } from "@/model/kirchenbuch";
import { ANLAESSE } from "@/model/namen";
import { leererStammbaum } from "@/model/leer";
import { uebernimmHobbys } from "@/model/hobby";
import { uebernimmVulgonamen } from "@/model/vulgo";

/** Ein Punkt der Prüfliste. `gruppe` ist die Überschrift, unter der er erscheint. */
export interface Hinweis {
  gruppe: string;
  text: string;
  personId?: string;
}

export interface Importergebnis {
  baum: Stammbaum;
  hinweise: Hinweis[];
}

export const GRUPPEN = {
  datum: "Daten, die nicht als Datum erkannt wurden",
  unbekannt: "Angaben ohne eigenes Feld, in die Notiz übernommen",
  verknuepfung: "Unklare Verknüpfungen",
  text: "Zeilen, die an den vorigen Text angehängt wurden",
  allein: "Personen ohne Angehörige",
  ohneNamen: "Personen ohne Namen",
  schrift: "Schriftzeichen",
  nichtZugeordnet: "Angaben, die zu keiner Person gehören und nicht übernommen wurden",
} as const;

const EREIGNISSE: Record<string, EreignisArt> = {
  BIRT: "geburt",
  BAPM: "taufe",
  CHR: "taufe",
  CONF: "firmung",
  DEAT: "tod",
  BURI: "begraebnis",
  RESI: "wohnort",
  EVEN: "sonstiges",
  MARR: "heirat",
  DIV: "scheidung",
};

// Ereignisse ohne eigene Art im Datenmodell; die Bezeichnung wandert in die Notiz.
const SONSTIGE: Record<string, string> = {
  ADOP: "Adoption",
  CENS: "Volkszählung",
  CREM: "Feuerbestattung",
  EMIG: "Auswanderung",
  ENGA: "Verlobung",
  FCOM: "Erstkommunion",
  GRAD: "Abschluss",
  IMMI: "Einwanderung",
  NATU: "Einbürgerung",
  ORDN: "Weihe",
  RETI: "Ruhestand",
};

// Verwaltungsangaben des alten Programms ohne Aussage über die Familie.
const VERWALTUNG = new Set(["CHAN", "RIN", "_UID", "SUBM"]);

const ADRESSTEILE = ["ADR1", "ADR2", "ADR3", "CITY", "STAE", "POST", "CTRY"];

/** Nur aus dem eigenen Export; andere Programme kennen diese Angaben nicht. */
const EIGENE = { _VERTRAULICH: "vertraulich", _VERMOEGEN: "vermoegen", _BERUF_VON: "berufVon", _BERUF_BIS: "berufBis", _HOBBY: "hobby" } as const;
const MEHRZEILIG = { TITL: "titel", OCCU: "beruf", EDUC: "ausbildung", RELI: "religion" } as const;

/** Angaben zum Verhältnis zwischen Kind und Eltern; `undefined` heißt leiblich. */
const ELTERNART: Record<string, Elternart | undefined> = {
  natural: undefined, birth: undefined, biological: undefined,
  adopted: "adoptiv", step: "stief", foster: "pflege", unknown: "unbekannt",
};

export class KeinGedcom extends Error {}

export function importiereGedcom(text: string, urheber: Urheber, titel = NEUER_TITEL): Importergebnis {
  const { eintraege, fortgesetzt } = leseZeilen(text);
  if (eintraege[0]?.tag !== "HEAD") throw new KeinGedcom("Die Datei beginnt nicht wie ein Stammbaum.");
  const leser = new Leser(eintraege, urheber, titel);
  leser.lies();
  if (fortgesetzt.length) {
    const nummern = fortgesetzt.slice(0, 20).join(", ") + (fortgesetzt.length > 20 ? " …" : "");
    leser.hinweise.push({ gruppe: GRUPPEN.text, text: `${fortgesetzt.length} Zeilen (Nummer ${nummern})` });
  }
  return { baum: uebernimmHobbys(uebernimmVulgonamen(leser.baum)), hinweise: leser.hinweise };
}

class Leser {
  readonly baum: Stammbaum;
  readonly hinweise: Hinweis[] = [];
  private readonly nachKennung = new Map<string, Eintrag>();
  /** Kennung in der Datei → neue ID */
  private readonly personen = new Map<string, string>();
  private readonly familien = new Map<string, string>();
  private readonly medienNachPfad = new Map<string, string>();
  private readonly benutzt = new Set<string>();

  constructor(
    private readonly eintraege: Eintrag[],
    private readonly urheber: Urheber,
    titel: string,
  ) {
    this.baum = leererStammbaum(titel, urheber.zeit);
    for (const e of eintraege) if (e.kennung) this.nachKennung.set(e.kennung, e);
  }

  lies() {
    // Zuerst alle IDs vergeben: Familien verweisen auf Personen und umgekehrt, in beliebiger Reihenfolge.
    const saetze = { INDI: [] as Eintrag[], FAM: [] as Eintrag[] };
    for (const e of this.eintraege) {
      if (e.tag !== "INDI" && e.tag !== "FAM") continue;
      saetze[e.tag].push(e);
      if (e.kennung) (e.tag === "INDI" ? this.personen : this.familien).set(e.kennung, neueId(e.tag === "INDI" ? "p" : "f"));
    }
    for (const e of saetze.INDI) this.liesPerson(e);
    for (const e of saetze.FAM) this.liesFamilie(e);
    for (const e of saetze.INDI) this.pruefeRueckverweise(e);
    for (const e of saetze.INDI) this.liesElternart(e);
    this.pruefeRest();
  }

  private basis(id: string, kennung?: string): Basis {
    return {
      id,
      rev: 1,
      geaendert: this.urheber.zeit,
      geaendertVon: this.urheber.von,
      ...(kennung && { gedcomId: kennung }),
    };
  }

  private liesPerson(satz: Eintrag) {
    const id = (satz.kennung && this.personen.get(satz.kennung)) || neueId("p");
    const person: Person = {
      ...this.basis(id, satz.kennung),
      vorname: "",
      nachname: "",
      geschlecht: "u",
      ereignisse: [],
      medienIds: [],
      familienIds: [],
    };
    const notizen: string[] = [];
    const reste: string[] = [];
    const weitereNamen: string[] = [];
    let ersterName = true;

    for (const e of satz.kinder) {
      const text = klartext(e);
      if (e.tag === "NAME") {
        const anlass = klartext(e.kinder.find((k) => k.tag === "_ANLASS"));
        if (ersterName) this.liesName(e, person, weitereNamen, reste);
        else if (anlass) this.liesNamensaenderung(e, anlass, person, reste);
        else {
          const name = text.replace(/\s*\/([^/]*)\/\s*/, " $1 ").trim();
          const typ = klartext(e.kinder.find((k) => k.tag === "TYPE")).toLowerCase();
          const zusatz = { maiden: "geb. ", married: "verh. " }[typ] ?? "";
          // Der eigene Export nennt den Vulgonamen zusätzlich so, für andere Programme.
          if (name && !(person.vulgoname && name === `vlg. ${person.vulgoname}`)) weitereNamen.push(zusatz + name);
          const bekannt = zusatz || ["", "aka", "birth"].includes(typ) ? ["TYPE", "GIVN", "SURN"] : ["GIVN", "SURN"];
          this.sammleReste(e, bekannt, "Weiterer Name", reste);
        }
        ersterName = false;
      } else if (e.tag === "SEX") {
        person.geschlecht = text.startsWith("M") ? "m" : text.startsWith("F") ? "w" : "u";
      } else if (e.tag in MEHRZEILIG) {
        const feld = MEHRZEILIG[e.tag as keyof typeof MEHRZEILIG];
        if (text) person[feld] = person[feld] ? `${person[feld]}\n${text}` : text;
        this.sammleReste(e, [], text || e.tag, reste);
      } else if (e.tag === "NOTE") {
        notizen.push(this.notiztext(e));
      } else if (e.tag === "RESN" && text.toLowerCase() === "confidential") {
        person.verborgen = true;
      } else if (e.tag in EIGENE) {
        person[EIGENE[e.tag as keyof typeof EIGENE]] = text;
      } else if (e.tag === "_KIRCHENBUCH" && pruefeLink(text)) {
        const titel = klartext(e.kinder.find((k) => k.tag === "TITL"));
        (person.kirchenbuch ??= []).push({ id: neueId("k"), link: text, ...(titel && { titel }) });
        this.sammleReste(e, ["TITL"], "Kirchenbuch", reste);
      } else if (e.tag === "OBJE") {
        this.liesMedium(e, person, reste);
      } else if (e.tag === "ADDR" || e.tag === "PHON") {
        // Anschrift ohne Wohnort-Ereignis, wie sie manche Programme direkt an die Person hängen.
        const teile = e.kinder.filter((k) => ADRESSTEILE.includes(k.tag));
        const rest = e.kinder.filter((k) => !teile.includes(k));
        const wohnort = { ...e, tag: "RESI", wert: "", kinder: [{ ...e, kinder: teile }, ...rest] };
        const ereignis = this.liesEreignis(wohnort, "wohnort", person.id, reste);
        if (ereignis) person.ereignisse.push(ereignis);
      } else if (e.tag in EREIGNISSE || e.tag in SONSTIGE) {
        const ereignis = this.liesEreignis(e, EREIGNISSE[e.tag] ?? "sonstiges", person.id, reste);
        if (ereignis) person.ereignisse.push(ereignis);
      } else if (e.tag !== "FAMC" && e.tag !== "FAMS" && !VERWALTUNG.has(e.tag)) {
        reste.push(this.alsText(e));
      }
    }

    if (weitereNamen.length) person.weitereNamen = weitereNamen;
    const notiz = this.mitResten(notizen, reste);
    if (notiz) person.notiz = notiz;
    this.baum.personen[id] = person;

    if (reste.length) this.melde("unbekannt", reste.join("; "), id);
    if (!person.vorname && !person.nachname) this.melde("ohneNamen", `Eintrag ${satz.kennung ?? `in Zeile ${satz.zeile}`}`, id);
  }

  private liesName(e: Eintrag, person: Person, weitere: string[], reste: string[]) {
    const [vor = "", nach = "", zusatz = ""] = klartext(e).split("/").map((t) => t.trim());
    const kind = (tag: string) => klartext(e.kinder.find((k) => k.tag === tag));
    person.vorname = kind("GIVN") || vor;
    person.nachname = kind("SURN") || nach;
    if (kind("NPFX")) person.titel = kind("NPFX");
    if (kind("_VULGO")) person.vulgoname = kind("_VULGO");
    const rufname = kind("_RUFNAME") || kind("NICK");
    if (rufname) person.rufname = rufname;
    for (const name of [kind("NSFX") || zusatz, kind("_MARNM") && `verh. ${kind("_MARNM")}`]) if (name) weitere.push(name);
    this.sammleReste(e, ["GIVN", "SURN", "NPFX", "NSFX", "NICK", "_RUFNAME", "_VULGO", "_MARNM", "TYPE"], "Name", reste);
  }

  /** Vom eigenen Export geschrieben; Namen aus anderen Programmen bleiben als „verh. …“ bei den weiteren Namen. */
  private liesNamensaenderung(e: Eintrag, anlass: string, person: Person, reste: string[]) {
    const kind = (tag: string) => e.kinder.find((k) => k.tag === tag);
    const name = klartext(kind("SURN"));
    if (!name) {
      reste.push(this.alsText(e));
      return;
    }
    const wann = kind("_DATE");
    const datum = datumAusGedcom(klartext(wann))?.datum;
    const original = klartext(wann?.kinder.find((k) => k.tag === "_TEXT"));
    (person.namen ??= []).push({
      id: neueId("n"),
      name,
      ...(anlass in ANLAESSE && { anlass: anlass as NamensAnlass }),
      ...(datum && { datum: original ? { ...datum, text: original } : datum }),
    });
    this.sammleReste(e, ["TYPE", "GIVN", "SURN", "_ANLASS", "_DATE"], "Weiterer Name", reste);
  }

  private liesEreignis(e: Eintrag, art: EreignisArt, personId: string | undefined, reste: string[]): Ereignis | undefined {
    const ereignis: Ereignis = { id: neueId("e"), art };
    const notizen: string[] = [];
    if (SONSTIGE[e.tag]) notizen.push(SONSTIGE[e.tag]!);
    const wert = klartext(e);
    if (wert && wert !== "Y") notizen.push(wert);
    const name = SONSTIGE[e.tag] ?? art.charAt(0).toUpperCase() + art.slice(1);
    const ergaenze = (feld: "ort" | "adresse" | "telefon" | "ursache" | "alter" | "zeit", text: string) => {
      if (text) ereignis[feld] = ereignis[feld] ? `${ereignis[feld]}\n${text}` : text;
    };

    for (const k of e.kinder) {
      const text = klartext(k);
      switch (k.tag) {
        case "DATE": {
          const gelesen = datumAusGedcom(text);
          if (ereignis.datum && gelesen) {
            notizen.push(`Weiteres Datum: ${gelesen.datum.text}`);
          } else if (gelesen) {
            const original = klartext(k.kinder.find((x) => x.tag === "_TEXT"));
            ereignis.datum = original ? { ...gelesen.datum, text: original } : gelesen.datum;
            if (!gelesen.sicher) this.melde("datum", `${name}: „${text}“`, personId);
          }
          ergaenze("zeit", klartext(k.kinder.find((x) => x.tag === "TIME")));
          this.sammleReste(k, ["TIME", "_TEXT"], `${name}, Datum`, reste);
          break;
        }
        case "PLAC":
          ergaenze("ort", text);
          this.sammleReste(k, [], `${name}, Ort`, reste);
          break;
        case "ADDR": {
          const teile = k.kinder.filter((x) => ADRESSTEILE.includes(x.tag)).map(klartext);
          // Viele Programme schreiben die Anschrift doppelt: als Text und in Einzelteilen.
          ergaenze("adresse", [text, ...teile.filter((t) => t && !text.includes(t))].filter(Boolean).join("\n"));
          this.sammleReste(k, ADRESSTEILE, `${name}, Adresse`, reste);
          break;
        }
        case "PHON":
          ergaenze("telefon", text);
          break;
        case "CAUS":
          ergaenze("ursache", text);
          break;
        case "AGE":
          ergaenze("alter", text);
          break;
        case "TYPE":
          if (text) notizen.unshift(text);
          break;
        case "NOTE": {
          const notiz = this.notiztext(k);
          const paten = art === "taufe" && /^Taufpaten?:\s*([\s\S]+)$/.exec(notiz)?.[1];
          if (paten) ereignis.paten = ereignis.paten ? `${ereignis.paten}\n${paten}` : paten;
          else if (notiz) notizen.push(notiz);
          break;
        }
        default:
          if (!VERWALTUNG.has(k.tag)) reste.push(`${name}, ${this.alsText(k)}`);
      }
    }
    if (notizen.length) ereignis.notiz = notizen.join("\n");
    // Ein leeres Ereignis sagt nichts aus – außer beim Tod und wenn die Datei es mit „Y“ ausdrücklich bestätigt.
    const leer = Object.keys(ereignis).length === 2;
    return leer && art !== "tod" && wert !== "Y" ? undefined : ereignis;
  }

  private liesMedium(verweis: Eintrag, person: Person, reste: string[]) {
    const e = this.folge(verweis) ?? verweis;
    const datei = e.kinder.find((k) => k.tag === "FILE");
    const pfad = klartext(datei);
    if (!pfad) {
      reste.push(this.alsText(verweis));
      return;
    }
    let id = this.medienNachPfad.get(pfad.toLowerCase());
    if (!id) {
      id = neueId("m");
      this.medienNachPfad.set(pfad.toLowerCase(), id);
      const titel = klartext([...(datei?.kinder ?? []), ...e.kinder].find((k) => k.tag === "TITL"));
      const datum = datumAusGedcom(klartext(e.kinder.find((k) => k.tag === "DATE")))?.datum;
      const medium: Medium = { ...this.basis(id), dateiname: pfad.split(/[\\/]/).at(-1)!, altPfad: pfad };
      if (titel) medium.titel = titel;
      if (datum) medium.datum = datum;
      this.baum.medien[id] = medium;
      this.sammleReste(e, ["FILE", "FORM", "TITL", "DATE", "_PRIM"], `Foto ${medium.dateiname}`, reste);
    }
    if (!person.medienIds.includes(id)) person.medienIds.push(id);
    if ([...verweis.kinder, ...e.kinder].some((k) => k.tag === "_PRIM" && klartext(k) === "Y")) person.hauptfotoId ??= id;
  }

  private liesFamilie(satz: Eintrag) {
    const id = (satz.kennung && this.familien.get(satz.kennung)) || neueId("f");
    const familie: Familie = { ...this.basis(id, satz.kennung), kinderIds: [], ereignisse: [] };
    const notizen: string[] = [];
    const reste: string[] = [];
    const name = `Familie ${satz.kennung ?? `in Zeile ${satz.zeile}`}`;

    for (const e of satz.kinder) {
      if (e.tag === "HUSB" || e.tag === "WIFE" || e.tag === "CHIL") {
        const person = this.baum.personen[this.personen.get(e.wert.trim()) ?? ""];
        if (!person) this.melde("verknuepfung", `${name} verweist auf eine Person, die in der Datei fehlt (${e.wert.trim()}).`);
        else if (e.tag === "CHIL") this.setzeKind(familie, person);
        else this.setzePartner(familie, person, e.tag, name);
      } else if (e.tag === "NOTE") {
        notizen.push(this.notiztext(e));
      } else if (e.tag === "_UNVERHEIRATET" && klartext(e) === "Y") {
        familie.unverheiratet = true;
      } else if (e.tag in EREIGNISSE || e.tag in SONSTIGE) {
        const ereignis = this.liesEreignis(e, EREIGNISSE[e.tag] ?? "sonstiges", undefined, reste);
        if (ereignis) familie.ereignisse.push(ereignis);
      } else if (!VERWALTUNG.has(e.tag) && e.tag !== "NCHI") {
        reste.push(this.alsText(e));
      }
    }

    const notiz = this.mitResten(notizen, reste);
    if (notiz) familie.notiz = notiz;
    const bezug = familie.partner1Id ?? familie.partner2Id ?? familie.kinderIds[0] ?? Object.values(this.baum.personen).find((p) => p.weitereElternFamilieId === id)?.id;
    if (!bezug) {
      this.melde("verknuepfung", `${name} enthält keine Personen und wurde nicht übernommen.`);
      return;
    }
    if (reste.length) this.melde("unbekannt", `${name}: ${reste.join("; ")}`, bezug);
    this.baum.familien[id] = familie;
  }

  private setzePartner(familie: Familie, person: Person, rolle: "HUSB" | "WIFE", name: string) {
    if (familie.partner1Id === person.id || familie.partner2Id === person.id) return;
    const [erste, zweite] = rolle === "HUSB" ? (["partner1Id", "partner2Id"] as const) : (["partner2Id", "partner1Id"] as const);
    const platz = !familie[erste] ? erste : !familie[zweite] ? zweite : undefined;
    if (!platz) {
      this.melde("verknuepfung", `${name} hat mehr als zwei Partner. Diese Person wurde nicht als Partner eingetragen.`, person.id);
      return;
    }
    familie[platz] = person.id;
    person.familienIds.push(familie.id);
  }

  private setzeKind(familie: Familie, person: Person) {
    if (person.elternFamilieId === familie.id || person.weitereElternFamilieId === familie.id) return;
    const erste = this.ersteEltern(person) ?? person.elternFamilieId ?? familie.id;
    if (erste === familie.id) {
      familie.kinderIds.push(person.id);
      person.elternFamilieId = familie.id;
    } else if (!person.weitereElternFamilieId) {
      person.weitereElternFamilieId = familie.id;
    } else {
      this.melde("verknuepfung", `Ist in mehr als zwei Familien als Kind eingetragen. Nicht übernommen wurde Familie ${familie.gedcomId ?? ""}.`, person.id);
    }
  }

  /** Bei mehreren Elternpaaren zählt für den Baum das, das bei der Person zuerst steht. */
  private ersteEltern(person: Person): string | undefined {
    const eltern = this.nachKennung.get(person.gedcomId ?? "")?.kinder.filter((e) => e.tag === "FAMC") ?? [];
    const erste = eltern.find((e) => this.alsKind(e.wert.trim(), person));
    return erste && this.familien.get(erste.wert.trim());
  }

  /** Der Eintrag, mit dem eine Familie diese Person als Kind nennt. */
  private alsKind(familie: string, person: Person): Eintrag | undefined {
    const satz = this.nachKennung.get(familie);
    return satz?.tag === "FAM" ? satz.kinder.find((k) => k.tag === "CHIL" && k.wert.trim() === person.gedcomId) : undefined;
  }

  /** Leiblich, adoptiv, Stief- oder Pflegeeltern: `_FREL`/`_MREL` je Elternteil gehen vor, `PEDI` gilt für beide. */
  private liesElternart(satz: Eintrag) {
    const person = this.baum.personen[this.personen.get(satz.kennung ?? "") ?? ""];
    if (!person) return;
    let genannt = false;
    for (const id of [person.elternFamilieId, person.weitereElternFamilieId]) {
      const familie = id ? this.baum.familien[id] : undefined;
      if (!familie) continue;
      const beiPerson = satz.kinder.find((e) => e.tag === "FAMC" && e.wert.trim() === familie.gedcomId);
      const beiFamilie = this.alsKind(familie.gedcomId ?? "", person);
      const lies = (e: Eintrag | undefined, tag: string) => klartext(e?.kinder.find((k) => k.tag === tag)).toLowerCase();
      const paar = lies(beiPerson, "PEDI");
      const unklar = new Set<string>();
      for (const [elternteil, tag] of [[familie.partner1Id, "_FREL"], [familie.partner2Id, "_MREL"]] as const) {
        const angabe = elternteil && (lies(beiFamilie, tag) || paar);
        if (!angabe) continue;
        genannt = true;
        const art = ELTERNART[angabe];
        if (art) person.elternArt = { ...person.elternArt, [elternteil]: art };
        else if (!(angabe in ELTERNART)) unklar.add(angabe);
      }
      for (const angabe of unklar) {
        this.melde("unbekannt", `Verhältnis zu den Eltern (Familie ${familie.gedcomId ?? ""}): ${angabe}`, person.id);
      }
    }
    if (person.weitereElternFamilieId && !genannt) {
      this.melde("verknuepfung", "Ist in zwei Familien als Kind eingetragen. Beide Elternpaare wurden übernommen, im Baum gelten die ersten. Bitte prüfen, ob beide stimmen.", person.id);
    }
  }

  /** Personen verweisen auch selbst auf Familien. Fehlt die Gegenrichtung, wird sie ergänzt und gemeldet. */
  private pruefeRueckverweise(satz: Eintrag) {
    const person = this.baum.personen[this.personen.get(satz.kennung ?? "") ?? ""];
    if (!person) return;
    for (const e of satz.kinder) {
      if (e.tag !== "FAMC" && e.tag !== "FAMS") continue;
      const kennung = e.wert.trim();
      const familie = this.baum.familien[this.familien.get(kennung) ?? ""];
      if (!familie) {
        this.melde("verknuepfung", `Verweist auf Familie ${kennung}, die in der Datei fehlt.`, person.id);
      } else if (e.tag === "FAMC" && ![person.elternFamilieId, person.weitereElternFamilieId].includes(familie.id)) {
        const voll = person.weitereElternFamilieId;
        this.setzeKind(familie, person);
        if (!voll) this.melde("verknuepfung", `War nur auf einer Seite als Kind von Familie ${kennung} eingetragen und wurde ergänzt.`, person.id);
      } else if (e.tag === "FAMS" && familie.partner1Id !== person.id && familie.partner2Id !== person.id) {
        this.setzePartner(familie, person, person.geschlecht === "w" ? "WIFE" : "HUSB", `Familie ${kennung}`);
        if (person.familienIds.includes(familie.id)) {
          this.melde("verknuepfung", `War nur auf einer Seite als Partner in Familie ${kennung} eingetragen und wurde ergänzt.`, person.id);
        }
      }
    }
  }

  private pruefeRest() {
    for (const p of Object.values(this.baum.personen)) {
      if (!p.elternFamilieId && !p.familienIds.length) this.melde("allein", "Ohne Eltern, Partner und Kinder.", p.id);
    }
    for (const e of this.eintraege) {
      if (["INDI", "FAM", "SUBM", "TRLR"].includes(e.tag)) continue;
      if (e.tag === "HEAD") {
        const zeichensatz = klartext(e.kinder.find((k) => k.tag === "CHAR"));
        if (/^ANSEL$/i.test(zeichensatz)) {
          this.hinweise.push({ gruppe: GRUPPEN.schrift, text: "Die Datei nennt eine sehr alte Kodierung. Bitte Umlaute stichprobenweise prüfen." });
        }
      } else if (!e.kennung || !this.benutzt.has(e.kennung)) {
        this.hinweise.push({ gruppe: GRUPPEN.nichtZugeordnet, text: this.alsText(e) });
      }
    }
  }

  private folge(e: Eintrag): Eintrag | undefined {
    if (!istVerweis(e.wert)) return undefined;
    const ziel = this.nachKennung.get(e.wert.trim());
    if (ziel?.kennung) this.benutzt.add(ziel.kennung);
    return ziel;
  }

  private notiztext(e: Eintrag): string {
    return klartext(this.folge(e) ?? e);
  }

  /** Eintrag samt Unterpunkten lesbar in einer Zeile, z. B. „SOUR Pfarrbuch (PAGE 12)“. */
  private alsText(e: Eintrag, tiefe = 0): string {
    const ziel = tiefe < 3 ? this.folge(e) : undefined;
    const eigene = [...(ziel?.kinder ?? []), ...e.kinder].filter((k) => !VERWALTUNG.has(k.tag));
    const unter = eigene.map((k) => this.alsText(k, tiefe + 1)).join(", ");
    const wert = ziel ? klartext(ziel) : klartext(e);
    return [e.tag, wert, unter && `(${unter})`].filter(Boolean).join(" ");
  }

  private sammleReste(e: Eintrag, bekannt: string[], name: string, reste: string[]) {
    for (const k of e.kinder) {
      if (!bekannt.includes(k.tag) && !VERWALTUNG.has(k.tag)) reste.push(`${name}, ${this.alsText(k)}`);
    }
  }

  private mitResten(notizen: string[], reste: string[]): string {
    const teile = notizen.filter(Boolean);
    if (reste.length) teile.push(`Weitere Angaben aus dem Import:\n${reste.join("\n")}`);
    return teile.join("\n\n");
  }

  private melde(gruppe: keyof typeof GRUPPEN, text: string, personId?: string) {
    this.hinweise.push({ gruppe: GRUPPEN[gruppe], text, ...(personId && { personId }) });
  }
}
