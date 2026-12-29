import { Handshake } from "lucide-react";
import { useMemo } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ereignis, kurzName, lebensjahre } from "@/model/abfragen";
import { zeigeJahr } from "@/model/datum";
import { ersterMitJahren, GEMEINSAME_JAHRE, ketten, kettenziele, type Glied } from "@/model/kette";
import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { erklaerung, mitArtikel, verwandtschaft } from "@/model/verwandtschaft";
import { lebenslaeufe } from "@/model/zeitregler";
import { useStand } from "@/stand/kontext";

/** Über wie viele Menschen, die einander gekannt haben könnten, reicht die Familie zurück? Beide Enden stehen in der Adresse. */
export function Kette() {
  const { id, ziel } = useParams();
  const { baum } = useStand();
  const navigiere = useNavigate();
  const laeufe = useMemo(() => lebenslaeufe(baum), [baum]);
  const gewaehlt = id ? baum.personen[id] : undefined;
  const start = useMemo(() => {
    const stamm = baum.personen[startpersonId(baum) ?? ""];
    return gewaehlt ?? (stamm && (ersterMitJahren(baum, laeufe, stamm) ?? stamm));
  }, [baum, laeufe, gewaehlt]);
  const alle = useMemo(() => (start ? ketten(baum, laeufe, start) : new Map<string, Glied[]>()), [baum, laeufe, start]);
  const ziele = useMemo(() => kettenziele(alle), [alle]);
  if (!start) return <Navigate to="/" replace />;

  const zielperson = ziel ? baum.personen[ziel] : undefined;
  const glieder = zielperson ? alle.get(zielperson.id) : ziele[0]?.glieder;
  const gehe = (p: Person, bis?: Person) => void navigiere(`/kette/${p.id}${bis ? `/${bis.id}` : ""}`, { replace: true });

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Händedruck-Kette</h1>
      <p className="mt-2 text-lg">Über wie viele Menschen reicht die Familie von {kurzName(start)} aus in die Vergangenheit?</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Personenwahl ohne={[start.id]} onWahl={(p) => gehe(p)} />
        <Personenwahl text="Bis zu einer bestimmten Person" ohne={[start.id]} onWahl={(p) => gehe(start, p)} />
      </div>
      {ziele.length > 1 && (
        <div role="group" aria-label="Wie weit zurück" className="mt-3 flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2">
          {ziele.map(({ jahrhundert, glieder: g }) => {
            const ende = g.at(-1)!.person;
            const aktiv = jahrhundert ? zielperson === ende && ende !== ziele[0]!.glieder.at(-1)!.person : glieder?.at(-1)!.person === ende;
            return (
              <Button key={jahrhundert ?? 0} variant={aktiv ? "default" : "outline"} aria-pressed={aktiv} className={cn("h-auto min-h-11 px-3 whitespace-normal", aktiv ? "border border-primary" : "border-input bg-card")} onClick={() => gehe(start, jahrhundert ? ende : undefined)}>
                {jahrhundert ? `${jahrhundert}. Jahrhundert` : "So weit wie möglich"}
              </Button>
            );
          })}
        </div>
      )}
      <section aria-label="Ergebnis" className="mt-8">
        {glieder && glieder.length > 1 ? <Ergebnis key={`${start.id} ${glieder.at(-1)!.person.id}`} glieder={glieder} /> : <Leer start={start} ziel={zielperson} erreichbar={ziele.length > 0} />}
      </section>
    </div>
  );
}

const geboren = (p: Person) => {
  const datum = ereignis(p, "geburt")?.datum;
  return datum ? ` (*\u00a0${zeigeJahr(datum)})` : "";
};

