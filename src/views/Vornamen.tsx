import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { Namenserbe } from "@/components/Namenserbe";
import { Schaubildkopf, Zahlwahl } from "@/components/Schaubildkopf";
import { Input } from "@/components/ui/input";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { berechneFilm } from "@/model/film";
import { alleVornamen, erbfolge, laengsteKette, verschwundene, vornamenVon, type Erbe, type Name } from "@/model/namenserbe";
import type { Person } from "@/model/typen";
import { useBaumsicht } from "@/lib/baumsicht";
import { useGemerkt } from "@/stand/weg";

const REITER = { alle: "Alle Namen", verschwunden: "Verschwunden" } as const;
/** Schmäler lägen die Punkte am Handy übereinander; dort rollt das Bild seitlich. In rem. */
const MINDESTBREITE = 42;
const MINDESTHOEHE = 24;
const HANDYHOEHE = 34;

const HERKUNFT: Record<Erbe["herkunft"], string> = {
  eltern: "wie Vater oder Mutter",
  grosseltern: "wie Oma oder Opa",
  urgrosseltern: "wie Uroma oder Uropa",
  neu: "neu dazugekommen",
  offen: "Eltern nicht bekannt",
};
const OHNE_WEG: Partial<Record<Erbe["herkunft"], string>> = {
  neu: "Von den eingetragenen Eltern, Großeltern und Urgroßeltern heißt niemand so, der Name kam neu dazu.",
  offen: "Die Eltern sind nicht eingetragen, der Name könnte also älter sein.",
};
/** Nach der Länge des Weges. */
const ROLLE: Record<Person["geschlecht"], string[]> = { m: ["Vater", "Opa", "Uropa"], w: ["Mutter", "Oma", "Uroma"], u: ["Elternteil", "Großelternteil", "Urgroßelternteil"] };

/** Wie ein Vorname durch die Generationen weitergegeben wurde. */
export function Vornamen({ person }: { person: Person }) {
  const baum = useBaumsicht();
  const schmal = useSchmal();
  const [vornamen, setzeVornamen] = useGemerkt("vornamen", 1);
  const alle = vornamen > 1;
  const namen = useMemo(() => alleVornamen(baum, alle), [baum, alle]);
  const [gewaehlt, setzeGewaehlt] = useGemerkt("vorname", vornamenVon(person)[0] ?? "");
  const [antippt, setzeAntippt] = useState<string>();
  const name = namen.find((n) => n.name === gewaehlt) ?? namen[0];
  const erben = useMemo(() => (name ? erbfolge(baum, name, alle) : []), [baum, name, alle]);
  const film = useMemo(() => berechneFilm(baum, person.id), [baum, person]);
  const erbe = erben.find((e) => e.person.id === antippt);

  const feld = useRef<HTMLDivElement>(null);
  const [mass, setzeMass] = useState({ breite: 0, hoehe: 0, rem: 18 });
  useEffect(() => {
    const waechter = new ResizeObserver(([e]) => {
      const { width, height } = e!.contentRect;
      setzeMass({ breite: Math.floor(width), hoehe: Math.floor(height), rem: parseFloat(getComputedStyle(document.documentElement).fontSize) });
    });
    waechter.observe(feld.current!);
    return () => waechter.disconnect();
  }, []);

  const zahl = { name: "Vornamen", kurz: "", wahl: [1, 2], wert: vornamen, onWert: setzeVornamen, text: (n: number) => (n > 1 ? "alle" : "erster") };
  return (
    <div className="flex flex-col gap-3 p-3 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:p-5 print:h-auto">
      <Schaubildkopf person={person} art="namen" titel="Namenserbe" zahl={zahl} />
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[17rem_1fr] print:block">
        <Namensliste
          namen={namen}
          gewaehlt={name?.name}
          onWahl={(n) => {
            setzeGewaehlt(n);
            setzeAntippt(undefined);
          }}
        />
        {schmal && <Zahlwahl {...zahl} />}
        <div className="flex min-h-0 min-w-0 flex-col gap-2 lg:overflow-y-auto print:overflow-visible">
          {name && <Kopf name={name} erben={erben} />}
          <div ref={feld} style={{ minHeight: `${schmal ? HANDYHOEHE : MINDESTHOEHE}rem` }} className="druckflaeche print:h-[30rem]! overflow-x-auto overflow-y-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche max-lg:shrink-0 lg:flex-1 lg:shrink-0 print:border-0">
            {mass.breite > 0 && (
              <Namenserbe
                key={`${name?.name} ${alle}`}
                film={film}
                erben={erben}
                breite={Math.max(mass.breite, MINDESTBREITE * mass.rem)}
                hoehe={mass.hoehe}
                rem={mass.rem}
                gewaehlt={antippt}
                onWahl={(p) => setzeAntippt(p.id)}
              />
            )}
          </div>
          <div aria-live="polite" className="min-h-[3.5rem] text-lg leading-snug">{erbe ? <Angetippt erbe={erbe} /> : <Erklaerung erben={erben} />}</div>
        </div>
      </div>
    </div>
  );
}

