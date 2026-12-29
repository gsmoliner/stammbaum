import { ArrowLeftRight, CircleHelp, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { SuchDialog } from "@/components/PersonenSuche";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Verwandtschaftsbild } from "@/components/Verwandtschaftsbild";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { begriff, erklaerung, mitArtikel, verwandtschaft, type Verwandtschaft } from "@/model/verwandtschaft";
import { useStand } from "@/stand/kontext";

const NIEMAND = "-";

/** Zwei Personen wählen und sehen, wie sie verwandt sind. Beide stehen in der Adresse, damit „Zurück“ stimmt. */
export function Verwandt() {
  const { a = NIEMAND, b = NIEMAND } = useParams();
  const { baum } = useStand();
  const navigiere = useNavigate();
  const [wahl, setzeWahl] = useState<"a" | "b">();
  const personA = baum.personen[a];
  const personB = baum.personen[b];
  const gehe = (x: string, y: string) => void navigiere(`/verwandt/${x}/${y}`, { replace: true });

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Wie sind wir verwandt?</h1>
      <p className="mt-2 text-lg">Wähle zwei Personen aus.</p>
      <div className="mt-6 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <Feld name="Erste Person" person={personA} onKlick={() => setzeWahl("a")} />
        <Button variant="outline" size="icon" aria-label="Personen tauschen" className="justify-self-center rounded-full border-input bg-card max-sm:rotate-90" onClick={() => gehe(b, a)}>
          <ArrowLeftRight />
        </Button>
        <Feld name="Zweite Person" person={personB} onKlick={() => setzeWahl("b")} />
      </div>
      {personA && personB && <Ergebnis a={personA} b={personB} />}
      <SuchDialog
        titel={wahl === "b" ? "Zweite Person" : "Erste Person"}
        hinweis="Vorname, Nachname, Rufname oder Geburtsname."
        offen={!!wahl}
        ohne={[a, b]}
        stammpersonZuerst={wahl === "a"}
        onOffen={(offen) => !offen && setzeWahl(undefined)}
        onWahl={(p) => (wahl === "b" ? gehe(a, p.id) : gehe(p.id, b))}
      />
    </div>
  );
}

function Feld({ name, person, onKlick }: { name: string; person?: Person; onKlick: () => void }) {
  return (
    <button
      type="button"
      onClick={onKlick}
      className="flex min-h-20 w-full cursor-pointer items-center gap-3 rounded-xl border border-input bg-card p-3 text-left shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <span className="sr-only">{name}: </span>
      {person ? (
        <>
          <Bildnis person={person} />
          <PersonenAngaben person={person} />
        </>
      ) : (
        <>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-input"><UserRound aria-hidden="true" /></span>
          Person wählen
        </>
      )}
    </button>
  );
}

function Ergebnis({ a, b }: { a: Person; b: Person }) {
  const { baum } = useStand();
  const v = useMemo(() => (a === b ? undefined : verwandtschaft(baum, a, b)), [baum, a, b]);
  return (
    <section aria-label="Ergebnis" className="mt-8">
      <p role="status" className="font-serif text-2xl leading-snug font-semibold">{satz(a, b, v)}</p>
      {v && (
        <>
          {erklaerung(v) && <p className="mt-2 text-lg">{erklaerung(v)}</p>}
          <Begriff text={begriff(v, a, b)} name={v.name} />
          {v.weitere?.map(({ vorfahren, name }) => (
            <p key={vorfahren[0]!.id} className="mt-2 text-muted-foreground">
              Außerdem auf einem zweiten Weg verwandt, über {vorfahren.map(kurzName).join(" und ")}: {name}.
            </p>
          ))}
          <Verwandtschaftsbild key={`${a.id} ${b.id}`} a={a} b={b} v={v} />
        </>
      )}
    </section>
  );
}

/** Bezeichnungen wie „Onkel 2. Grades“ versteht nicht jeder gleich. */
function Begriff({ name, text }: { name?: string; text?: string }) {
  if (!text) return null;
  return (
    <details className="mt-1">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-md text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
        <CircleHelp aria-hidden="true" className="size-5" />
        Was heißt das?
      </summary>
      <p className="mt-1 max-w-prose rounded-lg bg-muted px-4 py-3 text-lg"><strong className="font-semibold">{name}:</strong> {text}</p>
    </details>
  );
}

function satz(a: Person, b: Person, v: Verwandtschaft | undefined): string {
  if (a === b) return "Das ist zweimal dieselbe Person.";
  if (!v) return "Zwischen den beiden ist keine Verbindung eingetragen.";
  if (v.name) return `${kurzName(b)} ist ${mitArtikel(v.name, b.geschlecht)} von ${kurzName(a)}.`;
  return `${kurzName(a)} und ${kurzName(b)} sind nicht blutsverwandt, aber über diesen Weg verbunden.`;
}
