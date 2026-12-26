import { useMemo, type ReactNode } from "react";
import { Link } from "react-router";
import { Kasten } from "@/components/Kasten";
import { PersonenZeile } from "@/components/PersonenZeile";
import { kurzName, paarname } from "@/model/abfragen";
import { ohneVerborgene } from "@/model/verborgen";
import { aeltesteLebende, alterJeJahrhundert, groessteGeschwisterscharen, haeufigsteVornamen, laengsteLeben, type Alt, type Namenszahl } from "@/model/zahlen";
import { useStand } from "@/stand/kontext";

/** Was sich über die ganze Familie zählen lässt. Abschnitte, für die Angaben fehlen, entfallen. */
export function Zahlen() {
  const { baum: ganzer } = useStand();
  // Wird gern auf Feiern gezeigt, daher wie beim Familienbuch.
  const baum = useMemo(() => ohneVerborgene(ganzer), [ganzer]);
  const { lebende, verstorbene, frauen, maenner, jahrhunderte, scharen } = useMemo(() => ({
    lebende: aeltesteLebende(baum),
    verstorbene: laengsteLeben(baum),
    frauen: haeufigsteVornamen(baum, "w"),
    maenner: haeufigsteVornamen(baum, "m"),
    jahrhunderte: alterJeJahrhundert(baum),
    scharen: groessteGeschwisterscharen(baum),
  }), [baum]);
  const [personen, familien] = [Object.keys(baum.personen).length, Object.keys(baum.familien).length];
  const meiste = Math.max(...[...frauen, ...maenner].map((n) => n.anzahl));
  const leer = ![lebende, verstorbene, frauen, maenner, jahrhunderte, scharen].some((l) => l.length);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-10 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Familie in Zahlen</h1>
      <p className="mt-2 text-lg">{personen === 1 ? "1 Person" : `${personen} Personen`} · {familien === 1 ? "1 Familie" : `${familien} Familien`}</p>
      {leer && <p className="mt-6 text-lg">Dafür sind noch zu wenige Angaben eingetragen.</p>}
      <div className="grid items-start gap-x-6 lg:grid-cols-2">
        <div>
          {lebende.length > 0 && (
            <Kasten titel="Älteste Lebende">
              <Rangliste liste={lebende} text={(a) => `${jahre(a)} alt`} />
              <Hinweis>Wessen Todestag nicht eingetragen ist, zählt hier als lebend.</Hinweis>
            </Kasten>
          )}
          {verstorbene.length > 0 && (
            <Kasten titel="Die längsten Leben">
              <Rangliste liste={verstorbene} text={(a) => `wurde ${jahre(a)} alt`} />
            </Kasten>
          )}
          {jahrhunderte.length > 0 && (
            <Kasten titel="Wie alt man wurde">
              <p className="mb-3">Durchschnittliches Alter beim Tod</p>
              <ul className="grid gap-4">
                {jahrhunderte.map(({ jahrhundert, schnitt, anzahl }) => (
                  <li key={jahrhundert}>
                    <p className="flex flex-wrap justify-between gap-x-4">
                      <span className="font-semibold">{jahrhundert}. Jahrhundert</span>
                      <span>{schnitt} Jahre <span className="text-muted-foreground">· {anzahl} Personen</span></span>
                    </p>
                    {/* Hundert Jahre sind die ganze Breite. */}
                    <Balken anteil={schnitt / 100} />
                  </li>
                ))}
              </ul>
              <Hinweis>Gezählt wird, wer in diesem Jahrhundert starb und dessen Alter bekannt ist. Früh verstorbene Kinder senken den Schnitt; oft sind sie gar nicht eingetragen.</Hinweis>
            </Kasten>
          )}
        </div>
        <div>
          {frauen.length + maenner.length > 0 && (
            <Kasten titel="Häufigste Vornamen">
              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                <Namensliste titel="Frauen" namen={frauen} meiste={meiste} />
                <Namensliste titel="Männer" namen={maenner} meiste={meiste} />
              </div>
              <Hinweis>Bei mehreren Vornamen zählt der erste.</Hinweis>
            </Kasten>
          )}
          {scharen.length > 0 && (
            <Kasten titel="Größte Geschwisterschar">
              <ol className="grid gap-4">
                {scharen.map(({ familie, kinder }) => (
                  <li key={familie.id} className="flex gap-4">
                    <span className="w-12 shrink-0 text-center font-serif text-4xl leading-none font-semibold text-primary">{kinder.length}</span>
                    <div className="min-w-0">
                      <h3 className="font-serif text-lg leading-snug font-semibold">
                        <span className="sr-only">Geschwister, </span>{paarname(baum, familie.id) ? `Kinder von ${paarname(baum, familie.id)}` : "Eltern nicht bekannt"}
                      </h3>
                      <ul className="-mx-2 flex flex-wrap">
                        {kinder.map((k) => (
                          <li key={k.id}>
                            <Link to={`/person/${k.id}`} className="flex min-h-11 items-center rounded-md px-2 underline underline-offset-4 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring">{k.vorname || kurzName(k)}</Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ol>
            </Kasten>
          )}
        </div>
      </div>
    </div>
  );
}

const jahre = ({ jahre: j, ungefaehr }: Alt) => `${ungefaehr ? "etwa " : ""}${j === 1 ? "1 Jahr" : `${j} Jahre`}`;

function Rangliste({ liste, text }: { liste: Alt[]; text: (a: Alt) => string }) {
  return <ol className="-mx-2">{liste.map((a) => <li key={a.person.id}><PersonenZeile person={a.person} zusatz={text(a)} /></li>)}</ol>;
}

function Namensliste({ titel, namen, meiste }: { titel: string; namen: Namenszahl[]; meiste: number }) {
  if (!namen.length) return null;
  return (
    <section>
      <h3 className="mb-2 font-sans font-semibold text-muted-foreground">{titel}</h3>
      <ul className="grid gap-2.5">
        {namen.map(({ name, anzahl }) => (
          <li key={name}>
            <p className="flex justify-between gap-3"><span className="min-w-0 wrap-break-word">{name}</span><span className="font-semibold">{anzahl}</span></p>
            <Balken anteil={anzahl / meiste} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Nur zum Vergleichen mit einem Blick; die Zahl steht immer daneben. */
function Balken({ anteil }: { anteil: number }) {
  return (
    <div aria-hidden="true" className="mt-1 h-2.5 rounded-r bg-muted">
      <div className="h-full min-w-1 rounded-r bg-primary" style={{ width: `${Math.min(100, anteil * 100)}%` }} />
    </div>
  );
}

const Hinweis = ({ children }: { children: ReactNode }) => <p className="mt-4 leading-snug text-muted-foreground">{children}</p>;
