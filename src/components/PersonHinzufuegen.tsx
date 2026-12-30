import { Plus } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { AndererElternteil, AndererElternteilKlappe, MitWemWahl } from "@/components/AndererElternteil";
import { AuchElternteil, type JaNein } from "@/components/AuchElternteil";
import { DatumFeld } from "@/components/DatumFeld";
import { Artwahl } from "@/components/ElternBearbeiten";
import { HeiratFragen } from "@/components/HeiratAngaben";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { PersonenSuche } from "@/components/PersonenSuche";
import { SchonDa } from "@/components/SchonDa";
import { VerstorbenFelder } from "@/components/VerstorbenFelder";
import { Knopfwahl, Wahlreihe } from "@/components/Wahlreihe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFensterschutz } from "@/lib/fensterschutz";
import { useAblauf } from "@/lib/nutzung";
import { alleOrte, elternVon, familienVon, ereignis, istUnverheiratet, kurzName, paarname, partnerIds, partnerIn, vollerName } from "@/model/abfragen";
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
  verknuepfeGeschwister,
  verknuepfeKindMit,
  type Urheber,
  type Verwandtschaft,
} from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { trageEin, trageSicherEin } from "@/model/ergaenzung";
import { uebernimmAntwort, zweiterPartner, type Heiratsantwort } from "@/model/heirat";
import { aehnlichWie } from "@/model/nochjemand";
import { teileName } from "@/model/namensheirat";
import type { Elternart, Geschlecht, Person, Stammbaum } from "@/model/typen";
import { andereElternDazu, grundWarumNicht, kannDazu, moeglicheGeschwister, naheliegendeEltern, verknuepfePartner, vornamen } from "@/model/zusammengehoerig";
import { useStand } from "@/stand/kontext";

const ROLLEN: Record<Verwandtschaft, string> = {
  vater: "Vater",
  mutter: "Mutter",
  partner: "Partner/in",
  kind: "Kind",
};

/** Was vor dem Eintragen beantwortet sein muss, in der Reihenfolge im Fenster. */
type Pflichtfrage = "mit" | "art" | "neben" | "name";

export interface Bezug {
  person: Person;
  art: Verwandtschaft;
  /** Bei einem Kind: aus welcher Partnerschaft. Ohne Angabe wird gefragt, sobald es mehrere gibt; leer heißt jemand anderer. */
  familieId?: string;
  /** Vater oder Mutter gehört zu einem zweiten Elternpaar. */
  weitere?: true;
  /** Das Kind der Eltern ist als Bruder oder Schwester dieser Person gemeint, siehe `geschwisterBezug`. */
  geschwister?: Person;
}

interface Props {
  /** Ohne Bezug entsteht eine Person ohne Verknüpfung. */
  bezug?: Bezug;
  /** Schon beantwortet, etwa bei einem Namen durch Heirat. */
  heirat?: Heiratsantwort;
  /** Schon eingetippter Name. */
  name?: string;
  /** Trägt noch nichts ein, sondern gibt die Person nur weiter: Das Fenster darunter speichert alles zusammen. */
  entwurf?: boolean;
  onZu: () => void;
  onFertig?: (person: Person) => void;
}

