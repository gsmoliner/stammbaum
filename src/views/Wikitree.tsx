import { Check, ExternalLink, Plus, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { NichtGefunden } from "@/components/NichtGefunden";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { holeVerwandte, sucheBeiWikitree, WikitreeFehler, type Grund } from "@/lib/wikitree";
import { kurzName, lebenszeile, lebtVielleicht, vollerName } from "@/model/abfragen";
import { fehlendeEltern, type Verwandtschaft } from "@/model/bearbeiten";
import { passtSo } from "@/model/luecken";
import type { Person } from "@/model/typen";
import { adresseVon, hatLink, merkeLink, ordne, schluesselFuer, schonDa, suchangaben, zeigeWikidatum, type Treffer, type Verwandte, type WikiPerson } from "@/model/wikitree";
import { useStand } from "@/stand/kontext";

const FEHLER: Record<Grund, string> = {
  fehlt: "Die Suche gibt es nur unter alois-ahnenbuch.pages.dev und nur mit Internet.",
  zuoft: "WikiTree nimmt gerade keine weiteren Anfragen an. Bitte versuche es in einer Stunde noch einmal.",
  netz: "WikiTree ist gerade nicht erreichbar. Bitte versuche es später noch einmal.",
};
const fehlertext = (e: unknown) => FEHLER[e instanceof WikitreeFehler ? e.grund : "netz"];

/** Sucht eine verstorbene Person bei WikiTree und stellt Treffer den eigenen Angaben gegenüber. Übernimmt nichts. */
export function Wikitree() {
  const { id = "" } = useParams();
  const { baum } = useStand();
  const person = baum.personen[id];
  if (!person) return <NichtGefunden />;
  if (lebtVielleicht(person)) return <Navigate to={`/person/${id}`} replace />;
  return <Suche key={id} person={person} />;
}

function Suche({ person }: { person: Person }) {
  const { baum, aendere } = useStand();
  const [gefunden, setzeGefunden] = useState<WikiPerson[]>();
  const [sucht, setzeSucht] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const abbruch = useRef(new AbortController());
  useEffect(() => {
    const steuerung = (abbruch.current = new AbortController());
    return () => steuerung.abort();
  }, []);
  const angaben = suchangaben(person);

  const suche = async () => {
    if (!angaben) return;
    const { signal } = abbruch.current;
    setzeSucht(true);
    setzeFehler("");
    try {
      const neu = await sucheBeiWikitree(angaben, signal);
      if (!signal.aborted) setzeGefunden(neu);
    } catch (e) {
      if (!signal.aborted) setzeFehler(fehlertext(e));
    }
    if (!signal.aborted) setzeSucht(false);
  };

  const ergebnis = gefunden && ordne(baum, person, gefunden);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14">
      <h1 className="text-3xl font-semibold sm:text-4xl">Bei WikiTree suchen</h1>
      <p className="mt-3 text-lg">
        WikiTree ist ein kostenloser Stammbaum, an dem Freiwillige aus aller Welt schreiben. Was dort steht, ist oft
        ungeprüft. Die App zeigt es nur an und übernimmt nichts.
      </p>

      <section aria-labelledby="eigene" className="mt-6 rounded-xl border bg-card p-5 shadow-sm">
        <h2 id="eigene" className="text-2xl font-semibold">{vollerName(person)}</h2>
        {(["geburt", "tod"] as const).map((art) => {
          const zeile = lebenszeile(person, art);
          return zeile && <p key={art} className="mt-1">{zeile}</p>;
        })}
        {angaben ? (
          <>
            <p className="mt-4 text-muted-foreground">
              An WikiTree gehen nur: {angaben.vorname} {angaben.nachname},{" "}
              {angaben.geburt ? `geboren um ${angaben.geburt}` : `gestorben um ${angaben.tod}`}.
            </p>
            <Button size="lg" className="mt-3" disabled={sucht} onClick={() => void suche()}>
              <Search aria-hidden="true" />
              {sucht ? "Suche läuft …" : gefunden ? "Noch einmal suchen" : "Jetzt suchen"}
            </Button>
          </>
        ) : (
          <p className="mt-4">
            Für eine Suche braucht es Vorname, Nachname und zumindest ein ungefähres Geburts- oder Sterbejahr.{" "}
            <Link to={`/person/${person.id}/bearbeiten`} className="font-medium text-primary underline underline-offset-4">Angaben ergänzen</Link>
          </p>
        )}
        {fehler && <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>}
      </section>

      {ergebnis && (
        <>
          <p role="status" className="mt-8 text-lg">
            {ergebnis.treffer.length === 0 ? "Niemand gefunden, der passen könnte." : ergebnis.treffer.length === 1 ? "1 Person könnte passen." : `${ergebnis.treffer.length} Personen könnten passen.`}
            {ergebnis.schwach > 0 && ` ${ergebnis.schwach === 1 ? "Eine weitere heißt" : `${ergebnis.schwach} weitere heißen`} ähnlich, sonst stimmt aber zu wenig überein.`}
            {ergebnis.abgelehnt > 0 && ` ${ergebnis.abgelehnt} hast du schon abgelehnt.`}
          </p>
          <ul className="mt-4 grid gap-4">
            {ergebnis.treffer.map((t) => (
              <Trefferkarte
                key={t.wer.id}
                person={person}
                treffer={t}
                onNein={() => aendere("WikiTree-Treffer abgelehnt", (stand, wer) => passtSo(stand, schluesselFuer(person.id, t.wer.id), wer.zeit))}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Trefferkarte({ person, treffer: { wer, passt, abweichend }, onNein }: { person: Person; treffer: Treffer; onNein: () => void }) {
  const { aendere } = useStand();
  const [verwandte, setzeVerwandte] = useState<Verwandte>();
  const [laedt, setzeLaedt] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const abbruch = useRef(new AbortController());
  useEffect(() => {
    const steuerung = (abbruch.current = new AbortController());
    return () => steuerung.abort();
  }, []);
  const gemerkt = hatLink(person, wer);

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
    <li className="rounded-xl border bg-card p-5 shadow-sm">
      <h2 className="text-xl font-semibold">{nameVon(wer)}</h2>
      <Lebensdaten wer={wer} />
      <p className="mt-2">
        Stimmt überein: Name{passt.map((p) => `, ${p}`).join("")}.
        {abweichend.length > 0 && <strong> Anders: {abweichend.join(", ")}.</strong>}
      </p>
      <Seite wer={wer} />
      <div className="mt-3 flex flex-wrap gap-2">
        {!verwandte && (
          <Button variant="outline" disabled={laedt} onClick={() => void lade()}>
            {laedt ? "Bitte warten …" : "Verwandte zeigen"}
          </Button>
        )}
        {gemerkt ? (
          <p className="flex min-h-11 items-center gap-2 px-2"><Check aria-hidden="true" className="size-5" />Link gemerkt</p>
        ) : (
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
      {gemerkt && <p className="mt-1 text-muted-foreground">Steht in der vertraulichen Notiz bei {kurzName(person)}.</p>}
      {fehler && <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>}
      {verwandte && <Verwandtenliste person={person} verwandte={verwandte} />}
    </li>
  );
}

const GRUPPEN = [["eltern", "Eltern"], ["geschwister", "Geschwister"], ["partner", "Verheiratet mit"], ["kinder", "Kinder"]] as const;

function Verwandtenliste({ person, verwandte }: { person: Person; verwandte: Verwandte }) {
  const { baum } = useStand();
  const [neu, setzeNeu] = useState<Verwandtschaft>();
  const fehlen = fehlendeEltern(baum, person);
  if (!GRUPPEN.some(([art]) => verwandte[art].length)) return <p className="mt-4">Bei WikiTree sind keine verstorbenen Verwandten eingetragen.</p>;
  const rolle = (art: keyof Verwandte, w: WikiPerson): Verwandtschaft | undefined => {
    if (art === "eltern") return fehlen.find((f) => f === (w.geschlecht === "w" ? "mutter" : "vater"));
    return art === "partner" ? "partner" : art === "kinder" ? "kind" : undefined;
  };
  return (
    <div className="mt-5 grid gap-5 border-t pt-4">
      <p className="text-muted-foreground">Was du nach dem Prüfen übernehmen willst, trägst du selbst ein.</p>
      {GRUPPEN.map(([art, titel]) =>
        verwandte[art].length > 0 && (
          <section key={art}>
            <h3 className="font-sans font-semibold text-muted-foreground">{titel}</h3>
            <ul className="mt-1 grid gap-3">
              {verwandte[art].map((w) => {
                const da = schonDa(baum, person, art, w);
                const als = rolle(art, w);
                return (
                  <li key={w.id}>
                    <p className="font-semibold">{nameVon(w)}</p>
                    <Lebensdaten wer={w} />
                    {da ? (
                      <p className="flex items-center gap-2 text-muted-foreground"><Check aria-hidden="true" className="size-5" />Steht wohl schon im Stammbaum: {kurzName(da)}</p>
                    ) : (
                      <p className="font-medium">Noch nicht im Stammbaum</p>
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
      {neu && <PersonHinzufuegen bezug={{ person, art: neu }} onZu={() => setzeNeu(undefined)} />}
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
