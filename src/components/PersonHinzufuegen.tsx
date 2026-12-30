import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { AndererElternteil, MitWemWahl } from "@/components/AndererElternteil";
import { DatumFeld } from "@/components/DatumFeld";
import { Artwahl } from "@/components/ElternBearbeiten";
import { HeiratFragen } from "@/components/HeiratAngaben";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { PersonenSuche } from "@/components/PersonenSuche";
import { SchonDa } from "@/components/SchonDa";
import { VerstorbenFelder } from "@/components/VerstorbenFelder";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useFensterschutz } from "@/lib/fensterschutz";
import { useAblauf } from "@/lib/nutzung";
import { elternVon, familienVon, ereignis, kurzName, nichtLeiblich, partnerIds, partnerIn, vollerName } from "@/model/abfragen";
import { anderesGeschlecht, anfangswert, JEMAND_ANDERER } from "@/model/andererelternteil";
import {
  alsZweiterElternteil,
  EIGENE_FAMILIE,
  ergaenzeWeitereEltern,
  kinderMitPlatz,
  moeglicheVerwandte,
  neuePerson,
  setzeElternart,
  speicherePerson,
  verknuepfe,
  verknuepfeKindMit,
  type Verwandtschaft,
} from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { trageEin, trageSicherEin } from "@/model/ergaenzung";
import { uebernimmAntwort, zweiterPartner, type Heiratsantwort } from "@/model/heirat";
import { aehnlichWie } from "@/model/nochjemand";
import { teileName } from "@/model/namensheirat";
import type { Elternart, Geschlecht, Person, Stammbaum } from "@/model/typen";
import { useStand } from "@/stand/kontext";

const ROLLEN: Record<Verwandtschaft, string> = {
  vater: "Vater",
  mutter: "Mutter",
  partner: "Partner/in",
  kind: "Kind",
};

export interface Bezug {
  person: Person;
  art: Verwandtschaft;
  /** Bei einem Kind: aus welcher Partnerschaft. Ohne Angabe wird gefragt, sobald es mehrere gibt; leer heißt jemand anderer. */
  familieId?: string;
  /** Vater oder Mutter gehört zu einem zweiten Elternpaar. */
  weitere?: true;
  /** Das Kind der Eltern ist als Bruder oder Schwester dieser Person gemeint; `familieId` steht dann fest. */
  geschwister?: Person;
}

interface Props {
  /** Ohne Bezug entsteht eine Person ohne Verknüpfung. */
  bezug?: Bezug;
  /** Schon beantwortet, etwa bei einem Namen durch Heirat. */
  heirat?: Heiratsantwort;
  /** Schon eingetippter Name. */
  name?: string;
  onZu: () => void;
  onFertig?: (person: Person) => void;
}

