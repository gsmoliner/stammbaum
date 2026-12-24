import { Check, ExternalLink, Plus, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Navigate, useParams } from "react-router";
import { NichtGefunden } from "@/components/NichtGefunden";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { holeVerwandte, sucheBeiWikitree, WikitreeFehler, type Grund } from "@/lib/wikitree";
import { kurzName, lebenszeile, lebtVielleicht, vollerName } from "@/model/abfragen";
import { fehlendeEltern, type Verwandtschaft } from "@/model/bearbeiten";
import { passtSo } from "@/model/luecken";
import type { Person } from "@/model/typen";
import { adresseVon, alsFelder, ausFeldern, hatLink, merkeLink, ordne, schluesselFuer, schonDa, suchangaben, zeigeWikidatum, type Bewertung, type Suchfelder, type Verwandte, type WikiPerson } from "@/model/wikitree";
import { useStand } from "@/stand/kontext";

const FEHLER: Record<Grund, string> = {
  fehlt: "Die Suche gibt es nur unter alois-ahnenbuch.pages.dev und nur mit Internet.",
  zuoft: "WikiTree nimmt gerade keine weiteren Anfragen an. Bitte versuche es in einer Stunde noch einmal.",
  netz: "WikiTree ist gerade nicht erreichbar. Bitte versuche es später noch einmal.",
};
const fehlertext = (e: unknown) => FEHLER[e instanceof WikitreeFehler ? e.grund : "netz"];

/** Sucht bei WikiTree, für eine verstorbene Person oder mit frei eingetippten Angaben. Übernimmt nichts. */
export function Wikitree() {
  const { id } = useParams();
  const { baum } = useStand();
  if (!id) return <Suche key="frei" />;
  const person = baum.personen[id];
  if (!person) return <NichtGefunden />;
  if (lebtVielleicht(person)) return <Navigate to={`/person/${id}`} replace />;
  return <Suche key={id} person={person} />;
}

/** Mehr gibt WikiTree je Suche nicht her. */
const HOECHSTENS = 100;

