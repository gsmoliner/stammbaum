import { Plus, Trash2, X } from "lucide-react";
import { Fragment, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useBlocker, useNavigate, useParams, useSearchParams } from "react-router";
import { Angehoerige } from "@/components/Angehoerige";
import { DatumFeld } from "@/components/DatumFeld";
import { Fotoleiste } from "@/components/Fotoleiste";
import { NichtGefunden } from "@/components/NichtGefunden";
import { GeschlechtWahl } from "@/components/PersonHinzufuegen";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAblauf } from "@/lib/nutzung";
import { useFlach } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { alleOrte, EREIGNIS_NAMEN, kurzName, vollerName } from "@/model/abfragen";
import { loeschePerson, neueId, speicherePerson } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { pruefeLink } from "@/model/kirchenbuch";
import { offeneHochzeiten, trageHeiratEin } from "@/model/heirat";
import { ANLAESSE } from "@/model/namen";
import { hofnamen } from "@/model/hoefe";
import { ohneVlg } from "@/model/vulgo";
import type { Ereignis, EreignisArt, Kirchenbucheintrag, Namensaenderung, NamensAnlass, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";
import { schritteHinaus, useWeg } from "@/stand/weg";

const FESTE: EreignisArt[] = ["geburt", "taufe", "tod", "begraebnis"];
const WEITERE: EreignisArt[] = ["firmung", "wohnort", "sonstiges"];

type Zeile = Omit<Ereignis, "datum"> & { datumText: string };
type Formular = {
  person: Pick<Person, "geschlecht"> & Record<"titel" | "vorname" | "nachname" | "vulgoname" | "rufname" | "beruf" | "berufVon" | "berufBis" | "hobby" | "vermoegen" | "ausbildung" | "religion" | "notiz" | "vertraulich", string>;
  /** Gäste sehen die Person. */
  sichtbar: boolean;
  weitereNamen: string;
  namen: Namenszeile[];
  ereignisse: Zeile[];
  kirchenbuch: Required<Kirchenbucheintrag>[];
};
type Namenszeile = {
  id: string;
  name: string;
  anlass: NamensAnlass | "";
  datumText: string;
  /** Familie, in der die Hochzeit mit eingetragen wird; leer heißt nein, ohne Angabe gilt der Vorschlag. */
  hochzeit?: string;
};

const namenszeile = ({ id, name, anlass, datum }: Namensaenderung): Namenszeile => ({ id, name, anlass: anlass ?? "", datumText: datum?.text ?? "" });

/** Eine Heirat, die im selben Formular eingetragen wird, ergänzt Namen; Angefangenes im Formular bleibt. */
function zieheNach(f: Formular, alt: Namensaenderung[] = [], neu: Namensaenderung[] = []): Formular {
  const bleibt = f.namen.flatMap((z) => {
    const [vorher, jetzt] = [alt, neu].map((liste) => liste.find((n) => n.id === z.id));
    if (JSON.stringify(vorher) === JSON.stringify(jetzt)) return z;
    return jetzt ? namenszeile(jetzt) : [];
  });
  return { ...f, namen: [...bleibt, ...neu.filter((n) => !alt.some((a) => a.id === n.id)).map(namenszeile)] };
}

function ausPerson(p: Person): Formular {
  const zeile = ({ datum, ...rest }: Ereignis): Zeile => ({
    ...rest,
    // „83y“ ist die Schreibweise der Austauschdatei.
    ...(rest.alter && { alter: rest.alter.replace(/^(\d+)\s*y$/, "$1") }),
    datumText: datum?.text ?? "",
  });
  // Die üblichen Ereignisse immer anbieten; leer gebliebene fallen beim Speichern wieder weg.
  const fehlende = FESTE.filter((art) => !p.ereignisse.some((e) => e.art === art));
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
    ereignisse: [...p.ereignisse.map(zeile), ...fehlende.map((art) => ({ id: neueId("e"), art, datumText: "" }))],
  };
}

