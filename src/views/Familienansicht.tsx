import { ChevronDown, Expand, Network, Plus, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Paarangaben } from "@/components/Angehoerige";
import { Bildnis } from "@/components/Bildnis";
import { PersonenZeile } from "@/components/PersonenZeile";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { cn } from "@/lib/utils";
import {
  alterText,
  elternVon,
  ereignis,
  familienVon,
  geschwisterVon,
  kinderVon,
  kurzName,
  istVerstorben,
  kastenzeile,
  lebenszeile,
  paarart,
  partnerIn,
  vollerName,
  type Paarart,
} from "@/model/abfragen";
import { fehlendeEltern } from "@/model/bearbeiten";
import type { Familie, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

interface Props {
  person: Person;
  /** Wer zuvor in der Mitte stand; wird kurz markiert, damit man sieht, woher man kommt. */
  vorigeId?: string;
}

/** Stammbaum am Handy: Eltern oben, die Person in der Mitte, darunter Partner und Kinder. Antippen rückt in die Mitte. */
export function Familienansicht({ person, vorigeId }: Props) {
  const { baum, gast } = useStand();
  const [neu, setzeNeu] = useState<Bezug>();
  const eltern = elternVon(baum, person);
  const geschwister = geschwisterVon(baum, person);
  const familien = familienVon(baum, person);
  // Die jetzige oder letzte Ehe offen, die anderen zum Aufklappen.
  const offen = familien.findLast((f) => !ereignis(f, "scheidung")) ?? familien.at(-1);
  const weitere = familien.filter((f) => f !== offen);

  const plaetze: ReactNode[] = [
    ...eltern.map((p) => <Elternkarte key={p.id} person={p} markiert={p.id === vorigeId} />),
    ...(gast ? [] : fehlendeEltern(baum, person)).map((art) => (
      <button
        key={art}
        type="button"
        onClick={() => setzeNeu({ person, art })}
        className="flex size-full min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-baumlinie p-2 text-center leading-tight outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Plus aria-hidden="true" className="size-5" />
        {art === "vater" ? "Vater" : "Mutter"} hinzufügen
      </button>
    )),
  ];
  // Die Mutter steht rechts, auch wenn nur sie bekannt ist.
  if (eltern.length === 1 && eltern[0]!.geschlecht === "w") plaetze.reverse();

  return (
    <div className="flex-1 bg-baumflaeche p-3 pb-6 sm:px-[max(0.75rem,calc(50%-18rem))]">
      <h1 className="sr-only">Stammbaum von {kurzName(person)}</h1>
      <div className="animate-in duration-300 fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
        <h2 className="sr-only">Eltern</h2>
        <ul className="grid grid-cols-2 gap-3">{plaetze.map((p, i) => <li key={i}>{p}</li>)}</ul>
        {plaetze.length > 0 && (
          <>
            <div aria-hidden="true" className="mx-[25%] h-3 rounded-b-md border-x-2 border-b-2 border-baumlinie" />
            <Strich />
          </>
        )}

        <section
          aria-label={vollerName(person)}
          className={cn("border-4 border-primary bg-card p-3 shadow-sm", person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-xl")}
        >
          <div className="flex items-center gap-3">
            <Bildnis person={person} groesse="mittel" />
            <div className="min-w-0 flex-1">
              <p className="font-serif text-2xl leading-tight font-semibold wrap-break-word">{vollerName(person)}</p>
              <p className="leading-snug">{lebenszeile(person, "geburt")}</p>
              <p className="leading-snug">{lebenszeile(person, "tod")}</p>
              <p className="leading-snug text-muted-foreground">{alterText(person)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 *:flex-1">
            <Button asChild><Link to={`/person/${person.id}`}><UserRound aria-hidden="true" />Ganze Karte</Link></Button>
            <Button asChild variant="outline" className="border-input bg-card">
              <Link to={`/baum/${person.id}?gross=1`}><Network aria-hidden="true" />Großer Baum</Link>
            </Button>
            <Button asChild variant="outline" className="border-input bg-card">
              <Link to={`/baum/alle?person=${person.id}`}><Expand aria-hidden="true" />Ganzer Stammbaum</Link>
            </Button>
          </div>
        </section>

        {geschwister.length > 0 && (
          <Klappe name="geschwister" titel={geschwister.length === 1 ? "1 Geschwister" : `${geschwister.length} Geschwister`}>
            <Personenliste personen={geschwister.map((g) => g.person)} vorigeId={vorigeId} />
          </Klappe>
        )}
        {offen && (
          <>
            <Strich art={partnerIn(baum, offen, person) && paarart(baum, offen, !!gast)} />
            <Familienblock familie={offen} person={person} vorigeId={vorigeId} onNeu={setzeNeu} />
          </>
        )}
        {!offen && !gast && (
          <>
            <Strich />
            <div className="grid grid-cols-2 gap-3">
              <Ergaenzen art="partner" onKlick={() => setzeNeu({ person, art: "partner" })} />
              <Ergaenzen art="kind" onKlick={() => setzeNeu({ person, art: "kind" })} />
            </div>
          </>
        )}
        {weitere.map((f) => {
          const partner = partnerIn(baum, f, person);
          return (
            <Klappe key={f.id} name={f.id} titel={partner ? `${paarart(baum, f, !!gast) === "partner" ? "Weitere Partnerschaft" : "Weitere Ehe"} mit ${kurzName(partner)}` : "Weitere Kinder"}>
              <Familienblock familie={f} person={person} vorigeId={vorigeId} onNeu={setzeNeu} />
            </Klappe>
          );
        })}
      </div>
      {neu && <PersonHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

/** Doppelt zur Ehefrau oder zum Ehemann, gestrichelt ohne Heirat, wie im großen Baum. */
const Strich = ({ art }: { art?: Paarart }) => (
  <div
    aria-hidden="true"
    className={cn(
      "mx-auto h-4 border-baumlinie",
      art === "ehe" ? "w-2 border-x-2" : art === "partner" || art === "getrennt" ? "w-0 border-l-2 border-dashed" : "w-0 border-l-2",
    )}
  />
);

function Elternkarte({ person, markiert }: { person: Person; markiert: boolean }) {
  return (
    <Link
      to={`/baum/${person.id}`}
      className={cn(
        "flex size-full min-h-32 flex-col items-center gap-1 border-2 p-2 text-center shadow-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        geschlechtsfarbe(person.geschlecht, istVerstorben(person)),
        person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-xl",
        markiert && "animate-woher",
      )}
    >
      <Bildnis person={person} />
      <span className="max-w-full font-serif text-lg leading-tight font-semibold wrap-break-word hyphens-auto">{kurzName(person)}</span>
      <span className="leading-tight">{kastenzeile(person)}</span>
    </Link>
  );
}

/** Leeres Feld wie bei fehlenden Eltern, nur flacher. */
const Ergaenzen = ({ art, onKlick }: { art: "partner" | "kind"; onKlick: () => void }) => (
  <button
    type="button"
    onClick={onKlick}
    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-dashed border-baumlinie px-2 py-1 text-center leading-tight outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring"
  >
    <Plus aria-hidden="true" className="size-5 shrink-0" />
    {art === "kind" ? "Kind" : "Partner/in"} hinzufügen
  </button>
);

interface FamilienblockProps {
  familie: Familie;
  person: Person;
  vorigeId?: string;
  onNeu: (bezug: Bezug) => void;
}

function Familienblock({ familie, person, vorigeId, onNeu }: FamilienblockProps) {
  const { baum, gast } = useStand();
  const partner = partnerIn(baum, familie, person);
  const kinder = kinderVon(baum, familie);
  return (
    <>
      {partner && (
        <div className={cn("rounded-xl border-2 p-1 shadow-sm", geschlechtsfarbe(partner.geschlecht, istVerstorben(partner)), partner.id === vorigeId && "animate-woher")}>
          <PersonenZeile
            person={partner}
            ziel={`/baum/${partner.id}`}
            zusatz={{ m: "Partner", w: "Partnerin", u: "Partner/in" }[partner.geschlecht]}
          />
          <Paarangaben familie={familie} />
        </div>
      )}
      {kinder.length > 0 && (
        <>
          <h2 className="mt-4 mb-1 px-1 font-sans font-semibold">{kinder.length === 1 ? "1 Kind" : `${kinder.length} Kinder`}</h2>
          <Personenliste personen={kinder} vorigeId={vorigeId} />
        </>
      )}
      {!gast && (
        <div className={cn("mt-3 grid gap-3", !partner && "grid-cols-2")}>
          {!partner && <Ergaenzen art="partner" onKlick={() => onNeu({ person, art: "partner" })} />}
          <Ergaenzen art="kind" onKlick={() => onNeu({ person, art: "kind", familieId: familie.id })} />
        </div>
      )}
    </>
  );
}

function Personenliste({ personen, vorigeId }: { personen: Person[]; vorigeId?: string }) {
  return (
    <ul className="ml-3 grid gap-2 border-l-2 border-baumlinie pl-3">
      {personen.map((p) => (
        <li key={p.id} className={cn("rounded-xl border bg-card shadow-sm", p.id === vorigeId && "animate-woher")}>
          <PersonenZeile person={p} ziel={`/baum/${p.id}`} />
        </li>
      ))}
    </ul>
  );
}

function Klappe({ name, titel, children }: { name: string; titel: string; children: ReactNode }) {
  const [offen, setzeOffen] = useGemerkt(`klappe ${name}`, false);
  return (
    <div className="mt-3">
      <Button
        variant="outline"
        aria-expanded={offen}
        className="h-auto min-h-11 w-full justify-between border-input bg-card py-2 text-left whitespace-normal"
        onClick={() => setzeOffen(!offen)}
      >
        {titel}
        <ChevronDown aria-hidden="true" className={cn("transition-transform", offen && "rotate-180")} />
      </Button>
      {offen && <div className="mt-2">{children}</div>}
    </div>
  );
}