/** Nur einbinden, solange der Dialog offen sein soll; so beginnt er jedes Mal leer. */
export function PersonHinzufuegen({ bezug, heirat: vorab, name, entwurf, onZu, onFertig }: Props) {
  const { baum, aendere, urheber } = useStand();
  const id = useId();
  const vornamefeld = useRef<HTMLInputElement>(null);
  const formular = useRef<HTMLFormElement>(null);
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
  /** Beim Abtippen aus Urkunden steht der Ort dabei; sonst bliebe das Feld meist leer. */
  const [mitOrt, setzeMitOrt] = useState(false);
  const ortsfokus = useRef(false);
  const [orte, setzeOrte] = useState({ geburt: "", tod: "" });
  /** Wer zuletzt mit „Noch ein Kind“ eingetragen wurde; dann bleibt das Fenster offen. */
  const [zuletzt, setzeZuletzt] = useState<Person>();
  const [runde, setzeRunde] = useState(0);
  useEffect(() => {
    if (runde) vornamefeld.current?.focus();
  }, [runde]);
  // Bei einem zweiten Elternpaar ist nichts naheliegend; dort steht zuerst „Bitte wählen“.
  const [elternwahl, setzeElternwahl] = useState<{ art: Elternart | undefined } | undefined>(bezug?.weitere ? undefined : { art: undefined });
  const elternart = elternwahl?.art;
  const rolle = bezug?.art === "vater" || bezug?.art === "mutter" ? bezug.art : undefined;
  /** Was beim letzten „Hinzufügen“ noch fehlte. `mal` zählt mit, damit auch ein zweiter Klick wieder hinführt. */
  const [gemeldet, setzeGemeldet] = useState<{ fragen: Pflichtfrage[]; mal: number }>({ fragen: [], mal: 0 });

  // Bei einem Paar kommt vor dem Eintragen noch die Frage nach der Hochzeit.
  const [gewaehlt, setzeGewaehlt] = useState<Person>();
  /** Beim zweiten Elternpaar: Meist ist der andere Elternteil einer, der schon dasteht, etwa der Vater neben der Stiefmutter. */
  const erste = bezug?.weitere ? elternVon(baum, bezug.person) : [];
  const zweitfamilie = bezug?.weitere ? baum.familien[bezug.person.weitereElternFamilieId ?? ""] : undefined;
  const gegenrolle = erste.filter((e) => e.geschlecht !== (rolle === "vater" ? "m" : "w"));
  const fragtDazu = !!rolle && !zweitfamilie && gegenrolle.length > 0;
  const [neben, setzeNeben] = useState<string>();
  const mitErstem = fragtDazu ? gegenrolle.find((e) => e.id === neben) : undefined;
  /** Der schon Eingetragene, der im zweiten Paar noch fehlt. Als was er gilt, steht schon fest. */
  const nachzutragen = useMemo(() => {
    const zweite = bezug?.weitere && baum.familien[bezug.person.weitereElternFamilieId ?? ""];
    const eltern = zweite ? elternVon(baum, bezug.person) : [];
    return zweite && !eltern.some((e) => partnerIds(zweite).includes(e.id)) ? eltern.filter((e) => e.geschlecht !== (bezug.art === "vater" ? "w" : "m")) : [];
  }, [baum, bezug]);
  const schonElternteil = !!gewaehlt && erste.some((e) => e.id === gewaehlt.id);
  /** Das gewählte Kind hat schon einen Elternteil: Dann kommt die Person hier dort als zweiter dazu. */
  const zweiter = bezug?.art === "kind" && !bezug.geschwister && gewaehlt ? alsZweiterElternteil(baum, gewaehlt, bezug.person) : undefined;
  // Der zweite Elternteil kommt zur ganzen Familie; bei Halbgeschwistern wäre das falsch.
  const kind = zweiter ? gewaehlt : rolle && !bezug?.weitere ? bezug!.person : undefined;
  const mitGeschwistern = kind ? (baum.familien[kind.elternFamilieId ?? ""]?.kinderIds ?? []).flatMap((k) => (k === kind.id ? [] : (baum.personen[k] ?? []))) : [];

  const bruder = bezug?.geschwister && (baum.personen[bezug.geschwister.id] ?? bezug.geschwister);
  const gemeinsame = bruder && elternVon(baum, bruder);
  /** Bei Halbgeschwistern: der eine gemeinsame Elternteil. */
  const [nurBei, setzeNurBei] = useState<string>();
  const halb = nurBei ? baum.personen[nurBei] : undefined;
  /** Bei wem das Kind eingetragen wird. */
  const elternteil = bezug?.art === "kind" ? (halb ?? (bruder ? undefined : (baum.personen[bezug.person.id] ?? bezug.person))) : undefined;
  const familien = elternteil ? familienVon(baum, elternteil).filter((f) => !halb || f.id !== bruder?.elternFamilieId) : [];
  const [mitWahl, setzeMit] = useState(() => anfangswert(familien, bezug?.geschwister ? undefined : bezug?.familieId));
  // Weitere Kinder kommen zu denselben Eltern wie das eben eingetragene.
  const vorige = baum.personen[zuletzt?.id ?? ""]?.elternFamilieId;
  const mit = mitWahl.wahl || !familien.some((f) => f.id === vorige) ? mitWahl : { ...mitWahl, wahl: vorige };
  const fragtMitWem = !!elternteil && familien.length > 0 && !zweiter;
  /** Noch kein Partner da: Der andere Elternteil steht hinter einer Zeile zum Aufklappen. */
  const kannAnderen = !!elternteil && !familien.length && !zweiter;
  const mitJemandAnderem = (fragtMitWem || kannAnderen) && mit.wahl === JEMAND_ANDERER;
  const kindfamilie = bezug?.art === "kind" ? baum.familien[(familien.length ? mit.wahl : halb ? undefined : bezug.familieId) ?? ""] : undefined;
  const anderer = kindfamilie ? partnerIn(baum, kindfamilie, elternteil ?? bezug!.person) : mitJemandAnderem ? mit.person : undefined;
  const auswahl = useMemo(() => {
    if (!bezug) return [];
    if (bruder && !elternteil && !gemeinsame?.length) return moeglicheGeschwister(baum, bruder);
    // Wer oben als schon eingetragen angeboten wird, muss auch unten und in der Suche wählbar sein; sonst entsteht er doppelt.
    return [...nachzutragen, ...moeglicheVerwandte(baum, elternteil ?? bezug.person, bezug.art, anderer), ...(bezug.art === "kind" && !bruder ? kinderMitPlatz(baum, bezug.person) : [])];
  }, [baum, bezug, anderer, bruder, elternteil, gemeinsame?.length, nachzutragen]);
  const naheliegend = useMemo(() => (rolle && !bezug?.weitere ? naheliegendeEltern(baum, bezug!.person, rolle) : []), [baum, bezug, rolle]);

  const ersterElternteil = rolle && elternVon(baum, bezug!.person)[0];

  /** Kinder, bei denen der neue Partner auch der andere Elternteil sein kann. */
  const allein = useMemo(() => (bezug?.art === "partner" ? kannDazu(baum, bezug.person, gewaehlt) : []), [baum, bezug, gewaehlt]);
  const [auch, setzeAuch] = useState<Record<string, JaNein>>({});
  /** Der gewählte Vater hat Partnerinnen: Ist eine davon die Mutter? Und umgekehrt. */
  const dazu = useMemo(() => (gewaehlt && rolle && !bezug?.weitere ? andereElternDazu(baum, bezug!.person, gewaehlt, rolle) : []), [baum, bezug, gewaehlt, rolle]);
  const [dazuWahl, setzeDazuWahl] = useState<string>();

  // Erst mit beiden Namen: Marias gibt es viele.
  const schonDa = useMemo(
    () => (vorname.trim() && nachname.trim() ? aehnlichWie(baum, { vorname, nachname, geburt, geschlecht }, bezug?.person.id).slice(0, 3) : []),
    [baum, vorname, nachname, geburt, geschlecht, bezug],
  );

  /** Die beiden sind schon ein Paar, und auch „nicht verheiratet“ ist beantwortet. */
  const schonPaar = (a: Person, b: Person) => familienVon(baum, a).some((f) => partnerIds(f).includes(b.id) && (ereignis(f, "heirat") || ereignis(f, "scheidung") || istUnverheiratet(f)));
  const gegenueber = mitErstem ?? (bezug && zweiterPartner(baum, bezug.person, bezug.art, bezug.weitere));
  const [heirat, setzeHeirat] = useState<Heiratsantwort>(vorab ?? {});
  const offen: Pflichtfrage[] = [
    ...(fragtMitWem && !mit.wahl ? (["mit"] as const) : []),
    ...(bezug?.weitere && !elternwahl && !schonElternteil ? (["art"] as const) : []),
    ...(fragtDazu && !neben ? (["neben"] as const) : []),
    ...(!gewaehlt && !vorname.trim() && !nachname.trim() ? (["name"] as const) : []),
  ];
  const fehlt = (frage: Pflichtfrage) => gemeldet.fragen.includes(frage) && offen.includes(frage);
  /** Alles Fehlende auf einmal, sonst braucht jede Frage einen eigenen Anlauf. */
  const melde = (fragen: Pflichtfrage[]) => {
    setzeGemeldet(({ mal }) => ({ fragen, mal: mal + 1 }));
    return !fragen.length;
  };
  const zuFrage = (frage: Pflichtfrage) => {
    const bereich = formular.current?.querySelector(`[data-frage="${frage}"]`);
    bereich?.querySelector<HTMLElement>("select, input")?.focus({ preventScroll: true });
    // Am Handy steht „Hinzufügen“ weit unter den Fragen; Frage und Meldung sollen beide zu sehen sein.
    bereich?.scrollIntoView({ block: "nearest" });
  };
  useEffect(() => {
    if (gemeldet.fragen[0]) zuFrage(gemeldet.fragen[0]);
  }, [gemeldet]);
  const waehle = (person: Person) => {
    // Hier gehören Verhältnis und anderer Elternteil dazu; übernommen wird erst mit „Hinzufügen“.
    if (bezug?.weitere) return setzeGewaehlt(person);
    const mehrZuFragen = rolle && andereElternDazu(baum, bezug!.person, person, rolle).length > 0;
    if (mehrZuFragen || (gegenueber && !schonPaar(person, gegenueber)) || (bezug?.art === "kind" && person.elternFamilieId)) setzeGewaehlt(person);
    else if (melde(offen.filter((f) => f === "mit"))) uebernimm(person);
  };

  const uebernimm = (person: Person, noch = false) => {
    /** Wird nach der Hochzeit nicht gefragt, gilt auch keine Antwort, die vorher zu einem getippten Namen gegeben wurde. */
    const antwort = (a: Person, b: Person) => (schonPaar(a, b) ? {} : heirat);
    const jemand = mitJemandAnderem;
    const benannt = { vorname: mit.vorname.trim(), nachname: mit.nachname.trim() };
    const mitJemand = !jemand ? undefined : (mit.person ?? (benannt.vorname || benannt.nachname ? neuePerson({ ...benannt, geschlecht: anderesGeschlecht(elternteil!.geschlecht) }, urheber()) : undefined));
    const ergaenze = (stand: Stammbaum, wer: Urheber) => {
      const art = schonElternteil ? bezug!.person.elternArt?.[person.id] : elternart;
      return ergaenzeWeitereEltern(stand, bezug!.person.id, person, rolle!, art, wer, mitErstem?.id);
    };
    if (!entwurf) aendere(`${vollerName(person)} hinzugefügt${bezug?.weitere ? werImBaum(baum, ergaenze(baum, urheber()), bezug.person.id) : ""}`, (stand, urheber) => {
      if (!bezug) return speicherePerson(stand, person, urheber);
      if (zweiter) return uebernimmAntwort(verknuepfe(stand, person.id, bezug.person, zweiter.rolle, urheber), zweiter.neben.id, bezug.person.id, antwort(zweiter.neben, bezug.person), urheber);
      const mitHeirat = (neu: Stammbaum) => (gegenueber ? uebernimmAntwort(neu, gegenueber.id, person.id, antwort(gegenueber, person), urheber) : neu);
      if (rolle && bezug.weitere) return mitHeirat(ergaenze(stand, urheber));
      if (bruder && !elternteil) return verknuepfeGeschwister(stand, bruder.id, person, urheber);
      if (bezug.art === "partner") return mitHeirat(verknuepfePartner(stand, bezug.person.id, person, allein.flatMap((a) => (auch[a.familie.id] === "ja" ? [a.familie.id] : [])), urheber));
      if (elternteil) {
        if (mitJemand) return uebernimmAntwort(verknuepfeKindMit(stand, elternteil.id, person, mitJemand, urheber), elternteil.id, mitJemand.id, mit.heirat, urheber);
        return verknuepfe(stand, elternteil.id, person, "kind", urheber, jemand || (halb && !fragtMitWem) ? EIGENE_FAMILIE : fragtMitWem ? mit.wahl : undefined);
      }
      const neu = verknuepfe(stand, bezug.person.id, person, bezug.art, urheber);
      const mitArt = rolle && elternart ? setzeElternart(neu, bezug.person.id, { [person.id]: elternart }, urheber) : neu;
      const partner = rolle && stand.personen[dazu.find((p) => p.id === dazuWahl)?.id ?? ""];
      return mitHeirat(partner ? verknuepfe(mitArt, bezug.person.id, partner, rolle === "vater" ? "mutter" : "vater", urheber) : mitArt);
    });
    fertig();
    if (noch) {
      setzeZuletzt(person);
      setzeVorname("");
      setzeGeschlecht("u");
      setzeGeburt("");
      setzeTod({ verstorben: false, tod: "" });
      setzeOrte({ geburt: "", tod: "" });
      setzeGemeldet({ fragen: [], mal: 0 });
      setzeMit({ ...anfangswert([]) });
      setzeRunde((n) => n + 1);
      return;
    }
    onZu();
    onFertig?.(person);
  };

  const sende = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog liegt im React-Baum des Formulars „Bearbeiten“; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    trage();
  };
  const trage = (noch = false) => {
    if (vorhandene && !gewaehlt) return;
    if (!melde(offen)) return;
    if (gewaehlt) return uebernimm(gewaehlt);
    const geboren = trageEin([], "geburt", { datum: leseDatum(geburt), ort: orte.geburt.trim() });
    uebernimm(
      neuePerson(
        {
          vorname: vorname.trim(),
          nachname: nachname.trim(),
          geschlecht,
          ereignisse: tod.verstorben ? trageSicherEin(geboren, "tod", { datum: leseDatum(tod.tod), ort: orte.tod.trim() }) : geboren,
        },
        urheber(),
      ),
      noch,
    );
  };

  /** Auch nach „Noch ein Kind“ soll zu sehen sein, wer dazugekommen ist. */
  const zu = () => {
    onZu();
    if (zuletzt) onFertig?.(zuletzt);
  };

  const waehleAndere = () => {
    setzeGewaehlt(undefined);
    setzeDazuWahl(undefined);
    setzeAuch({});
    // Datum und Namen galten der Hochzeit mit der bisher Gewählten.
    setzeHeirat(vorab ?? {});
  };
  const ortsfeld = (art: "geburt" | "tod", beschriftung: string) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`${id}-ort-${art}`}>{beschriftung}</Label>
      <Input
        id={`${id}-ort-${art}`} list={`${id}-orte`} value={orte[art]} onChange={(e) => setzeOrte({ ...orte, [art]: e.target.value })} autoComplete="off"
        ref={(feld) => { if (feld && ortsfokus.current) { ortsfokus.current = false; feld.focus(); } }}
      />
    </div>
  );
  const andere = <Button type="button" size="lg" variant="ghost" onClick={waehleAndere}>Andere Person wählen</Button>;
  return (
    <Dialog open onOpenChange={(offen) => !offen && zu()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        // Eine Pflichtfrage über dem Namen darf man nicht überspringen; ist dort alles klar, beginnt es beim Namen.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          zuFrage(offen[0] ?? "name");
        }}
      >
        <DialogTitle>{bezug ? `${bezug.weitere ? "Weitere Eltern: " : ""}${rollenname} hinzufügen` : "Person hinzufügen"}</DialogTitle>
        <DialogDescription>
          {bezug ? `Für ${vollerName(bezug.geschwister ?? bezug.person)}. ` : ""}{vorab ? "Der neue Name ist schon gespeichert, hier kommt noch die Hochzeit dazu." : "Weitere Angaben kannst du später ergänzen."}
        </DialogDescription>

        {/* Ein Formular um alles, auch um die Fragen zu einer schon eingetragenen Person: Nur so fragt das Fenster vor dem Schließen nach. */}
        <form key={runde} ref={formular} onSubmit={sende} noValidate data-runde={runde || undefined} className="grid min-w-0 gap-4">
          {mitOrt && <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>}
          {zuletzt && <p role="status" className="rounded-lg border-2 border-primary/50 bg-accent/50 px-3 py-2 leading-snug font-medium">{kurzName(zuletzt)} ist eingetragen.</p>}

          {/* Vorgewählt ist, was ohne diese Frage gälte. So sieht man es und kann es ändern. */}
          {bruder && gemeinsame && gemeinsame.length > 1 && (
            <Wahlreihe
              frage="Wer sind die Eltern?"
              wahl={[["", `${vornamen(gemeinsame)}, wie bei ${bruder.vorname || kurzName(bruder)}`], ...gemeinsame.map((e) => [e.id, `Nur ${e.vorname || kurzName(e)}`] as const)]}
              wert={nurBei ?? ""}
              onWert={(wer) => { setzeNurBei(wer || undefined); setzeMit(anfangswert([])); setzeGemeldet({ fragen: [], mal: 0 }); }}
            />
          )}

          {kannAnderen && !vorhandene && !gewaehlt && (
            <AndererElternteilKlappe offen={mitJemandAnderem} onAuf={() => setzeMit({ ...mit, wahl: JEMAND_ANDERER })}>
              <AndererElternteil person={elternteil} wert={mit} onWert={setzeMit} />
            </AndererElternteilKlappe>
          )}
          {/* Nach „Noch ein Kind“ gibt es ohne eingetragenen Partner nichts zu fragen. */}
          {fragtMitWem && !(zuletzt && familien.length === 1 && !partnerIn(baum, familien[0]!, elternteil)) && (
            <div data-frage="mit" className="grid min-w-0 scroll-my-6 gap-2">
              <MitWemWahl
                person={elternteil} baum={baum} familien={familien} wahl={mit.wahl}
                fehlerId={fehlt("mit") ? `${id}-mit-fehler` : undefined}
                onWahl={(wahl) => setzeMit({ ...mit, wahl })}
              />
              {fehlt("mit") && <p id={`${id}-mit-fehler`} role="alert" className="text-destructive">Bitte wähle noch, wer der andere Elternteil ist.</p>}
              {mitJemandAnderem && <AndererElternteil person={elternteil} wert={mit} onWert={setzeMit} />}
            </div>
          )}

          {rolle && !schonElternteil && (
            <div data-frage="art" className="grid scroll-my-6 gap-1.5">
              <Label htmlFor={`${id}-art`}>Verhältnis zum Kind</Label>
              <Artwahl id={`${id}-art`} wort={ROLLEN[rolle]} wert={elternart} offen={!elternwahl} onWert={(art) => setzeElternwahl({ art })} fehlerId={fehlt("art") ? `${id}-art-fehler` : undefined} />
              {fehlt("art") && <p id={`${id}-art-fehler`} role="alert" className="text-destructive">Bitte wähle noch das Verhältnis zum Kind.</p>}
            </div>
          )}
          {fragtDazu && (
            <div data-frage="neben" className="grid min-w-0 scroll-my-6 gap-2">
              <Wahlreihe
                frage={rolle === "vater" ? "Wer ist die Mutter dazu?" : "Wer ist der Vater dazu?"}
                wahl={[...gegenrolle.map((e) => [e.id, kurzName(e)] as const), ["jemand", "Jemand anderer"], ["unbekannt", "Weiß ich nicht"]]}
                wert={neben} onWert={(wer) => { setzeNeben(wer); setzeHeirat(vorab ?? {}); }}
                fehlerId={fehlt("neben") ? `${id}-neben-fehler` : undefined}
              />
              {fehlt("neben") && <p id={`${id}-neben-fehler`} role="alert" className="text-destructive">{rolle === "vater" ? "Bitte wähle noch, wer die Mutter dazu ist." : "Bitte wähle noch, wer der Vater dazu ist."}</p>}
            </div>
          )}
          {neben === "jemand" && fragtDazu && <p className="leading-snug text-muted-foreground">{rolle === "vater" ? "Die Mutter" : "Den Vater"} kannst du danach unter „Art der Elternschaft“ eintragen.</p>}

          {mitGeschwistern.length > 0 && <p className="leading-snug">Gilt auch für {mitGeschwistern.map(kurzName).join(", ")}: {mitGeschwistern.length === 1 ? "Beide stehen" : "Alle stehen"} bei denselben Eltern.</p>}

          {gewaehlt && zweiter && bezug ? (
            <>
              <PersonenAngaben person={gewaehlt} />
              <p className="leading-snug">Eingetragen ist schon {kurzName(zweiter.neben)}. {kurzName(bezug.person)} kommt als zweiter Elternteil dazu.</p>
              {!schonPaar(bezug.person, zweiter.neben) && <HeiratFragen paar={[zweiter.neben, bezug.person]} wert={heirat} onWert={setzeHeirat} />}
              <FensterKnoepfe wort="Hinzufügen" onAbbrechen={zu}>{andere}</FensterKnoepfe>
            </>
          ) : gewaehlt ? (
            <>
              <PersonenAngaben person={gewaehlt} />
              <AuchElternteil allein={allein} partner={gewaehlt} wert={auch} onWert={setzeAuch} />
              {dazu.length > 0 && (
                <Wahlreihe
                  frage={`Wer ist ${rolle === "vater" ? "die Mutter" : "der Vater"} von ${bezug!.person.vorname || kurzName(bezug!.person)}?`}
                  wahl={[...dazu.map((p) => [p.id, kurzName(p)] as const), ["jemand", "Jemand anderer"], ["unbekannt", "Weiß ich nicht"]]}
                  wert={dazuWahl} onWert={setzeDazuWahl}
                />
              )}
              {gegenueber && !schonPaar(gegenueber, gewaehlt) && <HeiratFragen paar={[gegenueber, gewaehlt]} wert={heirat} onWert={setzeHeirat} />}
              <FensterKnoepfe wort="Hinzufügen" onAbbrechen={zu}>{andere}</FensterKnoepfe>
            </>
          ) : vorhandene ? (
            <>
              <PersonenSuche
                auswahl={auswahl} onWahl={waehle} autoFocus platzhalter="Schon eingetragene Person suchen …"
                grund={(p) => (bezug ? grundWarumNicht(baum, elternteil ?? bruder ?? bezug.person, bruder && !elternteil ? "geschwister" : bezug.art, p) : "")}
                onNeu={(getippt) => {
                  const teile = teileName(getippt);
                  setzeVorname(teile.vorname);
                  if (teile.nachname) setzeNachname(teile.nachname);
                  setzeVorhandene(false);
                }}
              />
              {bezug?.art === "kind" && (
                <p className="leading-snug text-muted-foreground">{bezug.geschwister ? "Wer hier fehlt, hat meist schon Eltern." : "Wer hier fehlt, hat meist schon beide Eltern."} Ändern lässt sich das auf der Seite des Kindes unter „Familie“.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Abbrechen onZu={zu} />
                <Button type="button" size="lg" variant="ghost" onClick={() => setzeVorhandene(false)}>Stattdessen neue Person eingeben</Button>
              </div>
            </>
          ) : (
            <>
              <SchonDa titel={nachzutragen.length ? "Schon als Elternteil eingetragen" : undefined} personen={nachzutragen} waehlbar={nachzutragen} onWahl={waehle} sonst="Ist es jemand anderer, trag die Person unten ein." />
              <SchonDa
                titel={ersterElternteil && `${rolle === "mutter" ? "Partnerin" : "Partner"} von ${kurzName(ersterElternteil)}`}
                personen={naheliegend} waehlbar={naheliegend} onWahl={waehle} sonst="Ist es jemand anderer, trag die Person unten ein."
              />
              <div data-frage="name" className="grid scroll-my-6 gap-2">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor={`${id}-vorname`}>Vorname</Label>
                    <Input
                      id={`${id}-vorname`}
                      ref={vornamefeld}
                      value={vorname}
                      onChange={(e) => setzeVorname(e.target.value)}
                      aria-invalid={fehlt("name")}
                      aria-describedby={fehlt("name") ? `${id}-fehler` : undefined}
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
                {fehlt("name") && <p id={`${id}-fehler`} role="alert" className="text-destructive">Bitte zumindest einen Vornamen oder Nachnamen eingeben.</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Bei Vater und Mutter steht es schon fest. */}
                {!rolle && <GeschlechtWahl wert={geschlecht} onWert={setzeGeschlecht} className="sm:col-span-2" />}
                <div className="grid content-start gap-3">
                  <DatumFeld beschriftung="Geburtsdatum" wert={geburt} onWert={setzeGeburt} />
                  {mitOrt ? ortsfeld("geburt", "Geburtsort") : (
                    <Button type="button" variant="ghost" className="-mt-2 -ml-2 justify-self-start px-2 text-primary has-[>svg]:px-2" data-knopf="Ort" onClick={() => { setzeMitOrt(true); ortsfokus.current = true; }}>
                      <Plus aria-hidden="true" />
                      Ort
                    </Button>
                  )}
                </div>
                <div className="grid content-start gap-3">
                  <VerstorbenFelder {...tod} geburt={geburt} onWert={setzeTod} className="sm:pt-7" />
                  {mitOrt && tod.verstorben && ortsfeld("tod", "Sterbeort")}
                </div>
              </div>
              <AuchElternteil allein={allein} partner={{ vorname, nachname, geschlecht }} wert={auch} onWert={setzeAuch} />
              {gegenueber && <HeiratFragen paar={[gegenueber, { vorname, nachname }]} wert={heirat} onWert={setzeHeirat} />}
              <SchonDa personen={schonDa} waehlbar={auswahl} onWahl={waehle} sonst="Ist es jemand anderer, geh einfach auf „Hinzufügen“." />
              {bezug && auswahl.length > 0 && (
                <Button type="button" variant="outline" onClick={() => setzeVorhandene(true)}>
                  Schon eingetragene Person wählen
                </Button>
              )}
              <FensterKnoepfe wort="Hinzufügen" abbrechen={zuletzt ? "Fertig" : undefined} onAbbrechen={zu}>
                {bezug?.art === "kind" && <Button type="button" size="lg" variant="outline" className="border-primary bg-card text-primary" onClick={() => trage(true)}>{bruder ? "Noch ein Geschwister" : "Noch ein Kind"}</Button>}
              </FensterKnoepfe>
            </>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rückt ein anderes Paar in den Baum, soll man es lesen und zurücknehmen können. */
function werImBaum(vorher: Stammbaum, nachher: Stammbaum, kindId: string): string {
  const jetzt = nachher.personen[kindId]?.elternFamilieId;
  return jetzt && jetzt !== vorher.personen[kindId]?.elternFamilieId ? `. Im Baum stehen jetzt ${paarname(nachher, jetzt)}` : "";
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

const GESCHLECHTER = [["w", "Weiblich"], ["m", "Männlich"], ["u", "Keine Angabe"]] as const;

export function GeschlechtWahl({ wert, onWert, className }: { wert: Geschlecht; onWert: (g: Geschlecht) => void; className?: string }) {
  return <Knopfwahl frage="Geschlecht" wahl={GESCHLECHTER} wert={wert} onWert={onWert} className={className} />;
}
