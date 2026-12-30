import { Check, MapPin, Search, SpellCheck } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { Nadelkarte, type Punkt } from "@/components/Nadelkarte";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { gegend, sucheOrte, type Fund } from "@/lib/ortssuche";
import { kurzName } from "@/model/abfragen";
import {
  aehnlicheOrte,
  angabenVon,
  berichtige,
  heisst,
  kartenorte,
  korrigiereSchreibweise,
  ortsschluessel,
  setzeOrte,
  suchtext,
  uebersprungen,
  verortet,
  wer,
  type Kartenort,
} from "@/model/orte";
import type { Ort } from "@/model/typen";
import { useStand } from "@/stand/kontext";
import { useWeg } from "@/stand/weg";
import { useVerlassensfrage } from "@/lib/verlassen-frage";

/** Einem Ort seinen Platz geben: suchen, wie ein bekannter Ort oder mit der Nadel. */
export function OrtZuordnen() {
  const { schluessel = "" } = useParams();
  const { baum } = useStand();
  const orte = useMemo(() => kartenorte(baum), [baum]);
  // Nach dem Ausbessern gilt der neue Name sofort; ein Seitenwechsel käme erst nach den geänderten Daten an.
  const [umbenannt, setzeUmbenannt] = useState<{ von: string; nach: string }>();
  const jetzt = umbenannt?.von === schluessel ? umbenannt.nach : schluessel;
  const ort = orte.find((o) => heisst(o, jetzt));
  if (!ort) return <Navigate to="/orte" replace />;
  return <Zuordnen key={jetzt} ort={ort} onUmbenannt={(nach) => setzeUmbenannt({ von: schluessel, nach })} bekannte={orte.filter((o): o is Kartenort & { ort: Ort & Punkt } => verortet(o) && o !== ort)} />;
}

interface Props {
  ort: Kartenort;
  bekannte: (Kartenort & { ort: Ort & Punkt })[];
  onUmbenannt: (schluessel: string) => void;
}