function Suche({ person }: { person?: Person }) {
  const { baum, aendere } = useStand();
  const id = useId();
  const vorschlag = person && suchangaben(person);
  const [felder, setzeFelder] = useState(() => alsFelder(vorschlag));
  const [gefunden, setzeGefunden] = useState<WikiPerson[]>();
  const [alle, setzeAlle] = useState(false);
  const [sucht, setzeSucht] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const abbruch = useRef(new AbortController());
  useEffect(() => {
    const steuerung = (abbruch.current = new AbortController());
    return () => steuerung.abort();
  }, []);

  const suche = async (e: FormEvent) => {
    e.preventDefault();
    if (sucht) return;
    const angaben = ausFeldern(felder, vorschlag);
    if (typeof angaben === "string") return setzeFehler(angaben);
    const { signal } = abbruch.current;
    setzeSucht(true);
    setzeFehler("");
    try {
      const neu = await sucheBeiWikitree(angaben, signal);
      if (!signal.aborted) {
        setzeGefunden(neu);
        setzeAlle(false);
      }
    } catch (e) {
      if (!signal.aborted) setzeFehler(fehlertext(e));
    }
    if (!signal.aborted) setzeSucht(false);
  };
  const feld = (name: keyof Suchfelder, beschriftung: string, jahr = false) => (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={`${id}-${name}`}>{beschriftung}</Label>
      <Input
        id={`${id}-${name}`}
        value={felder[name]}
        onChange={(e) => setzeFelder((f) => ({ ...f, [name]: e.target.value }))}
        inputMode={jahr ? "numeric" : undefined}
        aria-describedby={name === "ort" ? `${id}-ort-hinweis` : undefined}
        autoComplete="off"
      />
      {name === "ort" && <p id={`${id}-ort-hinweis`} className="leading-snug text-muted-foreground">Findet weniger: Orte sind dort oft anders geschrieben.</p>}
    </div>
  );

  const ergebnis = gefunden && (person ? ordne(baum, person, gefunden) : { treffer: [], rest: gefunden, abgelehnt: 0 });
  const zeigeRest = !person || alle;
  const lehneAb = (wer: WikiPerson) => person && (() => aendere("WikiTree-Treffer abgelehnt", (stand, u) => passtSo(stand, schluesselFuer(person.id, wer.id), u.zeit)));
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Bei WikiTree suchen</h1>
      <p className="mt-3 text-lg">
        WikiTree ist ein kostenloser Stammbaum, an dem Freiwillige aus aller Welt schreiben. Was dort steht, ist oft
        ungeprüft. Die App zeigt es nur an und übernimmt nichts.
      </p>

      <section aria-labelledby={`${id}-titel`} className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
        <h2 id={`${id}-titel`} className="text-2xl font-semibold">{person ? vollerName(person) : "Wen suchst du?"}</h2>
        {person && (["geburt", "tod"] as const).map((art) => {
          const zeile = lebenszeile(person, art);
          return zeile && <p key={art} className="mt-1">{zeile}</p>;
        })}
        <form onSubmit={(e) => void suche(e)} noValidate className="mt-4 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {feld("vorname", "Vorname")}
            {feld("nachname", "Nachname")}
            {feld("geburt", "Geburtsjahr, ungefähr", true)}
            {feld("tod", "Sterbejahr, ungefähr", true)}
            {feld("ort", "Geburtsort")}
          </div>
          <p className="text-muted-foreground">
            {person ? "Du kannst alles ändern oder leeren." : "Ein Name genügt."} An WikiTree geht nur, was in diesen Feldern steht. Bitte nicht nach Lebenden suchen.
          </p>
          {fehler && <p role="alert" className="font-medium text-destructive">{fehler}</p>}
          <Button type="submit" size="lg" className="justify-self-start" disabled={sucht}>
            <Search aria-hidden="true" />
            {sucht ? "Suche läuft …" : gefunden ? "Noch einmal suchen" : "Jetzt suchen"}
          </Button>
        </form>
      </section>

      {ergebnis && (
        <>
          <p role="status" className="mt-8 text-lg">
            {person
              ? ergebnis.treffer.length === 0 ? "Niemand gefunden, der passen könnte." : ergebnis.treffer.length === 1 ? "1 Person könnte passen." : `${ergebnis.treffer.length} Personen könnten passen.`
              : ergebnis.rest.length === 0 ? "Niemand gefunden. Vielleicht hilft weniger: nur der Nachname oder kein Ort." : `${ergebnis.rest.length} gefunden.`}
            {gefunden.length >= HOECHSTENS && " Es gibt vielleicht noch mehr. Mit genaueren Angaben wird die Liste kürzer."}
            {ergebnis.abgelehnt > 0 && ` ${ergebnis.abgelehnt} hast du schon abgelehnt.`}
          </p>
          {ergebnis.treffer.length > 0 && (
            <ul className="mt-4 grid gap-4">
              {ergebnis.treffer.map((t) => <Trefferkarte key={t.wer.id} person={person} wer={t.wer} bewertung={t} onNein={lehneAb(t.wer)} />)}
            </ul>
          )}
          {person && ergebnis.rest.length > 0 && !alle && (
            <Button variant="outline" className="mt-4 h-auto min-h-11 whitespace-normal" onClick={() => setzeAlle(true)}>
              {ergebnis.rest.length === 1 ? "1 weiteres Ergebnis zeigen, bei dem" : `${ergebnis.rest.length} weitere Ergebnisse zeigen, bei denen`} weniger übereinstimmt
            </Button>
          )}
          {zeigeRest && ergebnis.rest.length > 0 && (
            <>
              {person && <h2 className="mt-8 text-2xl font-semibold">Weitere Ergebnisse</h2>}
              <ul className="mt-4 grid gap-4">
                {ergebnis.rest.map((wer) => <Trefferkarte key={wer.id} person={person} wer={wer} onNein={lehneAb(wer)} />)}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

interface TrefferProps {
  /** Fehlt bei der freien Suche: Dann gibt es nichts zu vergleichen und nichts zu merken. */
  person?: Person;
  wer: WikiPerson;
  bewertung?: Bewertung;
  onNein?: () => void;
}

function Trefferkarte({ person, wer, bewertung, onNein }: TrefferProps) {
  const { aendere } = useStand();
  const [verwandte, setzeVerwandte] = useState<Verwandte>();
  const [laedt, setzeLaedt] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const abbruch = useRef(new AbortController());
  useEffect(() => {
    const steuerung = (abbruch.current = new AbortController());
    return () => steuerung.abort();
  }, []);
  const gemerkt = !!person && hatLink(person, wer);

  const lade = async () => {
    const { signal } = abbruch.current;
    setzeLaedt(true);
    setzeFehler("");
    try {
      const neu = await holeVerwandte(wer.id, signal);
      if (!signal.aborted) setzeVerwandte(neu);
    } catch (e) {
      if (!signal.aborted) setzeFehler(fehlertext(e));
    }
    if (!signal.aborted) setzeLaedt(false);
  };

  return (
    <li className="rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h3 className="text-xl font-semibold">{nameVon(wer)}</h3>
      {wer.spaeter && wer.spaeter !== wer.nachname && <p className="text-muted-foreground">später {wer.spaeter}</p>}
      <Lebensdaten wer={wer} />
      {bewertung && (
        <p className="mt-2">
          Stimmt überein: {[...(bewertung.aehnlich.length ? [] : ["Name"]), ...bewertung.passt].join(", ")}.
          {bewertung.aehnlich.length > 0 && ` Name nur ähnlich: ${bewertung.aehnlich.map(([hier, dort]) => `hier ${hier}, dort ${dort}`).join("; ")}.`}
          {bewertung.abweichend.length > 0 && <strong> Anders: {bewertung.abweichend.join(", ")}.</strong>}
        </p>
      )}
      <Seite wer={wer} />
      <div className="mt-3 flex flex-wrap gap-2">
        {!verwandte && (
          <Button variant="outline" disabled={laedt} onClick={() => void lade()}>
            {laedt ? "Bitte warten …" : "Verwandte zeigen"}
          </Button>
        )}
        {gemerkt && <p className="flex min-h-11 items-center gap-2 px-2"><Check aria-hidden="true" className="size-5" />Link gemerkt</p>}
        {person && !gemerkt && (
          <>
            <Button variant="outline" onClick={() => aendere("Link zu WikiTree gemerkt", (stand, u) => merkeLink(stand, person.id, wer, u))}>
              <Check aria-hidden="true" />
              Passt, Link merken
            </Button>
            <Button variant="outline" onClick={onNein}>
              <X aria-hidden="true" />
              Passt nicht
            </Button>
          </>
        )}
      </div>
      {person && gemerkt && <p className="mt-1 text-muted-foreground">Steht in der vertraulichen Notiz bei {kurzName(person)}.</p>}
      {fehler && <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>}
      {verwandte && <Verwandtenliste person={person} verwandte={verwandte} />}
    </li>
  );
}

const GRUPPEN = [["eltern", "Eltern"], ["geschwister", "Geschwister"], ["partner", "Verheiratet mit"], ["kinder", "Kinder"]] as const;

function Verwandtenliste({ person, verwandte }: { person?: Person; verwandte: Verwandte }) {
  const { baum } = useStand();
  const [neu, setzeNeu] = useState<Verwandtschaft>();
  const fehlen = person ? fehlendeEltern(baum, person) : [];
  if (!GRUPPEN.some(([art]) => verwandte[art].length)) return <p className="mt-4">Bei WikiTree sind keine verstorbenen Verwandten eingetragen.</p>;
  const rolle = (art: keyof Verwandte, w: WikiPerson): Verwandtschaft | undefined => {
    if (!person) return undefined;
    if (art === "eltern") return fehlen.find((f) => f === (w.geschlecht === "w" ? "mutter" : "vater"));
    return art === "partner" ? "partner" : art === "kinder" ? "kind" : undefined;
  };
  return (
    <div className="mt-5 grid gap-5 border-t pt-4">
      {person && <p className="text-muted-foreground">Was du nach dem Prüfen übernehmen willst, trägst du selbst ein.</p>}
      {GRUPPEN.map(([art, titel]) =>
        verwandte[art].length > 0 && (
          <section key={art}>
            <h4 className="font-sans font-semibold text-muted-foreground">{titel}</h4>
            <ul className="mt-1 grid gap-3">
              {verwandte[art].map((w) => {
                const da = person && schonDa(baum, person, art, w);
                const als = rolle(art, w);
                return (
                  <li key={w.id}>
                    <p className="font-semibold">{nameVon(w)}</p>
                    <Lebensdaten wer={w} />
                    {da ? (
                      <p className="flex items-center gap-2 text-muted-foreground"><Check aria-hidden="true" className="size-5" />Steht wohl schon im Stammbaum: {kurzName(da)}</p>
                    ) : (
                      person && <p className="font-medium">Noch nicht im Stammbaum</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                      <Seite wer={w} />
                      {!da && als && (
                        <Button variant="outline" aria-label={`${nameVon(w)} selbst eintragen`} onClick={() => setzeNeu(als)}>
                          <Plus aria-hidden="true" />
                          Selbst eintragen
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ),
      )}
      {neu && person && <PersonHinzufuegen bezug={{ person, art: neu }} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

const nameVon = (w: WikiPerson) => [w.vorname, w.nachname].filter(Boolean).join(" ") || w.seite;

function Lebensdaten({ wer }: { wer: WikiPerson }) {
  return ([["*", wer.geburt, wer.geburtsort], ["†", wer.tod, wer.sterbeort]] as const).map(([zeichen, datum, ort]) => {
    const text = [zeigeWikidatum(datum), ort].filter(Boolean).join(" · ");
    return text && <p key={zeichen} className="wrap-break-word">{zeichen} {text}</p>;
  });
}

function Seite({ wer }: { wer: WikiPerson }) {
  return (
    <a href={adresseVon(wer)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-medium text-primary underline underline-offset-4" aria-label={`${nameVon(wer)} bei WikiTree ansehen, neues Fenster`}>
      <ExternalLink aria-hidden="true" className="size-5" />
      Bei WikiTree ansehen
    </a>
  );
}