/** Eine eben hinzugefügte, leer gebliebene Zeile ist keine Änderung: Beim Speichern fiele sie ohnehin weg. */
function ohneNeueLeere(f: Formular, anfang: Formular): Formular {
  const zaehlt = <T extends { id: string }>(alt: T[], leer: (z: T) => boolean) => (z: T) => alt.some((a) => a.id === z.id) || !leer(z);
  return {
    ...f,
    namen: f.namen.filter(zaehlt(anfang.namen, (n) => !n.name.trim() && !n.anlass && !n.datumText.trim())),
    ereignisse: f.ereignisse.filter(zaehlt(anfang.ereignisse, (e) => Object.entries(e).every(([feld, wert]) => feld === "id" || feld === "art" || !wert?.trim()))),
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
    // Ein bestehendes „Tod“ ohne Angaben heißt „verstorben, Näheres unbekannt“ und bleibt daher erhalten.
    const bestand = p.ereignisse.some((x) => x.id === id && !x.datum && Object.keys(x).length === 2);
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
  const { baum, aendere } = useStand();
  const navigiere = useNavigate();
  const [suche] = useSearchParams();
  const id = useId();
  const fertig = useAblauf("Person bearbeiten");
  const [anfang, setzeAnfang] = useState(() => ausPerson(person));
  const [form, setzeForm] = useState(anfang);
  const [namen, setzeNamen] = useState(person.namen);
  if (namen !== person.namen) {
    setzeNamen(person.namen);
    setzeAnfang((f) => zieheNach(f, namen, person.namen));
    setzeForm((f) => zieheNach(f, namen, person.namen));
  }
  const [offen, setzeOffen] = useState(() => ["name", ...(person.namen ? ["namen"] : []), "leben", ...(person.kirchenbuch ? ["kirchenbuch"] : []), suche.get("abschnitt") ?? "geschichte"]);
  const [loeschen, setzeLoeschen] = useState(false);
  const [abbruch, setzeAbbruch] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const [fehlerNamen, setzeFehlerNamen] = useState("");
  const [fehlerKirchenbuch, setzeFehlerKirchenbuch] = useState("");
  const geaendert = JSON.stringify(ohneNeueLeere(form, anfang)) !== JSON.stringify(anfang);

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
  const text = (feld: Exclude<keyof Formular["person"], "geschlecht">, beschriftung: string) => (
    <Feld id={`${id}-${feld}`} beschriftung={beschriftung}>
      <Input id={`${id}-${feld}`} value={form.person[feld]} onChange={(e) => setze(feld, e.target.value)} autoComplete="off" />
    </Feld>
  );
  const flach = useFlach();
  /** Erst nach dem Aufklappen, vorher wäre die Seite für die letzten Teile noch zu kurz. */
  const rolle = (wert: string, insFeld = false) =>
    void requestAnimationFrame(() => {
      const teil = document.querySelector<HTMLElement>(`[data-teil="${wert}"]`);
      if (!teil) return;
      void Promise.allSettled(teil.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => {
        teil.scrollIntoView({ block: "start" });
        const feld = insFeld && teil.querySelector("textarea");
        if (!feld) return teil.querySelector("button")?.focus({ preventScroll: true });
        // Weitergeschrieben wird am Ende.
        feld.focus({ preventScroll: true });
        feld.setSelectionRange(feld.value.length, feld.value.length);
        feld.scrollTop = feld.scrollHeight;
      });
    });
  const springe = (wert: string) => {
    setzeOffen((o) => [...new Set([...o, wert])]);
    rolle(wert);
  };
  const gesucht = suche.get("abschnitt");
  useEffect(() => {
    if (gesucht) rolle(gesucht, gesucht === "geschichte");
    // Nur beim Öffnen, sonst spränge die Seite beim Schreiben.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const weg = useWeg();
  // Zurück statt weiter, damit das Formular nicht im Verlauf zwischen den Seiten steht.
  const zurueck = () => {
    const schritte = schritteHinaus(weg);
    void (schritte ? navigiere(schritte) : navigiere(`/person/${person.id}`, { replace: true }));
  };

  const hochzeiten = offeneHochzeiten(baum, person);
  /** Vorgeschlagen wird die Hochzeit nur bei einem eben erst eingetragenen Namen und wenn klar ist, mit wem. */
  const hochzeitZu = (n: Namenszeile): string => {
    if (n.anlass !== "heirat") return "";
    const vorher = anfang.namen.some((a) => a.id === n.id && a.anlass === "heirat");
    const id = n.hochzeit ?? (hochzeiten.eindeutig && !vorher ? hochzeiten.offen[0]!.familieId : "");
    return hochzeiten.offen.some((h) => h.familieId === id) ? id : "";
  };

  /** `false`, wenn noch etwas fehlt; die Meldung steht dann beim Feld. */
  const sichere = (): boolean => {
    const fehlt = (abschnitt: string) => {
      springe(abschnitt);
      return false;
    };
    if (!form.person.vorname.trim() && !form.person.nachname.trim()) {
      setzeFehler("Bitte zumindest einen Vornamen oder Nachnamen eingeben.");
      return fehlt("name");
    }
    if (form.namen.some((n) => !n.name.trim() && (n.anlass || n.datumText.trim()))) {
      setzeFehlerNamen("Bitte den neuen Namen eingeben oder die Zeile entfernen.");
      return fehlt("namen");
    }
    if (form.kirchenbuch.some((k) => (k.link.trim() || k.titel.trim()) && !pruefeLink(k.link))) {
      setzeFehlerKirchenbuch("Bitte bei jedem Eintrag die ganze Internetadresse einfügen, zum Beispiel https://data.matricula-online.eu/…, oder ihn entfernen.");
      return fehlt("kirchenbuch");
    }
    if (geaendert) {
      aendere("Gespeichert", (stand, urheber) =>
        // Verwandte können inzwischen ergänzt worden sein, daher vom aktuellen Stand ausgehen.
        form.namen.reduce((b, n) => {
          const familieId = n.name.trim() ? hochzeitZu(n) : "";
          return familieId ? trageHeiratEin(b, familieId, urheber, { datum: n.datumText }) : b;
        }, speicherePerson(stand, wendeAn(stand.personen[person.id]!, form), urheber)),
      );
    }
    fertig();
    darfWeg.current = true;
    return true;
  };
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    if (sichere()) zurueck();
  };
  const bleibe = () => {
    setzeAbbruch(false);
    sperre.reset?.();
  };

  const reihenfolge = [...FESTE.slice(0, 2), ...WEITERE, ...FESTE.slice(2)];
  const hoefe = hofnamen(baum);
  // Ein Tippfehler ergäbe sonst unbemerkt einen zweiten Hof.
  const vulgoname = ohneVlg(form.person.vulgoname);
  const neuerHof = vulgoname && !hoefe.includes(vulgoname) ? vulgoname : "";
  const zeilen = [...form.ereignisse].sort((a, b) => reihenfolge.indexOf(a.art) - reihenfolge.indexOf(b.art));

  return (
    <form onSubmit={speichere} noValidate data-dicht className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-6 sm:px-8 lg:max-w-5xl lg:pt-5 flach:max-w-6xl flach:pt-3">
      <h1 className="text-3xl leading-tight font-semibold sm:text-4xl lg:text-3xl flach:text-2xl">{vollerName(person)} bearbeiten</h1>
      {flach && <Sprungleiste onSprung={springe} />}

      <Accordion type="multiple" value={offen} onValueChange={setzeOffen} className="mt-6 mb-8 grid gap-4 lg:mt-3 lg:mb-4 lg:gap-2.5 flach:mt-1 flach:gap-2">
        <Teil wert="name" titel="Name">
          {fehler && <p role="alert" className="mb-4 text-destructive">{fehler}</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-3">
            {text("vorname", "Vorname")}
            {text("nachname", "Nachname")}
            <Feld id={`${id}-vulgoname`} beschriftung="Vulgoname (Hofname)" hinweis="Ordnet die Person dem Hof zu. Ohne „vlg.“, zum Beispiel: Lindenhofer" schwebt={!neuerHof}>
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
            {text("rufname", "Rufname")}
            <Feld id={`${id}-weitere`} beschriftung="Weitere Namen" hinweis="Zum Beispiel: geb. Beispiel" schwebt={flach || undefined}>
              <Input
                id={`${id}-weitere`}
                aria-describedby={`${id}-weitere-hinweis`}
                value={form.weitereNamen}
                onChange={(e) => setzeForm((f) => ({ ...f, weitereNamen: e.target.value }))}
                autoComplete="off"
              />
            </Feld>
            <div className="contents lg:grid lg:grid-cols-[2fr_3fr] lg:gap-4">
              {text("titel", "Titel")}
              <Feld id={`${id}-geschlecht`} beschriftung="Geschlecht">
                <GeschlechtWahl id={`${id}-geschlecht`} wert={form.person.geschlecht} onWert={(g) => setze("geschlecht", g)} />
              </Feld>
            </div>
          </div>
        </Teil>

        <Teil wert="namen" titel="Namensänderungen">
          {fehlerNamen && <p role="alert" className="mb-4 text-destructive">{fehlerNamen}</p>}
          <div className="grid gap-6 lg:gap-4">
            <p className="leading-snug text-muted-foreground">
              Zum Beispiel nach einer Heirat, der Reihe nach. Im Stammbaum bleibt der Name von oben stehen, am besten der Geburtsname.
            </p>
            {form.namen.map((n, i) => (
              <Namensfelder
                key={n.id}
                nummer={i + 1}
                zeile={n}
                hochzeiten={n.anlass === "heirat" ? hochzeiten : undefined}
                hochzeit={hochzeitZu(n)}
                onAendern={(felder) => setzeName(n.id, felder)}
                onEntfernen={() => setzeForm((f) => ({ ...f, namen: f.namen.filter((x) => x.id !== n.id) }))}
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
              Anderen Namen hinzufügen
            </Button>
          </div>
        </Teil>

        <Teil wert="leben" titel="Leben">
          <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
          <div className="grid gap-6 lg:gap-4">
            {zeilen.map((e) => (
              <EreignisFelder
                key={e.id}
                zeile={e}
                orteId={`${id}-orte`}
                onAendern={(felder) => setzeEreignis(e.id, felder)}
                onEntfernen={
                  FESTE.includes(e.art)
                    ? undefined
                    : () => setzeForm((f) => ({ ...f, ereignisse: f.ereignisse.filter((x) => x.id !== e.id) }))
                }
              />
            ))}
            <Button
              type="button"
              variant="outline"
              className="justify-self-start border-dashed border-input bg-card"
              data-einmal
              onClick={() =>
                setzeForm((f) => ({ ...f, ereignisse: [...f.ereignisse, { id: neueId("e"), art: "wohnort", datumText: "" }] }))
              }
            >
              <Plus aria-hidden="true" />
              Weiteres Ereignis
            </Button>
            <div className="grid gap-4 border-t pt-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-3 lg:pt-4 flach:gap-y-2 flach:pt-3">
              {text("beruf", "Beruf")}
              <div className="grid grid-cols-2 gap-4">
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

        <Teil wert="kirchenbuch" titel="Kirchenbuch">
          {fehlerKirchenbuch && <p role="alert" className="mb-4 text-destructive">{fehlerKirchenbuch}</p>}
          <div className="grid gap-6 lg:gap-4">
            <p className="leading-snug text-muted-foreground">
              Links zu Seiten im Kirchenbuch, etwa bei Matricula: für Taufe, Hochzeit oder Tod. Bei Verstorbenen sehen auch Gäste den Link und die Bezeichnung.
            </p>
            {form.kirchenbuch.map((k, i) => (
              <fieldset key={k.id} className="grid min-w-0 gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-3 lg:pt-3">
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
                  onClick={() => setzeForm((f) => ({ ...f, kirchenbuch: f.kirchenbuch.filter((x) => x.id !== k.id) }))}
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

        <Teil wert="geschichte" titel="Geschichte">
          <Feld id={`${id}-notiz`} beschriftung="Lebensgeschichte" hinweis="Eine Leerzeile beginnt einen neuen Absatz. Gäste sehen Änderungen erst, wenn du sie unter „Familien-Link“ freigibst.">
            <Textarea
              id={`${id}-notiz`}
              aria-describedby={`${id}-notiz-hinweis`}
              value={form.person.notiz}
              onChange={(e) => setze("notiz", e.target.value)}
              className="max-h-[60dvh] min-h-48 font-serif text-[1.1rem] leading-[1.7] md:text-[1.1rem]"
            />
          </Feld>
        </Teil>

        <Teil wert="familie" titel="Familie">
          <Angehoerige person={person} />
        </Teil>

        <Teil wert="fotos" titel="Fotos">
          <Fotoleiste person={person} />
        </Teil>

        <Teil wert="vertraulich" titel="Vertrauliches und Gäste">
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
      </Accordion>

      <Button type="button" variant="ghost" className="mb-8 self-start text-destructive lg:mb-4 hover:text-destructive" onClick={() => setzeLoeschen(true)}>
        <Trash2 aria-hidden="true" />
        Person löschen
      </Button>

      <div className="sticky bottom-(--reiter) z-10 -mx-4 mt-auto flex gap-2 border-t bg-background px-4 py-3 max-sm:*:flex-1 sm:-mx-8 sm:px-8 lg:bottom-0 lg:py-2">
        <Button type="submit" size="lg">Speichern</Button>
        <Button type="button" size="lg" variant="outline" className="border-input bg-card" onClick={() => (geaendert ? setzeAbbruch(true) : zurueck())}>Abbrechen</Button>
      </div>

      <Rueckfrage
        offen={abbruch || sperre.state === "blocked"}
        titel="Änderungen speichern?"
        text="Du hast etwas geändert, aber noch nicht gespeichert."
        onSpeichern={() => {
          if (!sichere()) return bleibe();
          if (sperre.state === "blocked") return sperre.proceed();
          zurueck();
        }}
        ja="Verwerfen"
        nein="Weiter bearbeiten"
        onJa={() => {
          if (sperre.state === "blocked") return sperre.proceed();
          darfWeg.current = true;
          zurueck();
        }}
        onNein={bleibe}
      />
      <Rueckfrage
        offen={loeschen}
        titel={`${vollerName(person)} löschen?`}
        text="Die Person kommt in den Papierkorb und bleibt dort 30 Tage. Eltern, Partner und Kinder bleiben im Stammbaum."
        ja="Löschen"
        nein="Abbrechen"
        onJa={() => {
          darfWeg.current = true;
          void navigiere("/");
          aendere(`${vollerName(person)} gelöscht`, (stand, urheber) => loeschePerson(stand, person.id, urheber));
        }}
        onNein={() => setzeLoeschen(false)}
      />
    </form>
  );
}

const TEILE = [["name", "Name"], ["namen", "Namensänderungen"], ["leben", "Leben"], ["kirchenbuch", "Kirchenbuch"], ["geschichte", "Geschichte"], ["familie", "Familie"], ["fotos", "Fotos"], ["vertraulich", "Vertrauliches und Gäste"]] as const;

/** Nur bei wenig Höhe: Dort ist das Formular mehrere Bildschirme lang. */
function Sprungleiste({ onSprung }: { onSprung: (wert: string) => void }) {
  return (
    <nav aria-label="Abschnitte" className="sticky top-(--wegleiste) z-10 -mx-8 mt-1 flex flex-wrap gap-x-1 bg-background px-7 py-1">
      {TEILE.map(([wert, name]) => (
        <Button key={wert} type="button" variant="ghost" className="px-2.5 text-primary" onClick={() => onSprung(wert)}>{name}</Button>
      ))}
    </nav>
  );
}

function Teil({ wert, titel, children }: { wert: string; titel: string; children: ReactNode }) {
  return (
    <AccordionItem value={wert} data-teil={wert} className="rounded-xl border bg-card px-5 shadow-sm last:border-b scroll-mt-[calc(var(--kopfzeile)+0.75rem)] lg:scroll-mt-[calc(var(--wegleiste)+0.75rem)] flach:scroll-mt-[calc(var(--wegleiste)+3.25rem)] flach:px-4">
      <AccordionTrigger className="lg:py-2.5 lg:text-lg flach:py-2">{titel}</AccordionTrigger>
      {/* Seitlicher Rand, damit der Fokusrahmen der Felder nicht abgeschnitten wird. */}
      <AccordionContent className="px-1 pt-1 pb-5 lg:pt-0.5 lg:pb-4 flach:pb-3">{children}</AccordionContent>
    </AccordionItem>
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
  hochzeiten?: ReturnType<typeof offeneHochzeiten>;
  hochzeit: string;
  onAendern: (felder: Partial<Namenszeile>) => void;
  onEntfernen: () => void;
}

function Namensfelder({ nummer, zeile, hochzeiten, hochzeit, onAendern, onEntfernen }: NamensfelderProps) {
  const id = useId();
  return (
    <fieldset className="grid min-w-0 gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-3 lg:pt-3">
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
      <Button type="button" variant="ghost" className="self-end justify-self-start" aria-label={`${zeile.name || "Namensänderung"} entfernen`} onClick={onEntfernen}>
        <X aria-hidden="true" />Entfernen
      </Button>
      {hochzeiten?.eindeutig && (
        <Label className="min-h-11 items-center gap-3 text-base leading-snug font-normal sm:col-span-full">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={!!hochzeit} onChange={(e) => onAendern({ hochzeit: e.target.checked ? hochzeiten.offen[0]!.familieId : "" })} />
          Hochzeit mit {kurzName(hochzeiten.offen[0]!.partner)} auch eintragen{zeile.datumText.trim() && ", mit demselben Datum"}
        </Label>
      )}
      {hochzeiten && !hochzeiten.eindeutig && hochzeiten.offen.length > 0 && (
        <Feld id={`${id}-hochzeit`} beschriftung="Hochzeit auch eintragen">
          <NativeSelect id={`${id}-hochzeit`} value={hochzeit} onChange={(e) => onAendern({ hochzeit: e.target.value })}>
            <NativeSelectOption value="">Nein, nur den Namen</NativeSelectOption>
            {hochzeiten.offen.map(({ familieId, partner }) => <NativeSelectOption key={familieId} value={familieId}>Mit {kurzName(partner)}</NativeSelectOption>)}
          </NativeSelect>
        </Feld>
      )}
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
  orteId: string;
  onAendern: (felder: Partial<Zeile>) => void;
  onEntfernen?: () => void;
}

function EreignisFelder({ zeile, orteId, onAendern, onEntfernen }: EreignisProps) {
  const id = useId();
  const selten = SELTENE[zeile.art] ?? [];
  const [mehr, setzeMehr] = useState(() => selten.some((s) => zeile[s]));
  const name = EREIGNIS_NAMEN[zeile.art];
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
    <fieldset className="grid min-w-0 gap-4 border-t pt-4 first-of-type:border-t-0 first-of-type:pt-0 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-2 lg:pt-3 flach:relative flach:min-h-17 flach:pl-38 flach:pt-2">
      {/* Bei wenig Höhe links neben den Feldern statt darüber. */}
      <legend className="float-left mb-1 font-serif text-lg font-semibold sm:col-span-2 flach:absolute flach:left-0">{name}</legend>
      {onEntfernen && (
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1 lg:col-start-1 lg:self-start">
          <div className="grid flex-1 gap-1.5">
            <Label htmlFor={`${id}-art`}>Art</Label>
            <NativeSelect id={`${id}-art`} value={zeile.art} onChange={(e) => onAendern({ art: e.target.value as EreignisArt })}>
              {WEITERE.map((art) => <NativeSelectOption key={art} value={art}>{EREIGNIS_NAMEN[art]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <Button type="button" variant="ghost" onClick={onEntfernen}><X aria-hidden="true" />Entfernen</Button>
        </div>
      )}
      <DatumFeld beschriftung="Datum" wert={zeile.datumText} onWert={(datumText) => onAendern({ datumText })} />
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
            <Button type="button" variant="ghost" className="justify-self-start px-2 text-primary lg:col-start-3 lg:row-start-1 lg:justify-self-end flach:absolute flach:top-9 flach:-left-2 flach:col-start-auto flach:row-start-auto" onClick={() => setzeMehr(true)}>
              <Plus aria-hidden="true" />
              Mehr Angaben<span className="sr-only"> zu {name}</span>
            </Button>
          )}
    </fieldset>
  );
}

function Rueckfrage(p: { offen: boolean; titel: string; text: string; ja: string; nein: string; onSpeichern?: () => void; onJa: () => void; onNein: () => void }) {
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
            variant={p.onSpeichern ? "ghost" : "destructive"}
            className={p.onSpeichern && "text-destructive hover:text-destructive"}
            onClick={() => {
              ja.current = true;
              p.onJa();
            }}
          >
            {p.ja}
          </AlertDialogAction>
          {p.onSpeichern && (
            <AlertDialogAction
              onClick={() => {
                ja.current = true;
                p.onSpeichern!();
              }}
            >
              Speichern
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