function Kopf({ name, erben }: { name: Name; erben: Erbe[] }) {
  const zahlen = (Object.keys(HERKUNFT) as Erbe["herkunft"][])
    .map((h) => ({ h, zahl: erben.filter((e) => e.herkunft === h).length }))
    .filter(({ zahl }) => zahl > 0)
    .map(({ h, zahl }) => `${zahl}-mal ${HERKUNFT[h]}`);
  return (
    <div>
      <p className="text-lg leading-snug">
        <strong className="font-serif text-2xl">{name.name}</strong> · {name.traeger.length === 1 ? "1 Person" : `${name.traeger.length} Personen`}
        {name.zuletzt !== undefined && `, zuletzt ${name.zuletzt} geboren`}
        {name.formen.length > 0 && ` · auch ${name.formen.join(", ")}`}
      </p>
      <p className="text-muted-foreground">{zahlen.join(" · ")}</p>
    </div>
  );
}

function Angetippt({ erbe: { person, wege, herkunft } }: { erbe: Erbe }) {
  const ahnen = new Map(wege.map((w) => [w.at(-1)!.id, { ahn: w.at(-1)!, weit: w.length - 2 }]));
  const wie = [...ahnen.values()].map(({ ahn, weit }) => [ROLLE[ahn.geschlecht][weit], kurzName(ahn), lebensjahre(ahn) && `(${lebensjahre(ahn)})`].filter(Boolean).join(" "));
  return (
    <p>
      <Link to={`/person/${person.id}`} className="py-2.5 font-semibold text-primary underline underline-offset-4">{kurzName(person)}</Link>
      {lebensjahre(person) && ` · ${lebensjahre(person)}`} · {OHNE_WEG[herkunft] ?? `Heißt wie ${wie.join(" und ")}.`}
    </p>
  );
}

function Erklaerung({ erben }: { erben: Erbe[] }) {
  const kette = useMemo(() => laengsteKette(erben), [erben]);
  return (
    <p className="text-base text-muted-foreground">
      {kette.length > 2 && `${kette.length} Generationen hintereinander: ${kette.map((p) => lebensjahre(p) || kurzName(p)).join(", dann ")}. `}
      Volle Linie: Name von Vater oder Mutter. Gestrichelt: von Großeltern oder Urgroßeltern. Heller Punkt: neu dazugekommen oder Eltern nicht bekannt. Ein Klick auf einen Punkt nennt die Person.
    </p>
  );
}

interface ListeProps {
  namen: Name[];
  gewaehlt: string | undefined;
  onWahl: (name: string) => void;
}

function Namensliste({ namen, gewaehlt, onWahl }: ListeProps) {
  const [reiter, setzeReiter] = useGemerkt<keyof typeof REITER>("namensreiter", "alle");
  const [suche, setzeSuche] = useState("");
  const wort = suche.trim().toLocaleLowerCase("de");
  const gezeigt = (reiter === "alle" ? namen : verschwundene(namen)).filter((n) => [n.name, ...n.formen].some((f) => f.toLocaleLowerCase("de").startsWith(wort)));
  return (
    <div className="flex min-h-0 flex-col gap-2 print:hidden">
      <div role="group" aria-label="Welche Namen" className="grid grid-cols-2 rounded-lg border border-input bg-card p-0.5">
        {(Object.keys(REITER) as (keyof typeof REITER)[]).map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={r === reiter}
            onClick={() => setzeReiter(r)}
            className="min-h-11 cursor-pointer rounded-md px-1 font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {REITER[r]}
          </button>
        ))}
      </div>
      <Input aria-label="Name suchen" placeholder="Name suchen …" value={suche} onChange={(e) => setzeSuche(e.target.value)} className="bg-card" />
      <ul aria-label="Vornamen" className="min-h-0 overflow-y-auto rounded-xl border bg-card p-1 max-lg:h-56 lg:flex-1">
        {gezeigt.map((n) => (
          <li key={n.name}>
            <button
              type="button"
              aria-pressed={n.name === gewaehlt}
              onClick={() => onWahl(n.name)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              <span aria-hidden="true" className={cn("size-3.5 shrink-0 rounded-full border-2", geschlechtsfarbe(n.geschlecht))} />
              <span className="min-w-0 flex-1 font-medium wrap-anywhere">{n.name}</span>
              {reiter === "verschwunden" && <span className="shrink-0">zuletzt {n.zuletzt}</span>}
              <span className="w-7 shrink-0 text-right tabular-nums">{n.traeger.length}</span>
            </button>
          </li>
        ))}
        {!gezeigt.length && <li className="p-3 text-muted-foreground">{wort ? "Kein solcher Name." : "Noch kein Name ist verschwunden."}</li>}
      </ul>
    </div>
  );
}