function Ergebnis({ glieder }: { glieder: Glied[] }) {
  const { baum } = useStand();
  const anzahl = glieder.length - 1;
  const [erster, letzter] = [glieder[0]!, glieder.at(-1)!];
  const von = Math.min(...glieder.map((g) => g.von));
  const spanne = Math.max(...glieder.map((g) => g.bis)) - von || 1;
  const stelle = (j: number) => ((j - von) / spanne) * 100;
  return (
    <>
      <p role="status" className="font-serif text-2xl leading-snug font-semibold">
        <span className="mr-3 align-[-0.12em] text-6xl text-primary">{anzahl}</span>
        {anzahl === 1 ? "Händedruck" : "Händedrücke"} von {kurzName(erster.person)}{geboren(erster.person)} bis {kurzName(letzter.person)}{geboren(letzter.person)}
      </p>
      <p className="mt-3 max-w-prose">
        Wer hier nebeneinander steht, könnte sich gekannt haben: nahe verwandt und mindestens {GEMEINSAME_JAHRE} Jahre gleichzeitig am
        Leben. Ob es wirklich so war, weiß der Stammbaum nicht.
      </p>
      <ol className="mt-6">
        {glieder.map((g, i) => {
          const vorher = glieder[i - 1];
          const danach = glieder[i + 1]?.gemeinsam;
          const v = vorher && verwandtschaft(baum, vorher.person, g.person);
          const name = v?.name;
          return (
            <li
              key={g.person.id}
              className="animate-in duration-500 fill-mode-backwards fade-in-0 slide-in-from-top-3 motion-reduce:animate-none"
              // Glied um Glied, aber auch eine lange Kette steht nach zwei Sekunden.
              style={{ animationDelay: `${(i * Math.min(300, 2000 / glieder.length)).toFixed()}ms` }}
            >
              {vorher && g.gemeinsam && (
                <div className="my-1 ml-3 flex items-center gap-3 border-l-3 border-dotted border-primary py-2 pl-4">
                  <Handshake aria-hidden="true" className="size-6 shrink-0 text-primary" />
                  <p className="leading-snug">
                    {name ? `${mitArtikel(name, g.person.geschlecht).replace(/^./, (z) => z.toUpperCase())} von ${vorher.person.vorname || kurzName(vorher.person)}` : (v && erklaerung(v)) ?? "Nahe verwandt über eine Ehe"}
                    <span className="block text-muted-foreground">{g.gemeinsam[1] - g.gemeinsam[0]} gemeinsame Jahre, {g.gemeinsam[0]} bis {g.gemeinsam[1]}</span>
                  </p>
                </div>
              )}
              <div className="rounded-xl border bg-card p-3 shadow-sm">
                <Link to={`/person/${g.person.id}`} className="flex min-h-11 items-center gap-3 rounded-md outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring">
                  <Bildnis person={g.person} />
                  <span className="min-w-0">
                    <span className="block font-serif text-lg leading-snug font-semibold wrap-break-word">{kurzName(g.person)}</span>
                    <span className="block leading-snug text-muted-foreground">{lebensjahre(g.person)}</span>
                  </span>
                </Link>
                {/* Das Leben auf der gemeinsamen Zeitachse; kräftig, was mit den Nachbarn in der Kette gemeinsam ist. */}
                <div aria-hidden="true" className="relative mt-3 h-3 rounded-full bg-muted">
                  <Balken von={stelle(g.von)} bis={stelle(g.bis)} className="bg-primary/35" />
                  {[g.gemeinsam, danach].map((s, n) => s && <Balken key={n} von={stelle(s[0])} bis={stelle(s[1])} className="bg-primary" />)}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <p aria-hidden="true" className="mt-2 flex justify-between px-3 text-muted-foreground"><span>{von}</span><span>{von + spanne}</span></p>
    </>
  );
}

function Balken({ von, bis, className }: { von: number; bis: number; className: string }) {
  return <span className={`absolute inset-y-0 min-w-1.5 rounded-full ${className}`} style={{ left: `${von}%`, width: `${bis - von}%` }} />;
}

function Leer({ start, ziel, erreichbar }: { start: Person; ziel?: Person; erreichbar: boolean }) {
  return (
    <p role="status" className="max-w-prose text-lg">
      {ziel === start ? "Das ist zweimal dieselbe Person."
        : ziel && erreichbar ? `Von ${kurzName(start)} zu ${kurzName(ziel)} lässt sich keine Kette bilden. Oft fehlt dazwischen nur ein Geburts- oder Sterbejahr.`
        : `Bei ${kurzName(start)} beginnt keine Kette. Es braucht Verwandte, bei denen Geburts- und Sterbejahr eingetragen sind. Wähle oben eine andere Person.`}
    </p>
  );
}
