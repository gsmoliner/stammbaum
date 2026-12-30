import { ArrowRight, Check, ChevronLeft, ChevronRight, Plus, Trash2, Undo2, X } from "lucide-react";
import { Fragment, useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import { useBlocker, useNavigate, useParams, useSearchParams } from "react-router";
import { Angehoerige } from "@/components/Angehoerige";
import { DatumFeld } from "@/components/DatumFeld";
import { Fotoleiste } from "@/components/Fotoleiste";
import { NichtGefunden } from "@/components/NichtGefunden";
import { PartnerschaftFelder } from "@/components/PartnerschaftFelder";
import { MitWemFeld } from "@/components/MitWemFeld";
import { GeschlechtWahl, PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Verwerfen } from "@/components/Verwerfen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { gleich } from "@/lib/gleich";
import { useAenderung } from "@/lib/nutzung";
import { useFlach, useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { alleKinderVon, alleOrte, elternVon, EREIGNIS_NAMEN, familienVon, kurzName, partnerIn, partnerschaftenVon, vollerName } from "@/model/abfragen";
import { loeschePerson, neueId, speicherePerson } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { selbstGetippt } from "@/model/ehename";
import { pruefeLink } from "@/model/kirchenbuch";
import type { Heiratsantwort } from "@/model/heirat";
import { GETIPPT, heiratspartner, heiratZumNamen, JEMAND_ANDERES, NEUE_PERSON, PERSON, trageHeiratMitPersonEin, trageNamensheiratEin, WEISS_NICHT, type Heiratspartner } from "@/model/namensheirat";
import { ANLAESSE } from "@/model/namen";
import { hofnamen } from "@/model/hoefe";
import { aendertEtwas, liesPartnerschaft, nurGeaenderteNamen, setzePartnerschaft, zieheNachPaar, type Partnerschaft } from "@/model/partnerschaft";
import { ohneVlg } from "@/model/vulgo";
import type { Ereignis, EreignisArt, Familie, Kirchenbucheintrag, Namensaenderung, NamensAnlass, Person, Stammbaum } from "@/model/typen";
import { useStand } from "@/stand/kontext";
import { schritteHinaus, schritteVorbei, useWeg } from "@/stand/weg";

const FESTE: EreignisArt[] = ["geburt", "taufe", "tod", "begraebnis"];
/** Was am häufigsten fehlt, zuerst. */
const KNOPFFOLGE: EreignisArt[] = ["geburt", "tod", "taufe", "begraebnis"];
const WEITERE: EreignisArt[] = ["sonstiges", "firmung", "wohnort"];
/** Danach stehen unter „Leben“ die Partnerschaften. */
const JUGEND: EreignisArt[] = ["geburt", "taufe", "firmung"];

type Zeile = Omit<Ereignis, "datum"> & { datumText: string };
type Formular = {
  person: Pick<Person, "geschlecht"> & Record<"titel" | "vorname" | "nachname" | "vulgoname" | "rufname" | "beruf" | "berufVon" | "berufBis" | "hobby" | "vermoegen" | "ausbildung" | "religion" | "notiz" | "vertraulich", string>;
  /** Gäste sehen die Person. */
  sichtbar: boolean;
  weitereNamen: string;
  namen: Namenszeile[];
  ereignisse: Zeile[];
  /** Je Familie mit einem Partner; gespeichert ist es beim Paar und gilt deshalb für beide. */
  paare: Record<string, Partnerschaft>;
  kirchenbuch: Required<Kirchenbucheintrag>[];
};
type Entfernt = { stelle: number } & ({ liste: "ereignisse"; zeile: Zeile } | { liste: "namen"; zeile: Namenszeile } | { liste: "kirchenbuch"; zeile: Required<Kirchenbucheintrag> });
type Namenszeile = {
  id: string;
  name: string;
  anlass: NamensAnlass | "";
  datumText: string;
  /** Mit wem, siehe `MitWemFeld`. Ohne Angabe gilt der Vorschlag. */
  hochzeit?: string;
};

const namenszeile = ({ id, name, anlass, datum }: Namensaenderung): Namenszeile => ({ id, name, anlass: anlass ?? "", datumText: datum?.text ?? "" });

/**
 * Die Person hat sich geändert, während das Formular offen ist: durch ein Fenster darin, „Rückgängig“ oder ein anderes
 * Gerät. Angefangenes bleibt, alles Übrige zeigt den neuen Stand. `eigenes`: Es wurde eben hier gespeichert.
 */
function zieheNach(f: Formular, anfang: Formular, neu: Formular, vorher: Person, person: Person, eigenes: boolean): Formular {
  const angaben = Object.entries(neu.person).map(([feld, wert]) => {
    const k = feld as keyof Formular["person"];
    return [k, gleich(f.person[k], anfang.person[k]) ? wert : f.person[k]];
  });
  const nimm = <K extends keyof Formular>(k: K): Formular[K] => (gleich(f[k], anfang[k]) ? neu[k] : f[k]);
  return {
    person: Object.fromEntries(angaben) as Formular["person"],
    sichtbar: nimm("sichtbar"),
    weitereNamen: nimm("weitereNamen"),
    ereignisse: nimm("ereignisse"),
    paare: Object.fromEntries(Object.entries(neu.paare).map(([id, wert]) => [id, f.paare[id] && anfang.paare[id] ? zieheNachPaar(f.paare[id], anfang.paare[id], wert, eigenes) : wert])),
    kirchenbuch: nimm("kirchenbuch"),
    namen: gleich(f.namen, anfang.namen) ? neu.namen : zieheNamenNach(f.namen, vorher.namen, person.namen),
  };
}

/** Eine Heirat, die im selben Formular eingetragen wird, ergänzt Namen; Angefangenes im Formular bleibt. */
function zieheNamenNach(zeilen: Namenszeile[], alt: Namensaenderung[] = [], neu: Namensaenderung[] = []): Namenszeile[] {
  const bleibt = zeilen.flatMap((z) => {
    const [vorher, jetzt] = [alt, neu].map((liste) => liste.find((n) => n.id === z.id));
    if (gleich(vorher, jetzt)) return z;
    return jetzt ? namenszeile(jetzt) : [];
  });
  return [...bleibt, ...neu.filter((n) => !alt.some((a) => a.id === n.id) && !zeilen.some((z) => z.id === n.id)).map(namenszeile)];
}

const paareVon = (baum: Stammbaum, p: Person): Familie[] => partnerschaftenVon(baum, p).filter((f) => partnerIn(baum, f, p));

function ausPerson(baum: Stammbaum, p: Person, paare: Familie[]): Formular {
  const zeile = ({ datum, ...rest }: Ereignis): Zeile => ({
    ...rest,
    // „83y“ ist die Schreibweise der Austauschdatei.
    ...(rest.alter && { alter: rest.alter.replace(/^(\d+)\s*y$/, "$1") }),
    datumText: datum?.text ?? "",
  });
  // Nach der Geburt wird immer gefragt, die übrigen Ereignisse sind Knöpfe. Leer Gebliebenes fällt beim Speichern weg.
  const geburt: Zeile[] = p.ereignisse.some((e) => e.art === "geburt") ? [] : [{ id: neueId("e"), art: "geburt", datumText: "" }];
  return {
    person: {
      titel: p.titel ?? "",
      vorname: p.vorname,
      nachname: p.nachname,
      vulgoname: p.vulgoname ?? "",
      rufname: p.rufname ?? "",
      geschlecht: p.geschlecht,
      beruf: p.beruf ?? "",
      berufVon: p.berufVon ?? "",
      berufBis: p.berufBis ?? "",
      hobby: p.hobby ?? "",
      vermoegen: p.vermoegen ?? "",
      ausbildung: p.ausbildung ?? "",
      religion: p.religion ?? "",
      notiz: p.notiz ?? "",
      vertraulich: p.vertraulich ?? "",
    },
    sichtbar: !p.verborgen,
    weitereNamen: (p.weitereNamen ?? []).join(", "),
    namen: (p.namen ?? []).map(namenszeile),
    kirchenbuch: (p.kirchenbuch ?? []).map((k) => ({ titel: "", ...k })),
    ereignisse: [...p.ereignisse.map(zeile), ...geburt],
    paare: Object.fromEntries(paare.map((f) => [f.id, liesPartnerschaft(baum, f)])),
  };
}

/** Eine eben hinzugefügte, leer gebliebene Zeile ist keine Änderung: Beim Speichern fiele sie ohnehin weg. */
function ohneNeueLeere(baum: Stammbaum, f: Formular, anfang: Formular, paare: Familie[]): Formular {
  const zaehlt = <T extends { id: string }>(alt: T[], leer: (z: T) => boolean) => (z: T) => alt.some((a) => a.id === z.id) || !leer(z);
  return {
    ...f,
    namen: f.namen.filter(zaehlt(anfang.namen, (n) => !n.name.trim() && !n.anlass && !n.datumText.trim())),
    paare: Object.fromEntries(Object.entries(f.paare).map(([id, wert]) => {
      const familie = paare.find((x) => x.id === id);
      return [id, familie && !aendertEtwas(baum, familie, wert) ? anfang.paare[id]! : wert];
    })),
    // „Tod“ ohne Angaben heißt „verstorben, Näheres unbekannt“ und zählt daher.
    ereignisse: f.ereignisse.filter(zaehlt(anfang.ereignisse, (e) => e.art !== "tod" && Object.entries(e).every(([feld, wert]) => feld === "id" || feld === "art" || !wert?.trim()))),
    kirchenbuch: f.kirchenbuch.filter(zaehlt(anfang.kirchenbuch, (k) => !k.link.trim() && !k.titel.trim())),
  };
}

function wendeAn(p: Person, f: Formular): Person {
  const { geschlecht, vorname, nachname, ...freiwillig } = f.person;
  freiwillig.vulgoname = ohneVlg(freiwillig.vulgoname);
  const texte = Object.fromEntries(Object.entries(freiwillig).map(([k, v]) => [k, v.trim() || undefined]));
  const namen = f.weitereNamen.split(",").map((n) => n.trim()).filter(Boolean);
  const aenderungen = f.namen.flatMap(({ id, name, anlass, datumText }): Namensaenderung[] => {
    const datum = leseDatum(datumText);
    return name.trim() ? [{ id, name: name.trim(), ...(anlass && { anlass }), ...(datum && { datum }) }] : [];
  });
  const ereignisse = f.ereignisse.flatMap(({ datumText, ...e }): Ereignis[] => {
    const datum = leseDatum(datumText);
    const { id, art, ...inhalt } = e;
    if (inhalt.alter) inhalt.alter = inhalt.alter.trim().replace(/^(\d+)$/, "$1y");
    const gefuellt = Object.fromEntries(Object.entries(inhalt).filter(([, v]) => v?.trim()));
    // „Tod“ ohne Angaben heißt „verstorben, Näheres unbekannt“; weg kommt es nur mit „Entfernen“.
    const bestand = art === "tod" || p.ereignisse.some((x) => x.id === id && !x.datum && Object.keys(x).length === 2);
    return datum || Object.keys(gefuellt).length || bestand ? [{ id, art, ...gefuellt, ...(datum && { datum }) }] : [];
  });
  const kirchenbuch = f.kirchenbuch.flatMap(({ id, link, titel }): Kirchenbucheintrag[] => {
    const adresse = pruefeLink(link);
    return adresse ? [{ id, link: adresse, ...(titel.trim() && { titel: titel.trim() }) }] : [];
  });
  return {
    ...p,
    ...texte,
    vorname: vorname.trim(),
    nachname: nachname.trim(),
    geschlecht,
    weitereNamen: namen.length ? namen : undefined,
    namen: aenderungen.length ? aenderungen : undefined,
    kirchenbuch: kirchenbuch.length ? kirchenbuch : undefined,
    verborgen: f.sichtbar ? undefined : true,
    ereignisse,
  };
}

export function Bearbeiten() {
  const { id = "" } = useParams();
  const { baum } = useStand();
  const person = baum.personen[id];
  return person ? <PersonFormular key={id} person={person} /> : <NichtGefunden />;
}

function PersonFormular({ person }: { person: Person }) {
  const { baum, aendere, letzteAenderung } = useStand();
  const navigiere = useNavigate();
  const [suche, setzeSuche] = useSearchParams();
  const id = useId();
  const paare = paareVon(baum, person);
  const [anfang, setzeAnfang] = useState(() => ausPerson(baum, person, paare));
  const [form, setzeForm] = useState(anfang);
  const [stand, setzeStand] = useState({ person, paare });
  /** Eben mit „Weiter“ gespeichert: Das Formular beginnt mit dem gespeicherten Stand neu. */
  const [frisch, setzeFrisch] = useState(false);
  // Heirat und Scheidung stehen beim Paar; ändern sie sich, bleibt die Person dieselbe.
  if (stand.person !== person || stand.paare.length !== paare.length || paare.some((f, i) => f !== stand.paare[i])) {
    const neu = ausPerson(baum, person, paare);
    setzeStand({ person, paare });
    setzeAnfang(neu);
    setzeForm(frisch ? neu : zieheNach(form, anfang, neu, stand.person, person, !!letzteAenderung));
    setzeFrisch(false);
  }
  const schmal = useSchmal();
  const gesucht = TEILE.find(([wert]) => wert === suche.get("abschnitt"))?.[0];
  /** Am Handy kommt zuerst die Liste, am PC steht sie immer daneben. */
  const abschnitt = gesucht ?? (schmal ? undefined : "name");
  const [neuesEreignis, setzeNeuesEreignis] = useState("");
  const [loeschen, setzeLoeschen] = useState(false);
  const [abbruch, setzeAbbruch] = useState(false);
  /** Partner, die zu einem Namen durch Heirat noch einzutragen sind, und wohin es danach geht. */
  const [fehlend, setzeFehlend] = useState<{ antworten: { name: string; heirat: Heiratsantwort }[]; dann: () => void }>();
  const [fehler, setzeFehler] = useState<Fehler>();
  const jetzig = ohneNeueLeere(baum, form, anfang, paare);
  const geaendert = !gleich(jetzig, anfang);
  const beende = useAenderung("Person bearbeiten", geaendert);
  const offeneTeile = geaendert ? ungespeichert(jetzig, anfang) : undefined;

  // Als Ref, weil direkt nach dem Speichern weggeführt wird, bevor der neue Zustand gezeichnet ist.
  const darfWeg = useRef(false);
  const sperre = useBlocker(({ currentLocation, nextLocation }) =>
    geaendert && !darfWeg.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!geaendert) return;
    const warne = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warne);
    return () => window.removeEventListener("beforeunload", warne);
  }, [geaendert]);

  const setze = (feld: keyof Formular["person"], wert: string) =>
    setzeForm((f) => ({ ...f, person: { ...f.person, [feld]: wert } }));
  const setzeEreignis = (eid: string, felder: Partial<Zeile>) =>
    setzeForm((f) => ({ ...f, ereignisse: f.ereignisse.map((e) => (e.id === eid ? { ...e, ...felder } : e)) }));
  const setzeName = (nid: string, felder: Partial<Namenszeile>) =>
    setzeForm((f) => ({ ...f, namen: f.namen.map((n) => (n.id === nid ? { ...n, ...felder } : n)) }));
  const setzeKirchenbuch = (kid: string, felder: Partial<Kirchenbucheintrag>) =>
    setzeForm((f) => ({ ...f, kirchenbuch: f.kirchenbuch.map((k) => (k.id === kid ? { ...k, ...felder } : k)) }));
  const namenlos = !form.person.vorname.trim() && !form.person.nachname.trim();
  const text = (feld: Exclude<keyof Formular["person"], "geschlecht">, beschriftung: string) => (
    <Feld id={`${id}-${feld}`} beschriftung={beschriftung}>
      <Input id={`${id}-${feld}`} value={form.person[feld]} onChange={(e) => setze(feld, e.target.value)} autoComplete="off" {...(feld === "vorname" && fehler?.art === "leer" && namenlos && { "aria-invalid": true, "aria-describedby": `${id}-namenlos` })} />
    </Feld>
  );
  const flach = useFlach();
  const weg = useWeg();
  // Am Handy führt „Zurück“ des Geräts so vom Abschnitt zur Liste. Das Formular selbst bleibt dabei stehen.
  const zeige = (wert: Abschnitt) => setzeSuche({ abschnitt: wert }, { replace: !schmal || !!gesucht });
  const zurListe = () => {
    const [pfad, frage] = weg.halte[weg.stelle - 1]?.pfad.split("?") ?? [];
    if (pfad === `/person/${person.id}/bearbeiten` && !frage) void navigiere(-1);
    else setzeSuche({}, { replace: true });
  };
  const kopf = useRef<HTMLHeadingElement>(null);
  const geschichte = useRef<HTMLTextAreaElement>(null);
  const beimOeffnen = useRef(true);
  const weitergegangen = useRef(false);
  useEffect(() => {
    const feld = beimOeffnen.current && gesucht === "geschichte" && geschichte.current;
    beimOeffnen.current = false;
    if (feld) {
      // Weitergeschrieben wird am Ende.
      feld.focus({ preventScroll: true });
      feld.setSelectionRange(feld.value.length, feld.value.length);
      feld.scrollTop = feld.scrollHeight;
      feld.scrollIntoView({ block: "nearest" });
    } else if (gesucht && (schmal || weitergegangen.current)) kopf.current?.focus({ preventScroll: true });
    if (weitergegangen.current) window.scrollTo({ top: 0 });
    weitergegangen.current = false;
  }, [gesucht, schmal]);
  const rahmen = useRef<HTMLFormElement>(null);
  const [gemeldet, setzeGemeldet] = useState(0);
  useEffect(() => {
    if (gemeldet) zeigeFehler(rahmen.current);
  }, [gemeldet, gesucht]);
  // Zurück statt weiter, damit das Formular nicht im Verlauf zwischen den Seiten steht.
  const zurueck = () => {
    const schritte = schritteHinaus(weg);
    void (schritte ? navigiere(schritte) : navigiere(`/person/${person.id}`, { replace: true }));
  };

  const partnerliste = heiratspartner(baum, person);
  const istNeueHeirat = (n: Namenszeile) => n.anlass === "heirat" && !anfang.namen.some((a) => a.id === n.id && a.anlass === "heirat");
  /** Vorgeschlagen wird nur bei einem eben erst eingetragenen Namen und wenn klar ist, mit wem. */
  const vorschlagZu = (n: Namenszeile): string => {
    const [einziger, ...rest] = partnerliste;
    const klar = einziger && !rest.length && !einziger.unverheiratet && !form.namen.some((x) => x.id !== n.id && x.anlass === "heirat");
    return klar && istNeueHeirat(n) ? einziger.familieId : "";
  };
  /** Was beim Speichern gilt; leer, solange nichts gewählt ist. Der Partner kann inzwischen gelöst sein. */
  const mitWem = (n: Namenszeile): string => {
    if (n.anlass !== "heirat") return "";
    const wahl = n.hochzeit ?? vorschlagZu(n);
    return [JEMAND_ANDERES, WEISS_NICHT].includes(wahl) || wahl.startsWith(NEUE_PERSON) || (wahl.startsWith(PERSON) && wahl.slice(PERSON.length) in baum.personen) || partnerliste.some((h) => h.familieId === wahl) ? wahl : "";
  };
  const nurGetippt = (n: Namenszeile) => n.anlass === "heirat" && !!n.hochzeit?.startsWith(GETIPPT);
  const gezeigteWahl = (n: Namenszeile) => (nurGetippt(n) && n.hochzeit) || mitWem(n) || (n.anlass === "heirat" && !istNeueHeirat(n) && heiratZumNamen(baum, person, n.id)) || "";
  const hochzeitstag = (familieId: string) => partnerliste.find((h) => h.familieId === familieId)?.heirat?.datum?.text ?? "";
  /** Mit der Wahl kommt das Datum der eingetragenen Hochzeit ins Feld, sichtbar und noch zu ändern. */
  const aendereName = (n: Namenszeile, felder: Partial<Namenszeile>) => {
    if (felder.anlass !== undefined) {
      const neu = { ...n, ...felder, hochzeit: undefined };
      return setzeName(n.id, { ...felder, hochzeit: undefined, ...(!n.datumText.trim() && { datumText: hochzeitstag(vorschlagZu(neu)) }) });
    }
    if (felder.hochzeit === undefined) return setzeName(n.id, felder);
    const [vorher, jetzt] = [hochzeitstag(gezeigteWahl(n)), hochzeitstag(felder.hochzeit)];
    setzeName(n.id, { ...felder, ...(jetzt ? { datumText: jetzt } : vorher && vorher === n.datumText && { datumText: "" }) });
  };

  /** Was dem Speichern im Weg steht und in welchem Abschnitt es zu beheben ist. */
  const sucheFehler = (): Fehler | undefined => {
    if (!form.person.vorname.trim() && !form.person.nachname.trim()) return { art: "leer", abschnitt: "name", text: "Ohne Namen lässt sich die Person nicht speichern." };
    if (form.namen.some((n) => !n.name.trim() && (n.anlass || n.datumText.trim()))) {
      return { art: "namen", abschnitt: "name", text: "Bitte den neuen Namen eingeben oder die Zeile entfernen." };
    }
    if (form.namen.some((n) => n.name.trim() && !mitWem(n) && (istNeueHeirat(n) || (nurGetippt(n) && n.hochzeit !== GETIPPT)))) {
      return { art: "namen", abschnitt: "name", text: "Bitte bei „Hochzeit mit wem?“ jemanden aus der Liste wählen. Wenn du es nicht weißt, nimm „Weiß ich nicht“." };
    }
    if (form.kirchenbuch.some((k) => (k.link.trim() || k.titel.trim()) && !pruefeLink(k.link))) {
      return { art: "kirchenbuch", abschnitt: "kirchenbuch", text: "Bitte bei jedem Eintrag die ganze Internetadresse einfügen, zum Beispiel https://data.matricula-online.eu/…, oder ihn entfernen." };
    }
    return undefined;
  };
  /** Fehlt etwas, geht es dorthin statt weiter. */
  const pruefe = (): boolean => {
    const fehlt = sucheFehler();
    setzeFehler(fehlt);
    if (!fehlt) return true;
    // Im selben Abschnitt nicht neu aufrufen, sonst rollte die Seite von der Meldung wieder weg.
    if (fehlt.abschnitt !== abschnitt) zeige(fehlt.abschnitt);
    setzeGemeldet((n) => n + 1);
    return false;
  };
  /** Speichert und trägt danach ein, wer bei „Heirat mit wem?“ noch fehlt; erst dann geht es weiter. */
  const sichereUnd = (dann: () => void) => {
    const offen = form.namen.filter((n) => n.name.trim() && (mitWem(n) === JEMAND_ANDERES || mitWem(n).startsWith(NEUE_PERSON)));
    const antworten = offen.map((n) => ({
      name: mitWem(n).startsWith(NEUE_PERSON) ? mitWem(n).slice(NEUE_PERSON.length) : "",
      heirat: { verheiratet: "ja", datum: n.datumText, danach: [selbstGetippt(n.name.trim())] } satisfies Heiratsantwort,
    }));
    if (antworten.length) setzeFrisch(true);
    sichere();
    if (antworten.length) setzeFehlend({ antworten, dann });
    else dann();
  };
  const sichere = () => {
    setzeEntfernt([]);
    if (geaendert) {
      aendere("Gespeichert", (stand, urheber) => {
        // Verwandte können inzwischen ergänzt worden sein, daher vom aktuellen Stand ausgehen.
        const mitPerson = speicherePerson(stand, wendeAn(stand.personen[person.id]!, form), urheber);
        // Nur Berührtes: Was ein anderes Gerät inzwischen beim Paar eingetragen hat, bleibt.
        const mitPaaren = Object.entries(form.paare).reduce((b, [id, wert]) => (gleich(wert, anfang.paare[id]) ? b : setzePartnerschaft(b, id, nurGeaenderteNamen(anfang.paare[id]!, wert), urheber)), mitPerson);
        return form.namen.reduce((b, n) => {
          const familieId = n.name.trim() ? mitWem(n) : "";
          if (familieId.startsWith(PERSON)) return trageHeiratMitPersonEin(b, person.id, familieId.slice(PERSON.length), n.datumText, urheber);
          return familieId in b.familien ? trageNamensheiratEin(b, familieId, n.datumText, urheber) : b;
        }, mitPaaren);
      });
    }
    beende("fertig");
  };
  const naechster = TEILE[TEILE.findIndex(([wert]) => wert === abschnitt) + 1];
  const geheWeiter = () => {
    if (!naechster || !pruefe()) return;
    if (geaendert) setzeFrisch(true);
    sichereUnd(() => {
      weitergegangen.current = true;
      zeige(naechster[0]);
    });
  };
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    if (!pruefe()) return;
    sichereUnd(() => {
      darfWeg.current = true;
      zurueck();
    });
  };
  const bleibe = () => {
    setzeAbbruch(false);
    sperre.reset?.();
  };
  const gehtWeg = abbruch || sperre.state === "blocked";
  /** „Speichern“ anzubieten hilft nicht, solange noch etwas fehlt. */
  const hindernis = gehtWeg ? sucheFehler() : undefined;
  /** Nach der Rückfrage zur Stelle, an der etwas fehlt, statt zurück zum Link, mit dem man wegwollte. */
  const zumFehler = useRef(false);
  /** Nur der Name kommt zurück; was sonst geändert ist, bleibt offen. */
  const holeNamenZurueck = () => {
    setzeFehler(undefined);
    setzeForm((f) => ({ ...f, person: { ...f.person, vorname: anfang.person.vorname, nachname: anfang.person.nachname } }));
  };

  /** Vertippt beim „Entfernen“: Bis zum Speichern steht an derselben Stelle „Rückgängig“. Leere Zeilen gehen ohne Weiteres. */
  const [entfernt, setzeEntfernt] = useState<Entfernt[]>([]);
  const entferne = (liste: Entfernt["liste"], zid: string) => {
    const stelle = form[liste].findIndex((z) => z.id === zid);
    const zeile = form[liste][stelle];
    if (!zeile) return;
    // „Tod“ und ein gewählter Anlass sagen auch ohne Weiteres schon etwas.
    const ausgefuellt = Object.entries(zeile).some(([feld, wert]) => (feld === "art" ? wert === "tod" : feld !== "id" && !!String(wert ?? "").trim()));
    if (ausgefuellt) setzeEntfernt((alt) => [...alt, { liste, stelle, zeile } as Entfernt]);
    setzeForm((f) => ({ ...f, [liste]: f[liste].filter((z) => z.id !== zid) }));
  };
  /** Wurde inzwischen wieder ein Begräbnis hinzugefügt, gäbe es sonst zwei. */
  const holbar = entfernt.filter((e) => !form[e.liste].some((z) => z.id === e.zeile.id || (e.liste === "ereignisse" && FESTE.includes(e.zeile.art) && (z as Zeile).art === e.zeile.art)));
  const mitEntfernten = <L extends Entfernt["liste"]>(liste: L): Formular[L] => {
    const alle = [...form[liste]] as { id: string }[];
    for (const e of holbar.filter((x) => x.liste === liste).reverse()) alle.splice(e.stelle, 0, e.zeile);
    return alle as Formular[L];
  };
  const zurueckholen = (liste: Entfernt["liste"], zid: string) => {
    const e = holbar.find((x) => x.liste === liste && x.zeile.id === zid);
    if (!e) return undefined;
    const was = e.liste === "ereignisse" ? EREIGNIS_NAMEN[e.zeile.art] : e.liste === "namen" ? e.zeile.name.trim() || "Namensänderung" : e.zeile.titel.trim() || "Kirchenbuch-Link";
    return (
      <div key={zid} role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-dashed border-input px-3 py-1">
        <span className="min-w-0 wrap-break-word">{was} ist entfernt.</span>
        <Button
          type="button" variant="link" className="px-1 underline" data-knopf="Rückgängig" autoFocus
          onClick={() => {
            setzeEntfernt((alt) => alt.filter((x) => x.zeile.id !== zid));
            setzeForm((f) => ({ ...f, [liste]: [...f[liste].slice(0, e.stelle), e.zeile, ...f[liste].slice(e.stelle)] }));
          }}
        >
          <Undo2 aria-hidden="true" />
          Rückgängig<span className="sr-only">: {was}</span>
        </Button>
      </div>
    );
  };

  const reihenfolge = [...FESTE.slice(0, 2), "firmung", "wohnort", "sonstiges", ...FESTE.slice(2)];
  const hoefe = hofnamen(baum);
  // Ein Tippfehler ergäbe sonst unbemerkt einen zweiten Hof.
  const vulgoname = ohneVlg(form.person.vulgoname);
  const neuerHof = vulgoname && !hoefe.includes(vulgoname) ? vulgoname : "";
  const fuegeHinzu = (art: EreignisArt) => {
    const neu = neueId("e");
    setzeForm((f) => ({ ...f, ereignisse: [...f.ereignisse, { id: neu, art, datumText: "" }] }));
    setzeNeuesEreignis(neu);
  };
  /** Hier ist jede Änderung schon gespeichert, „Speichern“ und „Abbrechen“ sagten dort nichts. */
  const sofort = (abschnitt === "familie" || abschnitt === "fotos") && !geaendert;
  const weiter = abschnitt && naechster && (
    <Button type="button" size="lg" variant="outline" className="border-input bg-card" data-knopf={sofort ? "Weiter" : "Speichern und weiter"} onClick={geheWeiter}>
      {sofort ? `Weiter: ${naechster[1]}` : "Speichern und weiter"}
      <ArrowRight aria-hidden="true" />
    </Button>
  );
  const datumsText = (art: EreignisArt) => form.ereignisse.find((e) => e.art === art)?.datumText;
  const ereignisfelder = (e: Zeile) => zurueckholen("ereignisse", e.id) ?? (
    <EreignisFelder
      key={e.id}
      zeile={e}
      geburt={e.art === "tod" || e.art === "begraebnis" ? datumsText("geburt") : undefined}
      tod={e.art === "geburt" ? datumsText("tod") : undefined}
      orteId={`${id}-orte`}
      fokus={e.id === neuesEreignis}
      onAendern={(felder) => setzeEreignis(e.id, felder)}
      onEntfernen={
        e.art === "geburt"
          ? undefined
          : () => entferne("ereignisse", e.id)
      }
    />
  );
  const zeilen = [...mitEntfernten("ereignisse")].sort((a, b) => reihenfolge.indexOf(a.art) - reihenfolge.indexOf(b.art));

  return (
    <form ref={rahmen} onSubmit={speichere} noValidate data-dicht className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-6 sm:px-8 lg:max-w-6xl lg:pt-5 flach:pt-3">
      <h1 className="text-2xl leading-tight font-semibold sm:text-3xl flach:text-2xl">{vollerName(person)} bearbeiten</h1>

      <div className="mt-4 mb-6 grid items-start gap-4 lg:mt-3 lg:mb-4 lg:grid-cols-[15rem_minmax(0,1fr)] flach:mt-2 flach:mb-2">
        {!(schmal && abschnitt) && (
          <div className="lg:sticky lg:top-[calc(var(--wegleiste)+0.75rem)]">
            <Abschnittsliste aktiv={abschnitt} kurz={kurzfassung(form, person, baum)} offen={offeneTeile} onWahl={zeige} />
            <Button type="button" variant="ghost" className="mt-2 text-destructive hover:text-destructive" onClick={() => setzeLoeschen(true)}>
              <Trash2 aria-hidden="true" />
              Person löschen
            </Button>
          </div>
        )}
        {schmal && abschnitt && (
          <Button type="button" variant="ghost" className="sticky top-(--kopfzeile) z-10 -ml-2 justify-self-start rounded-t-none bg-background px-2 text-primary" onClick={zurListe}>
            <ChevronLeft aria-hidden="true" />
            Alle Abschnitte
          </Button>
        )}
        <Teil wert="name" aktiv={abschnitt} kopf={kopf}>
          {fehler?.art === "leer" && namenlos && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <p id={`${id}-namenlos`} role="alert" className="w-full text-destructive">{fehler.text} Möchtest du sie ganz löschen?</p>
              <Button type="button" variant="destructive" onClick={() => setzeLoeschen(true)}>
                <Trash2 aria-hidden="true" />
                Person löschen
              </Button>
              {(anfang.person.vorname || anfang.person.nachname) && <Button type="button" variant="outline" className="border-input bg-card" onClick={holeNamenZurueck}>Namen wiederherstellen</Button>}
            </div>
          )}
          <div className="felder grid gap-4 sm:grid-cols-2 xl:grid-cols-3 lg:gap-y-3">
            {text("vorname", "Vorname")}
            {text("nachname", "Nachname")}
            <GeschlechtWahl wert={form.person.geschlecht} onWert={(g) => setze("geschlecht", g)} />
            {text("rufname", "Rufname")}
            {text("titel", "Titel")}
            <Feld id={`${id}-vulgoname`} beschriftung="Vulgoname (Hofname)" hinweis="Ordnet die Person dem Hof zu. Ohne „vlg.“, zum Beispiel: Lindenhofer" schwebt={(flach && !neuerHof) || undefined}>
              <Input
                id={`${id}-vulgoname`}
                aria-describedby={`${id}-vulgoname-hinweis`}
                list={`${id}-hoefe`}
                value={form.person.vulgoname}
                onChange={(e) => setze("vulgoname", e.target.value)}
                autoComplete="off"
              />
              <datalist id={`${id}-hoefe`}>{hoefe.map((h) => <option key={h} value={h} />)}</datalist>
              <p role="status" className="leading-snug font-medium empty:hidden">{neuerHof && `Legt einen neuen Hof „${neuerHof}“ an.`}</p>
            </Feld>
            <Feld id={`${id}-weitere`} beschriftung="Weitere Namen" hinweis="Zum Beispiel: geb. Beispiel" schwebt={flach || undefined}>
              <Input
                id={`${id}-weitere`}
                aria-describedby={`${id}-weitere-hinweis`}
                value={form.weitereNamen}
                onChange={(e) => setzeForm((f) => ({ ...f, weitereNamen: e.target.value }))}
                autoComplete="off"
              />
            </Feld>
          </div>
          <section aria-labelledby={`${id}-spaeter`} className="mt-5 grid gap-4 border-t pt-4 lg:mt-4 lg:gap-3 lg:pt-3">
            <div>
              <h3 id={`${id}-spaeter`} className="font-serif text-lg font-semibold">Namensänderungen</h3>
              <p className="leading-snug text-muted-foreground">Zum Beispiel nach einer Hochzeit, der Reihe nach. Im Stammbaum bleibt der Name von oben stehen, am besten der Geburtsname.</p>
              {paare.length > 0 && <p className="mt-1 leading-snug text-muted-foreground">Den Namen nach einer Hochzeit trägst du am einfachsten unter „Leben“ bei der Hochzeit ein.</p>}
            </div>
            {fehler?.art === "namen" && <p role="alert" className="text-destructive">{fehler.text}</p>}
            {mitEntfernten("namen").map((n, i) => zurueckholen("namen", n.id) ?? (
              <Namensfelder
                key={n.id}
                nummer={i + 1}
                zeile={n}
                person={person}
                partner={n.anlass === "heirat" ? partnerliste : undefined}
                mitWem={gezeigteWahl(n)}
                neu={istNeueHeirat(n)}
                onAendern={(felder) => aendereName(n, felder)}
                onEntfernen={() => entferne("namen", n.id)}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              className="justify-self-start border-dashed border-input bg-card"
              data-einmal
              onClick={() => setzeForm((f) => ({ ...f, namen: [...f.namen, { id: neueId("n"), name: "", anlass: "", datumText: "" }] }))}
            >
              <Plus aria-hidden="true" />
              {form.namen.length ? "Weitere Namensänderung" : "Namensänderung hinzufügen"}
            </Button>
          </section>
        </Teil>

        <Teil wert="leben" aktiv={abschnitt} kopf={kopf}>
          <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
          <div className="grid gap-6 lg:gap-4">
            {zeilen.filter((e) => JUGEND.includes(e.art)).map(ereignisfelder)}
            {paare.map((f) => {
              const partner = kurzName(partnerIn(baum, f, person)!);
              return form.paare[f.id] && (
                <fieldset key={f.id} className="grid min-w-0 gap-1 border-t pt-4 lg:pt-3">
                  <legend className="float-left mb-1 font-serif text-lg font-semibold">Partnerschaft mit {partner}</legend>
                  <PartnerschaftFelder familie={f} breit wert={form.paare[f.id]!} onWert={(wert) => setzeForm((alt) => ({ ...alt, paare: { ...alt.paare, [f.id]: wert } }))} />
                  <p className="text-muted-foreground">Gilt auch für {partner}.</p>
                </fieldset>
              );
            })}
            {zeilen.filter((e) => !JUGEND.includes(e.art)).map(ereignisfelder)}
            <div className="flex flex-wrap gap-2">
              {KNOPFFOLGE.filter((art) => !form.ereignisse.some((e) => e.art === art)).map((art) => (
                <Button key={art} type="button" variant="outline" className="border-dashed border-input bg-card" data-einmal onClick={() => fuegeHinzu(art)}>
                  <Plus aria-hidden="true" />
                  {EREIGNIS_NAMEN[art]}
                </Button>
              ))}
              {([["wohnort", "Wohnort"], ["sonstiges", "Weiteres Ereignis"]] as const).map(([art, wort]) => (
                <Button key={art} type="button" variant="outline" className="border-dashed border-input bg-card" data-einmal onClick={() => fuegeHinzu(art)}>
                  <Plus aria-hidden="true" />
                  {wort}
                </Button>
              ))}
            </div>
          </div>
        </Teil>

        <Teil wert="beruf" aktiv={abschnitt} kopf={kopf}>
          <div>
            <div className="felder grid gap-4 sm:grid-cols-2 xl:grid-cols-3 lg:gap-y-3">
              {text("beruf", "Beruf")}
              <div className="felder grid grid-cols-2 gap-4">
                {text("berufVon", "Beruf von")}
                {text("berufBis", "Beruf bis")}
              </div>
              {text("religion", "Religion")}
              <Feld id={`${id}-hobby`} beschriftung="Hobby">
                <Textarea id={`${id}-hobby`} value={form.person.hobby} onChange={(e) => setze("hobby", e.target.value)} />
              </Feld>
              <Feld id={`${id}-ausbildung`} beschriftung="Ausbildung" className="sm:col-span-2">
                <Textarea
                  id={`${id}-ausbildung`}
                  value={form.person.ausbildung}
                  onChange={(e) => setze("ausbildung", e.target.value)}
                />
              </Feld>
            </div>
          </div>
        </Teil>

        <Teil wert="kirchenbuch" aktiv={abschnitt} kopf={kopf}>
          {fehler?.art === "kirchenbuch" && <p role="alert" className="mb-4 text-destructive">{fehler.text}</p>}
          <div className="grid gap-6 lg:gap-4">
            <p className="leading-snug text-muted-foreground">
              Links zu Seiten im Kirchenbuch, etwa bei Matricula: für Taufe, Hochzeit oder Tod. Bei Verstorbenen sehen auch Gäste den Link und die Bezeichnung.
            </p>
            {mitEntfernten("kirchenbuch").map((k, i) => zurueckholen("kirchenbuch", k.id) ?? (
              <fieldset key={k.id} className="felder grid min-w-0 gap-4 border-t pt-4 sm:grid-cols-2 xl:grid-cols-3 lg:gap-y-3 lg:pt-3">
                <legend className="sr-only">Kirchenbuch {i + 1}</legend>
                <Feld id={`${id}-${k.id}-link`} beschriftung="Link" className="sm:col-span-2">
                  <Input id={`${id}-${k.id}-link`} type="url" inputMode="url" value={k.link} onChange={(e) => setzeKirchenbuch(k.id, { link: e.target.value })} autoComplete="off" />
                </Feld>
                <Feld id={`${id}-${k.id}-titel`} beschriftung="Bezeichnung" hinweis="Zum Beispiel: Taufe 1887, Musterdorf">
                  <Input id={`${id}-${k.id}-titel`} aria-describedby={`${id}-${k.id}-titel-hinweis`} value={k.titel} onChange={(e) => setzeKirchenbuch(k.id, { titel: e.target.value })} autoComplete="off" />
                </Feld>
                <Button
                  type="button"
                  variant="ghost"
                  className="self-end justify-self-start"
                  aria-label={`${k.titel || "Kirchenbuch-Link"} entfernen`}
                  onClick={() => entferne("kirchenbuch", k.id)}
                >
                  <X aria-hidden="true" />Entfernen
                </Button>
              </fieldset>
            ))}
            <Button
              type="button"
              variant="outline"
              className="justify-self-start border-dashed border-input bg-card"
              data-einmal
              onClick={() => setzeForm((f) => ({ ...f, kirchenbuch: [...f.kirchenbuch, { id: neueId("k"), link: "", titel: "" }] }))}
            >
              <Plus aria-hidden="true" />
              Link hinzufügen
            </Button>
          </div>
        </Teil>

        <Teil wert="geschichte" aktiv={abschnitt} kopf={kopf}>
          <Feld id={`${id}-notiz`} beschriftung="Lebensgeschichte" hinweis="Eine Leerzeile beginnt einen neuen Absatz. Gäste sehen Änderungen erst, wenn du sie freigibst: unter „Teilen und mitarbeiten“ beim Familien-Link.">
            <Textarea
              ref={geschichte}
              id={`${id}-notiz`}
              aria-describedby={`${id}-notiz-hinweis`}
              value={form.person.notiz}
              onChange={(e) => setze("notiz", e.target.value)}
              className="max-h-[60dvh] min-h-48 font-serif text-[1.1rem] leading-[1.7] md:text-[1.1rem]"
            />
          </Feld>
        </Teil>

        <Teil wert="familie" aktiv={abschnitt} kopf={kopf} sofort>
          <Angehoerige person={person} formular />
        </Teil>

        <Teil wert="fotos" aktiv={abschnitt} kopf={kopf} sofort>
          <Fotoleiste person={person} />
        </Teil>

        <Teil wert="vertraulich" aktiv={abschnitt} kopf={kopf}>
          <div className="grid gap-5 lg:gap-4">
            <div>
              <div className="flex min-h-11 items-center gap-3">
                <Switch id={`${id}-sichtbar`} aria-describedby={`${id}-sichtbar-hinweis`} checked={form.sichtbar} onCheckedChange={(sichtbar) => setzeForm((f) => ({ ...f, sichtbar }))} />
                <Label htmlFor={`${id}-sichtbar`} className="flex min-h-11 items-center text-base">Gäste sehen diese Person</Label>
              </div>
              <p id={`${id}-sichtbar-hinweis`} className="leading-snug text-muted-foreground">
                Ausgeschaltet fehlt sie im Familien-Link und im Familienbuch, samt ihren Fotos. Ein bestehender Link übernimmt das etwa 5 Minuten nach der letzten Änderung, sofort mit „Jetzt aktualisieren“.
              </p>
            </div>
            <Feld id={`${id}-vertraulich`} beschriftung="Vertrauliche Notiz" hinweis="Lesen alle, die am Stammbaum mitarbeiten. Sie steht nie in einem Link und in keinem Buch.">
              <Textarea id={`${id}-vertraulich`} aria-describedby={`${id}-vertraulich-hinweis`} value={form.person.vertraulich} onChange={(e) => setze("vertraulich", e.target.value)} />
            </Feld>
            <Feld id={`${id}-vermoegen`} beschriftung="Vermögen" hinweis="Frei zum Schreiben, etwa Grund, Geld oder Erbe. Gäste sehen das nie.">
              <Textarea id={`${id}-vermoegen`} aria-describedby={`${id}-vermoegen-hinweis`} value={form.person.vermoegen} onChange={(e) => setze("vermoegen", e.target.value)} />
            </Feld>
          </div>
        </Teil>
        {schmal && weiter}
      </div>

      <div className="sticky bottom-(--reiter) z-10 -mx-4 mt-auto flex flex-wrap items-center gap-2 border-t bg-background px-4 py-3 max-sm:*:flex-1 sm:-mx-8 sm:px-8 lg:bottom-0 lg:py-2">
        <Button type="submit" size="lg">{sofort ? "Fertig" : "Speichern und schließen"}</Button>
        {!schmal && weiter}
        {!sofort && <Button type="button" size="lg" variant="ghost" onClick={() => (geaendert ? setzeAbbruch(true) : zurueck())}>Abbrechen</Button>}
        {!sofort && weiter && <p className="text-muted-foreground max-lg:hidden">Weiter geht es mit „{naechster[1]}“.</p>}
      </div>

      <Verwerfen
        offen={!fehlend && gehtWeg}
        text={hindernis?.art === "leer" ? "Ohne Namen lässt sie sich nicht speichern. Möchtest du sie ganz löschen?" : hindernis ? `So lässt es sich noch nicht speichern. ${hindernis.text}` : "Du hast etwas geändert, aber noch nicht gespeichert."}
        {...(hindernis?.art === "leer" && {
          titel: "Person ohne Namen",
          verwerfen: "Änderung verwerfen",
          loeschen: { wort: "Person löschen", tu: () => { bleibe(); setzeLoeschen(true); } },
        })}
        speichern={hindernis ? undefined : { wort: "Speichern", tu: () => {
          setzeAbbruch(false);
          sichereUnd(() => {
            darfWeg.current = true;
            if (sperre.state === "blocked") return sperre.proceed();
            zurueck();
          });
        } }}
        onVerwerfen={() => {
          if (sperre.state === "blocked") return sperre.proceed();
          darfWeg.current = true;
          zurueck();
        }}
        onBleiben={() => {
          bleibe();
          zumFehler.current = !pruefe();
        }}
        onDanach={(e) => {
          if (!zumFehler.current) return;
          zumFehler.current = false;
          e.preventDefault();
          zeigeFehler(rahmen.current);
        }}
      />
      {fehlend && (
        <PersonHinzufuegen
          key={fehlend.antworten.length}
          bezug={{ person, art: "partner" }}
          name={fehlend.antworten[0]?.name}
          heirat={fehlend.antworten[0]?.heirat}
          onZu={() => {
            const [, ...rest] = fehlend.antworten;
            setzeFehlend(rest.length ? { ...fehlend, antworten: rest } : undefined);
            if (!rest.length) fehlend.dann();
          }}
        />
      )}
      <Rueckfrage
        offen={loeschen}
        titel={`${vollerName(person)} löschen?`}
        text="Die Person kommt in den Papierkorb und bleibt dort 30 Tage. Du findest ihn in den Einstellungen. Eltern, Partner und Kinder bleiben im Stammbaum."
        ja="Löschen"
        nein="Abbrechen"
        onJa={() => {
          darfWeg.current = true;
          beende("zaehltNicht");
          const schritte = schritteVorbei(weg, person.id);
          void (schritte ? navigiere(schritte) : navigiere("/", { replace: true }));
          aendere(`${vollerName(person)} gelöscht`, (stand, urheber) => loeschePerson(stand, person.id, urheber), { seite: `/person/${person.id}` });
        }}
        onNein={() => setzeLoeschen(false)}
      />
    </form>
  );
}

/** Vom Wichtigsten zum Seltensten; „Weiter“ geht in dieser Reihenfolge durch. */
const TEILE = [
  ["name", "Name"], ["leben", "Leben"], ["familie", "Familie"], ["beruf", "Beruf, Hobby, Religion"], ["fotos", "Fotos"], ["geschichte", "Lebensgeschichte"],
  ["kirchenbuch", "Kirchenbuch"], ["vertraulich", "Vertrauliches und Gäste"],
] as const;
type Abschnitt = (typeof TEILE)[number][0];

const anzahl = (n: number, eines: string, mehrere: string) => (n ? `${n} ${n === 1 ? eines : mehrere}` : "");

const ABSCHNITT_JE_FELD: Record<keyof Formular["person"], Abschnitt> = {
  titel: "name", vorname: "name", nachname: "name", vulgoname: "name", rufname: "name", geschlecht: "name",
  beruf: "beruf", berufVon: "beruf", berufBis: "beruf", hobby: "beruf", ausbildung: "beruf", religion: "beruf",
  notiz: "geschichte", vertraulich: "vertraulich", vermoegen: "vertraulich",
};

/** Wo etwas eingetippt, aber noch nicht gespeichert ist. */
function ungespeichert(f: Formular, anfang: Formular): ReadonlySet<Abschnitt> {
  const anders = (k: keyof Formular) => !gleich(f[k], anfang[k]);
  const felder = (Object.keys(ABSCHNITT_JE_FELD) as (keyof Formular["person"])[]).filter((k) => f.person[k] !== anfang.person[k]);
  return new Set<Abschnitt>([
    ...felder.map((k) => ABSCHNITT_JE_FELD[k]),
    ...(anders("weitereNamen") || anders("namen") ? ["name" as const] : []),
    ...(anders("ereignisse") || anders("paare") ? ["leben" as const] : []),
    ...(anders("kirchenbuch") ? ["kirchenbuch" as const] : []),
    ...(anders("sichtbar") ? ["vertraulich" as const] : []),
  ]);
}

type Fehler = { art: "leer" | "namen" | "kirchenbuch"; abschnitt: Abschnitt; text: string };

/** Rollt zur Meldung und stellt den Cursor gleich in das Feld, um das es geht. */
function zeigeFehler(formular: HTMLFormElement | null) {
  formular?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus({ preventScroll: true });
  formular?.querySelector("[role=alert]")?.scrollIntoView({ block: "center" });
}

/** Was in jedem Abschnitt schon steht, damit man nicht hineinschauen muss. */
function kurzfassung(f: Formular, person: Person, baum: Stammbaum): Record<Abschnitt, string> {
  const p = f.person;
  const familien = familienVon(baum, person);
  const gefuellt = ({ id, art, ...rest }: Zeile) => art === "tod" || person.ereignisse.some((e) => e.id === id) || (!!art && Object.values(rest).some((wert) => wert?.trim()));
  const staende = Object.values(f.paare).map((x) => x.stand);
  const paare = [...(staende.some((s) => s === "verheiratet" || s === "geschieden") ? ["Hochzeit"] : []), ...(staende.includes("geschieden") ? ["Scheidung"] : [])];
  const ereignisse = [...f.ereignisse.filter(gefuellt).map((e) => EREIGNIS_NAMEN[e.art]), ...paare];
  const spaeter = f.namen.map((n) => n.name.trim()).filter(Boolean).join(", ");
  return {
    name: [[p.vorname, p.nachname].join(" ").trim(), spaeter && `später ${spaeter}`].filter(Boolean).join(", "),
    leben: [...new Set(ereignisse)].join(", "),
    familie: [
      anzahl(elternVon(baum, person).length, "Elternteil", "Eltern"),
      anzahl(familien.filter((x) => x.partner1Id && x.partner2Id).length, "Partner/in", "Partner"),
      anzahl(new Set(familien.flatMap((x) => alleKinderVon(baum, x).map((k) => k.id))).size, "Kind", "Kinder"),
    ].filter(Boolean).join(", "),
    geschichte: p.notiz.trim().slice(0, 60),
    fotos: anzahl(person.medienIds.length, "Foto", "Fotos"),
    beruf: [p.beruf, p.hobby, p.ausbildung, p.religion].map((t) => t.trim()).filter(Boolean).join(", "),
    kirchenbuch: anzahl(f.kirchenbuch.filter((k) => k.link.trim()).length, "Link", "Links"),
    vertraulich: [!f.sichtbar && "Für Gäste verborgen", p.vertraulich.trim() && "Notiz", p.vermoegen.trim() && "Vermögen"].filter(Boolean).join(", "),
  };
}

function Abschnittsliste({ aktiv, kurz, offen, onWahl }: { aktiv?: Abschnitt; kurz: Record<Abschnitt, string>; offen?: ReadonlySet<Abschnitt>; onWahl: (wert: Abschnitt) => void }) {
  const id = useId();
  return (
    <nav aria-label="Abschnitte" className="grid divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
      {TEILE.map(([wert, name]) => (
        <button
          key={wert}
          type="button"
          data-knopf={name}
          aria-describedby={`${id}-${wert}`}
          aria-current={wert === aktiv ? "true" : undefined}
          onClick={() => onWahl(wert)}
          className="group flex min-h-14 min-w-0 cursor-pointer items-center gap-2 px-4 py-1.5 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset aria-[current]:bg-primary aria-[current]:text-primary-foreground dicht:min-h-0 dicht:px-3 flach:py-1"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{name}</span>
            <span id={`${id}-${wert}`} aria-hidden="true" className="block truncate text-muted-foreground group-aria-[current]:text-primary-foreground">{offen?.has(wert) ? "Noch nicht gespeichert" : kurz[wert] || "Noch leer"}</span>
          </span>
          {offen?.has(wert) ? <span aria-hidden="true" className="mx-1 size-3 shrink-0 rounded-full bg-warten-rand ring-2 ring-card" /> : kurz[wert] && <Check aria-hidden="true" className="size-5 shrink-0 text-primary group-aria-[current]:text-primary-foreground" />}
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 lg:hidden" />
        </button>
      ))}
    </nav>
  );
}

interface TeilProps {
  wert: Abschnitt;
  aktiv?: Abschnitt;
  kopf: Ref<HTMLHeadingElement>;
  /** Hier wird jede Änderung gleich gespeichert, nicht erst mit dem Formular. */
  sofort?: boolean;
  children: ReactNode;
}

function Teil({ wert, aktiv, kopf, sofort, children }: TeilProps) {
  if (wert !== aktiv) return null;
  const titel = TEILE.find(([w]) => w === wert)![1];
  return (
    <section aria-label={titel} className="feldrahmen min-w-0 rounded-xl border bg-card p-5 shadow-sm flach:px-4 flach:py-3 gross:max-sm:p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 flach:mb-2">
        <h2 ref={kopf} tabIndex={-1} className="text-xl font-semibold outline-none lg:text-lg">{titel}</h2>
        {sofort && <p className="text-muted-foreground">Wird sofort gespeichert</p>}
      </div>
      {children}
    </section>
  );
}

interface FeldProps {
  id: string;
  beschriftung: string;
  hinweis?: string;
  /** Der Hinweis erscheint nur, solange das Feld benutzt wird, und verschiebt dabei nichts. */
  schwebt?: boolean;
  className?: string;
  children: ReactNode;
}

function Feld({ id, beschriftung, hinweis, schwebt, className, children }: FeldProps) {
  return (
    <div className={cn("group/feld relative grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{beschriftung}</Label>
      {children}
      {hinweis && (
        <p
          id={`${id}-hinweis`}
          className={cn(
            "leading-snug text-muted-foreground",
            schwebt !== undefined && "pointer-events-none absolute inset-x-0 top-full z-10 mt-1 hidden rounded-md border bg-popover px-3 py-2 shadow-md",
            schwebt && "group-focus-within/feld:block",
          )}
        >
          {hinweis}
        </p>
      )}
    </div>
  );
}

interface NamensfelderProps {
  nummer: number;
  zeile: Namenszeile;
  person: Person;
  /** Nur beim Anlass „Heirat“. */
  partner?: Heiratspartner[];
  mitWem: string;
  neu: boolean;
  onAendern: (felder: Partial<Namenszeile>) => void;
  onEntfernen: () => void;
}

function Namensfelder({ nummer, zeile, person, partner, mitWem, neu, onAendern, onEntfernen }: NamensfelderProps) {
  const id = useId();
  const { baum } = useStand();
  const gewaehlt = partner?.find((h) => h.familieId === mitWem);
  const hinweis = mitWem === JEMAND_ANDERES || mitWem.startsWith(NEUE_PERSON) ? "Nach dem Speichern trägst du sie oder ihn gleich ein."
    : mitWem.startsWith(PERSON) ? `Kommt als ${{ m: "Partner", w: "Partnerin", u: "Partner/in" }[baum.personen[mitWem.slice(PERSON.length)]?.geschlecht ?? "u"]} dazu, die Hochzeit wird mit eingetragen.`
    : gewaehlt && !gewaehlt.heirat ? `Die Hochzeit wird mit eingetragen${zeile.datumText.trim() ? ", mit demselben Datum" : ""}.`
    : gewaehlt && !gewaehlt.heirat?.datum && zeile.datumText.trim() ? "Das Datum kommt auch zur Hochzeit."
    : undefined;
  return (
    <fieldset className="felder grid min-w-0 gap-4 border-t pt-4 sm:grid-cols-2 xl:grid-cols-3 lg:gap-y-3 lg:pt-3">
      <legend className="sr-only">Namensänderung {nummer}</legend>
      <Feld id={`${id}-name`} beschriftung="Neuer Nachname">
        <Input id={`${id}-name`} value={zeile.name} onChange={(e) => onAendern({ name: e.target.value })} autoComplete="off" />
      </Feld>
      <Feld id={`${id}-anlass`} beschriftung="Anlass">
        <NativeSelect id={`${id}-anlass`} value={zeile.anlass} onChange={(e) => onAendern({ anlass: e.target.value as NamensAnlass | "" })}>
          <NativeSelectOption value="">Nicht bekannt</NativeSelectOption>
          {Object.entries(ANLAESSE).map(([wert, name]) => <NativeSelectOption key={wert} value={wert}>{name}</NativeSelectOption>)}
        </NativeSelect>
      </Feld>
      <DatumFeld beschriftung="Datum" wert={zeile.datumText} onWert={(datumText) => onAendern({ datumText })} />
      {partner && (
        <MitWemFeld
          id={`${id}-mit-wem`}
          person={person}
          partner={partner}
          wert={mitWem}
          onWert={(hochzeit) => onAendern({ hochzeit })}
          hinweis={hinweis}
          // Ältere Einträge ohne erkennbare Hochzeit müssen nicht beantwortet werden.
          platzhalter={neu ? "Auswählen oder Namen eintippen" : "Nicht zugeordnet"}
          className="xl:col-span-2"
        />
      )}
      <Button type="button" variant="ghost" className="self-end justify-self-start" aria-label={`${zeile.name || "Namensänderung"} entfernen`} onClick={onEntfernen}>
        <X aria-hidden="true" />Entfernen
      </Button>
    </fieldset>
  );
}

type Freitext = "ort" | "paten" | "ursache" | "adresse" | "notiz" | "zeit" | "telefon" | "alter";
type Selten = "zeit" | "alter" | "telefon" | "notiz";

/** Selten gebraucht, daher erst nach einem Klick oder wenn schon etwas eingetragen ist. */
const SELTENE: Partial<Record<EreignisArt, Selten[]>> = {
  geburt: ["zeit", "notiz"],
  taufe: ["notiz"],
  firmung: ["notiz"],
  wohnort: ["telefon", "notiz"],
  tod: ["zeit", "alter", "notiz"],
  begraebnis: ["notiz"],
};
const SELTENE_NAMEN: Record<Selten, string> = {
  zeit: "Uhrzeit",
  alter: "Alter, falls ein Datum fehlt",
  telefon: "Telefon",
  notiz: "Anmerkung",
};

interface EreignisProps {
  zeile: Zeile;
  /** Zum Vergleich beim Datum, siehe `DatumFeld`. */
  geburt?: string;
  tod?: string;
  orteId: string;
  /** Eben hinzugefügt: gleich hineinschreiben. */
  fokus: boolean;
  onAendern: (felder: Partial<Zeile>) => void;
  onEntfernen?: () => void;
}

function EreignisFelder({ zeile, geburt, tod, orteId, fokus, onAendern, onEntfernen }: EreignisProps) {
  const id = useId();
  const selten = SELTENE[zeile.art] ?? [];
  const [mehr, setzeMehr] = useState(() => selten.some((s) => zeile[s]));
  const name = EREIGNIS_NAMEN[zeile.art];
  const rahmen = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (fokus) rahmen.current?.querySelector<HTMLElement>("select, input")?.focus();
  }, [fokus]);
  const feld = (schluessel: Freitext, beschriftung: string, liste?: string, art = "text") => (
    <Feld id={`${id}-${schluessel}`} beschriftung={beschriftung}>
      <Input
        id={`${id}-${schluessel}`}
        list={liste}
        type={art}
        value={zeile[schluessel] ?? ""}
        onChange={(e) => onAendern({ [schluessel]: e.target.value })}
        autoComplete="off"
      />
    </Feld>
  );
  return (
    <fieldset ref={rahmen} className="felder grid min-w-0 gap-4 border-t pt-4 first-of-type:border-t-0 first-of-type:pt-0 sm:grid-cols-2 xl:grid-cols-3 lg:gap-y-2 lg:pt-3">
      <legend className="float-left mb-1 font-serif text-lg font-semibold sm:col-span-full">{name}</legend>
      {onEntfernen && !FESTE.includes(zeile.art) && (
        <div className="flex items-end gap-2 sm:col-span-2 xl:self-start gross:flex-wrap">
          <div className="grid flex-1 gap-1.5 gross:min-w-40">
            <Label htmlFor={`${id}-art`}>Art</Label>
            <NativeSelect id={`${id}-art`} value={zeile.art} onChange={(e) => onAendern({ art: e.target.value as EreignisArt })}>
              {WEITERE.map((art) => <NativeSelectOption key={art} value={art}>{EREIGNIS_NAMEN[art]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <Button type="button" variant="ghost" onClick={onEntfernen}><X aria-hidden="true" />Entfernen</Button>
        </div>
      )}
      <DatumFeld beschriftung="Datum" geburt={geburt} tod={tod} wert={zeile.datumText} onWert={(datumText) => onAendern({ datumText })} />
      {feld("ort", "Ort", orteId)}
      {zeile.art === "taufe" && feld("paten", "Paten")}
      {zeile.art === "tod" && feld("ursache", "Todesursache")}
      {zeile.art === "wohnort" && feld("adresse", "Adresse")}
      {zeile.art === "sonstiges" && feld("notiz", "Was ist geschehen?")}
      {mehr
        ? selten.map((s) => (
            <Fragment key={s}>
              {/* Eine eingelesene Uhrzeit in anderer Schreibweise könnte das Zeitfeld nicht anzeigen. */}
              {feld(s, SELTENE_NAMEN[s], undefined, s === "zeit" && /^(\d\d:\d\d)?$/.test(zeile.zeit ?? "") ? "time" : "text")}
            </Fragment>
          ))
        : selten.length > 0 && (
            <Button type="button" variant="ghost" className="justify-self-start px-2 text-primary xl:self-end" onClick={() => setzeMehr(true)}>
              <Plus aria-hidden="true" />
              Mehr Angaben<span className="sr-only"> zu {name}</span>
            </Button>
          )}
      {onEntfernen && FESTE.includes(zeile.art) && zeile.art !== "tod" && (
        <Button type="button" variant="ghost" className="justify-self-start px-2 xl:self-end" data-knopf="Entfernen" aria-label={`${name} entfernen`} onClick={onEntfernen}><X aria-hidden="true" />Entfernen</Button>
      )}
      {zeile.art === "tod" && (
        <div className="flex flex-wrap items-center gap-x-2 sm:col-span-full">
          <p className="text-muted-foreground">Auch ohne Datum und Ort gilt die Person als verstorben.</p>
          <Button type="button" variant="ghost" className="px-2" aria-label="Tod entfernen" onClick={onEntfernen}><X aria-hidden="true" />Entfernen</Button>
        </div>
      )}
    </fieldset>
  );
}

function Rueckfrage(p: { offen: boolean; titel: string; text: string; ja: string; nein: string; onJa: () => void; onNein: () => void }) {
  // Auch „Ja“ schließt den Dialog. Das darf nicht als „Nein“ gelten, sonst hielte es das Zurückgehen wieder auf.
  const ja = useRef(false);
  const schliesse = (offen: boolean) => {
    if (!offen && !ja.current) p.onNein();
    ja.current = false;
  };
  return (
    <AlertDialog open={p.offen} onOpenChange={schliesse}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{p.titel}</AlertDialogTitle>
          <AlertDialogDescription>{p.text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{p.nein}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              ja.current = true;
              p.onJa();
            }}
          >
            {p.ja}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
