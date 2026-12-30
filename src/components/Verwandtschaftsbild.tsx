import { ArrowDown, Heart, UserRound, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { PersonenAngaben, PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { kindwort, mitVorsilbe } from "@/model/elternart";
import type { Elternart, Person } from "@/model/typen";
import { ahnenname, artZwischen, blutsname, fuerBeide, paarname, type Schritt, type Verwandtschaft } from "@/model/verwandtschaft";
import { useStand } from "@/stand/kontext";

const rufname = (p: Person) => p.vorname || kurzName(p);

interface Props {
  a: Person;
  b: Person;
  v: Verwandtschaft;
}

/** Zeichnet, wie zwei Personen verwandt sind. Antippen zeigt, was jemand für beide ist. */
export function Verwandtschaftsbild({ a, b, v }: Props) {
  const { baum } = useStand();
  const [gewaehlt, setzeGewaehlt] = useState<Person>();
  const karte = (person: Person, className?: string) => (
    <button
      type="button"
      aria-pressed={gewaehlt === person}
      onClick={() => setzeGewaehlt(gewaehlt === person ? undefined : person)}
      className={cn(
        "flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-xl border bg-card px-2 py-1.5 text-left shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring",
        (person === a || person === b) && "border-2 border-primary",
        gewaehlt === person && "ring-4 ring-primary/45",
        className,
      )}
    >
      <Bildnis person={person} />
      <PersonenAngaben person={person} />
    </button>
  );
  // Direkt unter der angetippten Generation, damit sie nichts verdeckt.
  const auskunft = (...zeile: (Person | undefined)[]) =>
    gewaehlt && zeile.includes(gewaehlt) && (
      <div className="mx-auto my-2 flex max-w-2xl flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 border-primary bg-card px-4 py-2 shadow-md">
        <p role="status" className="min-w-[min(13rem,100%)] flex-1 font-serif text-lg leading-snug">{fuerBeide(baum, gewaehlt, a, b)}</p>
        <Button asChild variant="outline"><Link to={`/person/${gewaehlt.id}`}><UserRound aria-hidden="true" />Personenseite</Link></Button>
        <Button variant="ghost" size="icon" aria-label="Schließen" onClick={() => setzeGewaehlt(undefined)}><X /></Button>
      </div>
    );
  return (
    <>
      <p className="mt-5 text-muted-foreground">Tippe auf eine Person, dann siehst du, was sie für die beiden ist.</p>
      <div className="mt-2 rounded-xl bg-baumflaeche p-3 sm:p-6">
        {v.ueber ? <Zweige a={a} b={b} ueber={v.ueber} karte={karte} auskunft={auskunft} /> : <Kette weg={v.weg} karte={karte} auskunft={auskunft} />}
      </div>
    </>
  );
}

interface Teile {
  karte: (person: Person, className?: string) => ReactNode;
  /** Erklärung zur gewählten Person, falls sie in dieser Zeile steht. */
  auskunft: (...zeile: (Person | undefined)[]) => ReactNode;
}

/** Oben die gemeinsamen Vorfahren, darunter Generation für Generation beide Wege und dazwischen, was die zwei sind. */
function Zweige({ a, b, ueber, karte, auskunft }: Teile & { a: Person; b: Person; ueber: NonNullable<Verwandtschaft["ueber"]> }) {
  const { vorfahren, zuA, zuB } = ueber;
  const gleich = zuA.length === zuB.length;
  const titel = gleich
    ? `${ahnenname(vorfahren, zuA.length)} von beiden`
    : `${ahnenname(vorfahren, zuA.length)} von ${rufname(a)} und ${ahnenname(vorfahren, zuB.length)} von ${rufname(b)}`;
  const generationen = Array.from({ length: Math.max(zuA.length, zuB.length) }, (_, i) => i);
  return (
    <>
      <h2 className="text-center font-sans leading-snug font-semibold">{titel}</h2>
      <div className="mx-auto mt-2 grid max-w-md gap-1 rounded-xl border-4 border-primary/70 bg-card p-1">
        {vorfahren.map((p) => <div key={p.id}>{karte(p, "border-transparent shadow-none")}</div>)}
      </div>
      {auskunft(...vorfahren)}
      <ol>
        {generationen.map((i) => {
          const [x, y] = [zuA[i], zuB[i]];
          return (
            <li key={i}>
              <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-[1fr_9rem_1fr] sm:gap-x-0">
              {x ? <Pfeil className="col-start-1">{kindwort(x, zuA[i - 1] ?? vorfahren[0]!)}</Pfeil> : null}
              {y ? <Pfeil className="col-start-2 sm:col-start-3">{kindwort(y, zuB[i - 1] ?? vorfahren[0]!)}</Pfeil> : null}
              {x && <div className="col-start-1 row-start-2 *:h-full max-sm:[&_button]:flex-col max-sm:[&_button]:gap-1 max-sm:[&_button]:text-center">{karte(x)}</div>}
              {y && <div className="col-start-2 row-start-2 *:h-full max-sm:[&_button]:flex-col max-sm:[&_button]:gap-1 max-sm:[&_button]:text-center sm:col-start-3">{karte(y)}</div>}
              <Zwischen einseitig={x ? (y ? undefined : "links") : "rechts"}>
                {x && y ? paarname(x, y, i + 1, { halb: ueber.geschwister.halb, art: artZwischen(ueber, i + 1, i + 1) }) : x ? `${neben(i, zuB.length, x, artZwischen(ueber, i + 1))} von ${rufname(b)}` : `${neben(i, zuA.length, y!, artZwischen(ueber, undefined, i + 1))} von ${rufname(a)}`}
              </Zwischen>
              </div>
              {auskunft(x, y)}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Ist der eine Weg kürzer: was die nächste Person im längeren für dessen Ende ist, z. B. „Neffe“. */
const neben = (stelle: number, kurz: number, person: Person, art?: Elternart) => mitVorsilbe(blutsname(kurz, stelle + 1)[person.geschlecht], art);

function Zwischen({ einseitig, children }: { einseitig?: "links" | "rechts"; children: ReactNode }) {
  const strich = (seite: "links" | "rechts") => (
    <span aria-hidden="true" className={cn("h-0.5 min-w-2 flex-1 bg-baumlinie max-sm:hidden", einseitig && einseitig !== seite && "invisible")} />
  );
  return (
    <p className="col-span-2 row-start-3 flex items-center justify-center gap-1 py-1 text-center leading-tight sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:py-0">
      {strich("links")}
      <span className="max-w-full rounded-lg bg-card px-2 py-1 font-semibold wrap-break-word text-primary sm:max-w-32">{children}</span>
      {strich("rechts")}
    </p>
  );
}

function Pfeil({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p className={cn("row-start-1 flex items-center justify-center gap-1.5 py-1.5 leading-tight", className)}>
      <ArrowDown aria-hidden="true" className="size-5 text-baumlinie" />
      {children}
    </p>
  );
}

const PAAR = { verheiratet: "verheiratet mit", getrennt: "früher verheiratet mit" };

function Kette({ weg, karte, auskunft }: Teile & { weg: Schritt[] }) {
  return (
    <ol>
      {weg.map(({ person, wie, paar }, i) => {
        const vorige = weg[i - 1]?.person;
        return (
          <li key={person.id} className="mx-auto max-w-md">
            {vorige && (
              <p className={cn("flex items-center justify-center gap-2 py-1.5 leading-tight", paar && "font-semibold text-primary")}>
                {paar ? <Heart aria-hidden="true" className="size-5" /> : <ArrowDown aria-hidden="true" className="size-5 text-baumlinie" />}
                {paar && paar !== "partner" ? PAAR[paar] : `${wie} von`} {kurzName(vorige)}
              </p>
            )}
            {karte(person)}
            {auskunft(person)}
          </li>
        );
      })}
    </ol>
  );
}

/** Der Weg von einem Vorfahren herunter, Generation für Generation. */
export function Ahnenreihe({ weg }: { weg: Person[] }) {
  return (
    <ol className="mt-4 rounded-xl bg-baumflaeche p-3 sm:p-6">
      {weg.map((p, i) => (
        <li key={p.id} className="mx-auto max-w-md">
          {i > 0 && <Pfeil>{kindwort(p, weg[i - 1]!)}</Pfeil>}
          <div className={cn("rounded-xl border bg-card shadow-sm", (i === 0 || i === weg.length - 1) && "border-2 border-primary")}>
            <PersonenZeile person={p} />
          </div>
        </li>
      ))}
    </ol>
  );
}