/** Nur einbinden, solange der Dialog offen sein soll; so beginnt er jedes Mal leer. */
export function PersonHinzufuegen({ bezug, heirat: vorab, name, onZu, onFertig }: Props) {
  const { baum, aendere, urheber } = useStand();
  const id = useId();
  const vornamefeld = useRef<HTMLInputElement>(null);
  const rollenname = bezug && (bezug.geschwister ? "Geschwister" : ROLLEN[bezug.art]);
  const fertig = useAblauf(rollenname ? `${rollenname} hinzufügen` : "Person hinzufügen");
  const [vorhandene, setzeVorhandene] = useState(false);
  const [vorname, setzeVorname] = useState(name ? teileName(name).vorname : "");
  const [nachname, setzeNachname] = useState(
    name ? teileName(name).nachname : bezug && bezug.art !== "partner" && bezug.art !== "mutter" ? (bezug.geschwister ?? bezug.person).nachname : "",
  );
  const [geschlecht, setzeGeschlecht] = useState<Geschlecht>(vorgabe(bezug));
  const [geburt, setzeGeburt] = useState("");
  const [tod, setzeTod] = useState({ verstorben: false, tod: "" });
  // Zu Adoptiveltern kommen die leiblichen dazu, sonst umgekehrt.
  const [elternart, setzeElternwahl] = useState<Elternart | undefined>(
    bezug?.weitere && !elternVon(baum, bezug.person).some((e) => nichtLeiblich(bezug.person, e.id)) ? "adoptiv" : undefined,
  );
  const rolle = bezug?.art === "vater" || bezug?.art === "mutter" ? bezug.art : undefined;
  const [fehler, setzeFehler] = useState("");

  // Bei einem Paar kommt vor dem Eintragen noch die Frage nach der Hochzeit.
  const [gewaehlt, setzeGewaehlt] = useState<Person>();
  /** Das gewählte Kind hat schon einen Elternteil: Dann kommt die Person hier dort als zweiter dazu. */
  const zweiter = bezug?.art === "kind" && !bezug.geschwister && gewaehlt ? alsZweiterElternteil(baum, gewaehlt, bezug.person) : undefined;
  // Der zweite Elternteil kommt zur ganzen Familie; bei Halbgeschwistern wäre das falsch.
  const kind = zweiter ? gewaehlt : rolle && !bezug?.weitere ? bezug!.person : undefined;
  const geschwister = kind ? (baum.familien[kind.elternFamilieId ?? ""]?.kinderIds ?? []).flatMap((k) => (k === kind.id ? [] : (baum.personen[k] ?? []))) : [];
  const familien = bezug?.art === "kind" && !bezug.geschwister ? familienVon(baum, bezug.person) : [];
  const [mit, setzeMit] = useState(() => anfangswert(familien, bezug?.geschwister ? undefined : bezug?.familieId));
  const [fehlerMit, setzeFehlerMit] = useState("");
  const fragtMitWem = !!bezug && familien.length > 0 && !zweiter;
  const kindfamilie = bezug?.art === "kind" ? baum.familien[(familien.length ? mit.wahl : bezug.familieId) ?? ""] : undefined;
  const anderer = kindfamilie ? partnerIn(baum, kindfamilie, bezug!.person) : mit.wahl === JEMAND_ANDERER ? mit.person : undefined;
  const auswahl = useMemo(
    () => (bezug ? [...moeglicheVerwandte(baum, bezug.person, bezug.art, anderer), ...(bezug.art === "kind" && !bezug.geschwister ? kinderMitPlatz(baum, bezug.person) : [])] : []),
    [baum, bezug, anderer],
  );

  // Erst mit beiden Namen: Marias gibt es viele.
  const schonDa = useMemo(
    () => (vorname.trim() && nachname.trim() ? aehnlichWie(baum, { vorname, nachname, geburt, geschlecht }, bezug?.person.id).slice(0, 3) : []),
    [baum, vorname, nachname, geburt, geschlecht, bezug],
  );

  const schonPaar = (a: Person, b: Person) => familienVon(baum, a).some((f) => partnerIds(f).includes(b.id) && (ereignis(f, "heirat") || ereignis(f, "scheidung")));
  const gegenueber = bezug && zweiterPartner(baum, bezug.person, bezug.art, bezug.weitere);
  const [heirat, setzeHeirat] = useState<Heiratsantwort>(vorab ?? {});
  const weissMitWem = () => {
    if (!fragtMitWem || mit.wahl) return true;
    setzeFehlerMit("Bitte wähle noch, wer der andere Elternteil ist.");
    return false;
  };
  const waehle = (person: Person) => {
    if ((gegenueber && !schonPaar(person, gegenueber)) || (bezug?.art === "kind" && person.elternFamilieId)) setzeGewaehlt(person);
    else if (weissMitWem()) uebernimm(person);
  };

  const uebernimm = (person: Person) => {
    const jemand = fragtMitWem && mit.wahl === JEMAND_ANDERER;
    const benannt = { vorname: mit.vorname.trim(), nachname: mit.nachname.trim() };
    const mitJemand = !jemand ? undefined : (mit.person ?? (benannt.vorname || benannt.nachname ? neuePerson({ ...benannt, geschlecht: anderesGeschlecht(bezug.person.geschlecht) }, urheber()) : undefined));
    aendere(`${vollerName(person)} hinzugefügt`, (stand, urheber) => {
      if (!bezug) return speicherePerson(stand, person, urheber);
      if (zweiter) return uebernimmAntwort(verknuepfe(stand, person.id, bezug.person, zweiter.rolle, urheber), zweiter.neben.id, bezug.person.id, heirat, urheber);
      const mitHeirat = (neu: Stammbaum) => (gegenueber ? uebernimmAntwort(neu, gegenueber.id, person.id, heirat, urheber) : neu);
      if (rolle && bezug.weitere) return mitHeirat(ergaenzeWeitereEltern(stand, bezug.person.id, person, rolle, elternart, urheber));
      if (mitJemand) return uebernimmAntwort(verknuepfeKindMit(stand, bezug.person.id, person, mitJemand, urheber), bezug.person.id, mitJemand.id, mit.heirat, urheber);
      const familieId = jemand ? EIGENE_FAMILIE : fragtMitWem ? mit.wahl : bezug.familieId || undefined;
      const neu = verknuepfe(stand, bezug.person.id, person, bezug.art, urheber, familieId);
      return mitHeirat(rolle && elternart ? setzeElternart(neu, bezug.person.id, { [person.id]: elternart }, urheber) : neu);
    });
    fertig();
    onZu();
    onFertig?.(person);
  };

  const sende = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog liegt im React-Baum des Formulars „Bearbeiten“; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    if (gewaehlt) return uebernimm(gewaehlt);
    if (vorhandene) return;
    if (!weissMitWem()) return;
    if (!vorname.trim() && !nachname.trim()) {
      setzeFehler("Bitte zumindest einen Vornamen oder Nachnamen eingeben.");
      return;
    }
    const geboren = trageEin([], "geburt", { datum: leseDatum(geburt) });
    uebernimm(
      neuePerson(
        {
          vorname: vorname.trim(),
          nachname: nachname.trim(),
          geschlecht,
          ereignisse: tod.verstorben ? trageSicherEin(geboren, "tod", { datum: leseDatum(tod.tod) }) : geboren,
        },
        urheber(),
      ),
    );
  };

  const waehleAndere = () => {
    setzeGewaehlt(undefined);
    // Datum und Namen galten der Hochzeit mit der bisher Gewählten.
    setzeHeirat(vorab ?? {});
  };
  const andere = <Button type="button" size="lg" variant="ghost" onClick={waehleAndere}>Andere Person wählen</Button>;
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        // Eingetippt wird zuerst der Name, auch wenn darüber noch eine Auswahl steht.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          vornamefeld.current?.focus();
        }}
      >
        <DialogTitle>{bezug ? `${bezug.weitere ? "Weitere Eltern: " : ""}${rollenname} hinzufügen` : "Person hinzufügen"}</DialogTitle>
        <DialogDescription>
          {bezug ? `Für ${vollerName(bezug.geschwister ?? bezug.person)}. ` : ""}{vorab ? "Der neue Name ist schon gespeichert, hier kommt noch die Hochzeit dazu." : "Weitere Angaben kannst du später ergänzen."}
        </DialogDescription>

        {/* Ein Formular um alles, auch um die Fragen zu einer schon eingetragenen Person: Nur so fragt das Fenster vor dem Schließen nach. */}
        <form onSubmit={sende} noValidate className="grid min-w-0 gap-4">
          {fragtMitWem && (
            <div className="grid min-w-0 gap-2">
              <MitWemWahl
                person={bezug!.person} baum={baum} familien={familien} wahl={mit.wahl}
                fehlerId={fehlerMit ? `${id}-mit-fehler` : undefined}
                onWahl={(wahl) => { setzeFehlerMit(""); setzeMit({ ...mit, wahl }); }}
              />
              {fehlerMit && <p id={`${id}-mit-fehler`} role="alert" className="text-destructive">{fehlerMit}</p>}
              {mit.wahl === JEMAND_ANDERER && <AndererElternteil person={bezug!.person} wert={mit} onWert={setzeMit} />}
            </div>
          )}

          {rolle && (
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-art`}>Verhältnis zum Kind</Label>
              <Artwahl id={`${id}-art`} wort={ROLLEN[rolle]} wert={elternart} onWert={setzeElternwahl} />
            </div>
          )}

          {geschwister.length > 0 && <p className="leading-snug">Gilt auch für {geschwister.map(kurzName).join(", ")}: {geschwister.length === 1 ? "Beide stehen" : "Alle stehen"} bei denselben Eltern.</p>}

          {gewaehlt && zweiter && bezug ? (
            <>
              <PersonenAngaben person={gewaehlt} />
              <p className="leading-snug">Eingetragen ist schon {kurzName(zweiter.neben)}. {kurzName(bezug.person)} kommt als zweiter Elternteil dazu.</p>
              {!schonPaar(bezug.person, zweiter.neben) && <HeiratFragen paar={[zweiter.neben, bezug.person]} wert={heirat} onWert={setzeHeirat} />}
              <FensterKnoepfe wort="Hinzufügen" onAbbrechen={onZu}>{andere}</FensterKnoepfe>
            </>
          ) : gewaehlt && gegenueber ? (
            <>
              <PersonenAngaben person={gewaehlt} />
              <HeiratFragen paar={[gegenueber, gewaehlt]} wert={heirat} onWert={setzeHeirat} />
              <FensterKnoepfe wort="Hinzufügen" onAbbrechen={onZu}>{andere}</FensterKnoepfe>
            </>
          ) : vorhandene ? (
            <>
              <PersonenSuche auswahl={auswahl} onWahl={waehle} autoFocus platzhalter="Schon eingetragene Person suchen …" />
              {bezug?.art === "kind" && (
                <p className="leading-snug text-muted-foreground">{bezug.geschwister ? "Wer hier fehlt, hat meist schon Eltern." : "Wer hier fehlt, hat meist schon beide Eltern."} Ändern lässt sich das auf der Seite des Kindes unter „Familie“.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Abbrechen onZu={onZu} />
                <Button type="button" size="lg" variant="ghost" onClick={() => setzeVorhandene(false)}>Stattdessen neue Person eingeben</Button>
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor={`${id}-vorname`}>Vorname</Label>
                  <Input
                    id={`${id}-vorname`}
                    ref={vornamefeld}
                    value={vorname}
                    onChange={(e) => setzeVorname(e.target.value)}
                    aria-invalid={!!fehler}
                    aria-describedby={fehler ? `${id}-fehler` : undefined}
                    autoComplete="off"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor={`${id}-nachname`}>Nachname</Label>
                  <Input
                    id={`${id}-nachname`}
                    value={nachname}
                    onChange={(e) => setzeNachname(e.target.value)}
                    autoComplete="off"
                  />
                </div>
              </div>
              {fehler && <p id={`${id}-fehler`} role="alert" className="text-destructive">{fehler}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Bei Vater und Mutter steht es schon fest. */}
                {!rolle && (
                  <div className="grid content-start gap-1.5">
                    <Label htmlFor={`${id}-geschlecht`}>Geschlecht</Label>
                    <GeschlechtWahl id={`${id}-geschlecht`} wert={geschlecht} onWert={setzeGeschlecht} />
                  </div>
                )}
                <DatumFeld beschriftung="Geburtsdatum" wert={geburt} onWert={setzeGeburt} />
                <VerstorbenFelder {...tod} onWert={setzeTod} className={rolle ? "sm:pt-7" : "sm:col-start-2"} />
              </div>
              {gegenueber && <HeiratFragen paar={[gegenueber, { vorname, nachname }]} wert={heirat} onWert={setzeHeirat} />}
              <SchonDa personen={schonDa} waehlbar={auswahl} onWahl={waehle} sonst="Ist es jemand anderer, geh einfach auf „Hinzufügen“." />
              {bezug && auswahl.length > 0 && (
                <Button type="button" variant="outline" onClick={() => setzeVorhandene(true)}>
                  Schon eingetragene Person wählen
                </Button>
              )}
              <FensterKnoepfe wort="Hinzufügen" onAbbrechen={onZu} />
            </>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Auch neben der Suche: Es kann vorher schon ein Name getippt worden sein. */
function Abbrechen({ onZu }: { onZu: () => void }) {
  const schuetze = useFensterschutz();
  return <Button type="button" size="lg" variant="outline" onClick={() => schuetze(onZu)}>Abbrechen</Button>;
}

function vorgabe(bezug: Props["bezug"]): Geschlecht {
  if (bezug?.art === "vater") return "m";
  if (bezug?.art === "mutter") return "w";
  if (bezug?.art === "partner" && bezug.person.geschlecht !== "u") return bezug.person.geschlecht === "m" ? "w" : "m";
  return "u";
}

export function GeschlechtWahl({ id, wert, onWert }: { id: string; wert: Geschlecht; onWert: (g: Geschlecht) => void }) {
  return (
    <NativeSelect id={id} value={wert} onChange={(e) => onWert(e.target.value as Geschlecht)}>
      <NativeSelectOption value="u">Nicht angegeben</NativeSelectOption>
      <NativeSelectOption value="w">Weiblich</NativeSelectOption>
      <NativeSelectOption value="m">Männlich</NativeSelectOption>
    </NativeSelect>
  );
}