function Zuordnen({ ort, bekannte, onUmbenannt }: Props) {
  const { aendere } = useStand();
  const feld = useId();
  const navigiere = useNavigate();
  const weg = useWeg();
  const [text, setzeText] = useState(ort.name);
  const [punkt, setzePunkt] = useState<Punkt | undefined>(verortet(ort) ? ort.ort : undefined);
  const [geaendert, setzeGeaendert] = useState(false);
  const [funde, setzeFunde] = useState<Fund[]>();
  const [sucht, setzeSucht] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const [schreibweise, setzeSchreibweise] = useState(false);
  const abbruch = useRef<AbortController>(undefined);
  useEffect(() => () => abbruch.current?.abort(), []);

  const mitte = useMemo(() => gegend(bekannte.map((o) => ({ ...o.ort, anzeige: "" }))), [bekannte]);
  const aehnliche = aehnlicheOrte(bekannte, text);
  const waehle = (neu: Punkt) => {
    setzePunkt(neu);
    setzeGeaendert(true);
  };
  const zurueck = () => void (weg.stelle > 0 ? navigiere(-1) : navigiere("/orte", { replace: true }));
  const trageEin = (meldung: string, lage?: Punkt) => {
    const neue = Object.fromEntries(
      ort.schreibweisen.map((s): [string, Ort] => [s.schluessel, { name: s.name, ...(lage && { lat: lage.lat, lon: lage.lon }), quelle: "hand" }]),
    );
    aendere(meldung, (stand, { zeit }) => setzeOrte(stand, neue, zeit));
  };
  const { frage, erlaube } = useVerlassensfrage(geaendert, "Du hast die Nadel gesetzt, aber noch nicht gespeichert.", {
    wort: "Speichern",
    tu: () => {
      trageEin(`${ort.name} zugeordnet`, punkt);
      return true;
    },
  });
  const merke = (meldung: string, lage?: Punkt) => {
    trageEin(meldung, lage);
    erlaube();
    zurueck();
  };

  const suche = async (e: FormEvent) => {
    e.preventDefault();
    const gesucht = suchtext(text);
    if (!gesucht) return;
    abbruch.current?.abort();
    const steuerung = (abbruch.current = new AbortController());
    setzeSucht(true);
    setzeFehler("");
    try {
      setzeFunde(await sucheOrte(gesucht, mitte, steuerung.signal));
    } catch {
      if (!steuerung.signal.aborted) setzeFehler("Die Ortssuche ist gerade nicht erreichbar. Du kannst die Nadel auch selbst setzen.");
    }
    if (abbruch.current === steuerung) setzeSucht(false);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold wrap-break-word sm:text-4xl">Wo liegt „{ort.name}“?</h1>
      <p className="mt-2 leading-snug text-muted-foreground">Kommt vor bei {wer(ort)}.</p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section aria-label="Suchen" className="grid gap-4 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <form onSubmit={(e) => void suche(e)} className="grid gap-2">
            <Label htmlFor={feld} className="text-base font-semibold">Nach welchem Ort soll gesucht werden?</Label>
            <div className="flex flex-wrap gap-2">
              <Input id={feld} value={text} onChange={(e) => setzeText(e.target.value)} className="min-w-[min(12rem,100%)] flex-1" />
              <Button type="submit" disabled={sucht || !suchtext(text)}><Search aria-hidden="true" />{sucht ? "Sucht …" : "Suchen"}</Button>
            </div>
            <p className="leading-snug text-muted-foreground">Oft hilft der heutige Name oder die Gemeinde. Gesucht wird bei OpenStreetMap, übertragen wird nur dieser Text.</p>
          </form>
          {fehler && <p role="alert" className="font-medium text-destructive">{fehler}</p>}
          {funde && (
            <Auswahl
              titel="Gefunden"
              leer="Nichts gefunden. Versuche es mit einem anderen Namen oder setze die Nadel selbst."
              eintraege={funde.map((f) => ({ name: f.anzeige, lage: f }))}
              punkt={punkt}
              onWahl={waehle}
            />
          )}
          {aehnliche.length > 0 && (
            <Auswahl
              titel="Derselbe Ort wie einer auf deiner Karte?"
              eintraege={aehnliche.map((o) => ({ name: o.schreibweisen.map((s) => s.name).join(" · "), lage: (o as (typeof bekannte)[number]).ort }))}
              punkt={punkt}
              onWahl={waehle}
            />
          )}
        </section>
        <section aria-label="Lage" className="grid gap-3">
          <p>{punkt ? "Passt die Stelle nicht genau, ziehe die Nadel oder tippe auf die Karte." : "Oder tippe auf die Karte, wo der Ort liegt."}</p>
          <Nadelkarte punkt={punkt} gegend={mitte} onPunkt={waehle} />
          <Button size="lg" disabled={!punkt || !geaendert} onClick={() => merke(`${ort.name} zugeordnet`, punkt)}>
            <MapPin aria-hidden="true" />Hier liegt der Ort
          </Button>
        </section>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" className="border-input bg-card" onClick={() => setzeSchreibweise(true)}>
          <SpellCheck aria-hidden="true" />Schreibweise überall korrigieren
        </Button>
        {!uebersprungen(ort) && (
          <Button variant="outline" className="border-input bg-card" onClick={() => merke(`${ort.name} übersprungen`)}>Das ist kein Ort</Button>
        )}
      </div>
      {ort.schreibweisen.length > 1 && (
        <section className="mt-6 max-w-2xl rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Namen für diese Stelle</h2>
          <ul className="mt-2 divide-y">
            {ort.schreibweisen.map((s) => (
              <li key={s.schluessel} className="flex flex-wrap items-center gap-x-4 py-1">
                <span className="min-w-0 flex-1 wrap-break-word">{s.name}</span>
                <Button
                  variant="outline"
                  aria-label={`${s.name} liegt woanders`}
                  onClick={() => {
                    aendere(`${s.name} getrennt`, (stand, { zeit }) => setzeOrte(stand, { [s.schluessel]: undefined }, zeit));
                    void navigiere(`/orte/${encodeURIComponent(s.schluessel)}`, { replace: true });
                  }}
                >
                  Liegt woanders
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {frage}
      {schreibweise && <Schreibweise ort={ort} onUmbenannt={onUmbenannt} onZu={() => setzeSchreibweise(false)} />}
    </div>
  );
}

interface AuswahlProps {
  titel: string;
  leer?: string;
  eintraege: { name: string; lage: Punkt }[];
  punkt?: Punkt;
  onWahl: (lage: Punkt) => void;
}

function Auswahl({ titel, leer, eintraege, punkt, onWahl }: AuswahlProps) {
  return (
    <div role="group" aria-label={titel}>
      <h2 className="text-xl font-semibold">{titel}</h2>
      {!eintraege.length && <p role="status" className="mt-1">{leer}</p>}
      <ul className="mt-1 divide-y">
        {eintraege.map(({ name, lage }, i) => {
          const an = punkt?.lat === lage.lat && punkt.lon === lage.lon;
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={an}
                onClick={() => onWahl(lage)}
                className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:font-semibold"
              >
                {an ? <Check aria-hidden="true" className="shrink-0 text-primary" /> : <MapPin aria-hidden="true" className="shrink-0 text-primary" />}
                <span className="min-w-0 wrap-break-word">{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Bessert den Namen bei allen aus und zeigt vorher, wen es betrifft. */
function Schreibweise({ ort, onUmbenannt, onZu }: { ort: Kartenort; onUmbenannt: (schluessel: string) => void; onZu: () => void }) {
  const { baum, aendere } = useStand();
  const feld = useId();
  const [welche, setzeWelche] = useState(ort.schreibweisen[0]!);
  const [neu, setzeNeu] = useState(welche.name);
  const sauber = suchtext(neu);
  const angaben = angabenVon(baum, welche.schluessel);
  const anders = !!sauber && sauber !== welche.name;
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    if (!anders) return;
    aendere(`${welche.name} heißt jetzt ${sauber}`, (stand, urheber) => korrigiereSchreibweise(stand, welche.schluessel, sauber, urheber));
    onZu();
    onUmbenannt(ortsschluessel(sauber));
  };
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Schreibweise überall korrigieren</DialogTitle>
        <DialogDescription>
          Nur für echte Schreibfehler. Einen alten Ortsnamen lässt du besser stehen und ordnest ihn auf der Karte zu.
        </DialogDescription>
        <form onSubmit={speichere} className="grid gap-4">
          {ort.schreibweisen.length > 1 && (
            <fieldset>
              <legend className="font-semibold">Welcher Name ist falsch geschrieben?</legend>
              {ort.schreibweisen.map((s) => (
                <label key={s.schluessel} className="flex min-h-12 cursor-pointer items-center gap-3">
                  <input
                    type="radio"
                    name={feld}
                    checked={s.schluessel === welche.schluessel}
                    onChange={() => {
                      setzeWelche(s);
                      setzeNeu(s.name);
                    }}
                    className="size-6 accent-primary"
                  />
                  {s.name}
                </label>
              ))}
            </fieldset>
          )}
          <div className="grid gap-2">
            <Label htmlFor={feld} className="text-base">Richtig heißt es</Label>
            <Input id={feld} value={neu} onChange={(e) => setzeNeu(e.target.value)} />
          </div>
          <ul className="divide-y rounded-xl border bg-card px-3" aria-label="Betroffene Angaben">
            {angaben.map(({ angabe, personen }) => (
              <li key={angabe} className="py-2 leading-snug">
                <p className="font-semibold wrap-break-word">{angabe}{anders && ` → ${berichtige(angabe, sauber)}`}</p>
                <p className="text-muted-foreground">{personen.map(kurzName).join(", ")}</p>
              </li>
            ))}
          </ul>
          <FensterKnoepfe wort="Speichern" gesperrt={!anders} onAbbrechen={onZu} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
