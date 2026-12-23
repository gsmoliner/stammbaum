import { ArrowDown, ArrowLeftRight, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { SuchDialog } from "@/components/PersonenSuche";
import { PersonenAngaben, PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { verwandtschaft, type Schritt, type Verwandtschaft } from "@/model/verwandtschaft";
import { useStand } from "@/stand/kontext";

const ARTIKEL = { m: "der ", w: "die ", u: "" };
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
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-14">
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
      {v?.ueber ? <Ahnenweg {...v.ueber} /> : v && <Kette weg={v.weg} />}
    </section>
  );
}

function satz(a: Person, b: Person, v: Verwandtschaft | undefined): string {
  if (a === b) return "Das ist zweimal dieselbe Person.";
  if (!v) return "Zwischen den beiden ist keine Verbindung eingetragen.";
  if (v.name) return `${kurzName(b)} ist ${ARTIKEL[b.geschlecht]}${gebeugt(v.name)} von ${kurzName(a)}.`;
  return `${kurzName(a)} und ${kurzName(b)} sind nicht blutsverwandt, aber über diesen Weg verbunden.`;
}

// „der früherer Partner“ wäre falsch.
const gebeugt = (name: string) => name.replace(/^früherer /, "frühere ");

/** Oben die gemeinsamen Vorfahren, darunter links und rechts der Weg zu beiden. */
function Ahnenweg({ vorfahren, zuA, zuB }: NonNullable<Verwandtschaft["ueber"]>) {
  return (
    <div className="mt-5 rounded-xl bg-baumflaeche p-3 sm:p-6">
      <h2 className="text-center font-sans font-semibold">{vorfahren.length > 1 ? "Gemeinsame Vorfahren" : "Gemeinsamer Elternteil oder Vorfahr"}</h2>
      <ul className="mx-auto mt-2 max-w-md rounded-xl border-4 border-primary bg-card p-1">
        {vorfahren.map((p) => <li key={p.id}><PersonenZeile person={p} /></li>)}
      </ul>
      <div className="mt-1 grid grid-cols-2 gap-3 sm:gap-8">
        {[zuA, zuB].map((zweig, i) => (
          <ol key={i}>
            {zweig.map((p) => (
              <li key={p.id}>
                <ArrowDown aria-hidden="true" className="mx-auto my-1 text-baumlinie" />
                <div className="rounded-xl border bg-card shadow-sm max-sm:[&_a]:flex-col max-sm:[&_a]:gap-1 max-sm:[&_a]:text-center"><PersonenZeile person={p} /></div>
              </li>
            ))}
          </ol>
        ))}
      </div>
    </div>
  );
}

function Kette({ weg }: { weg: Schritt[] }) {
  return (
    <ol className="mt-5 rounded-xl bg-baumflaeche p-3 sm:p-6">
      {weg.map(({ person, wie }, i) => (
        <li key={person.id} className="mx-auto max-w-md">
          {wie && (
            <p className="flex items-center justify-center gap-2 py-1.5">
              <ArrowDown aria-hidden="true" className="text-baumlinie" />
              {wie} von {kurzName(weg[i - 1]!.person)}
            </p>
          )}
          <div className="rounded-xl border bg-card shadow-sm"><PersonenZeile person={person} /></div>
        </li>
      ))}
    </ol>
  );
}
