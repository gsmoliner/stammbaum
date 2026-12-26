import { BookOpen, EyeOff, FileClock, GalleryHorizontalEnd, History, Network, Pencil, Printer, ScanText, SearchCheck, Send, Share2, Waypoints } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { Angehoerige } from "@/components/Angehoerige";
import { Bildnis } from "@/components/Bildnis";
import { Dokumente } from "@/components/Dokumente";
import { Fotoleiste } from "@/components/Fotoleiste";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Vorlesen } from "@/components/Vorlesen";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { alterText, EREIGNIS_NAMEN, lebenszeile, lebtVielleicht, nachZeit } from "@/model/abfragen";
import { zeigeDatum } from "@/model/datum";
import { hofadresse, hofzeilen } from "@/model/hoefe";
import { pruefeLink } from "@/model/kirchenbuch";
import { beinamen, nameMitGeburtsname, namensfolge } from "@/model/namen";
import type { Ereignis, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Bis zu dieser Länge ist die Geschichte niedriger als „Familie“ daneben; dann füllt der Lebenslauf den Platz darunter. */
const KURZ = 1500;

export function Personenkarte() {
  const { id = "" } = useParams();
  const { baum, merkeAngesehen, gast, drive } = useStand();
  const person = baum.personen[id];
  const gibtEs = !!person;
  useEffect(() => {
    if (gibtEs) merkeAngesehen(id);
  }, [id, gibtEs, merkeAngesehen]);
  // Beim Öffnen entschieden: Spränge der Kasten beim ersten Foto nach oben, ginge ein offenes Fenster darin zu.
  const lage = () => ({ id, gibtEs, fotos: !!person?.medienIds.length, dokumente: !!person?.dokumentIds?.length, kurz: (person?.notiz?.length ?? 0) < KURZ });
  const [voll, setzeVoll] = useState(lage);
  if (voll.id !== id || voll.gibtEs !== gibtEs) setzeVoll(lage());

  if (!person) return <NichtGefunden />;
  const angaben = (
    [
      ["Beruf", [person.beruf, [person.berufVon, person.berufBis].some(Boolean) && `${person.berufVon ?? "?"} – ${person.berufBis ?? "?"}`].filter(Boolean).join(" · ")],
      ["Ausbildung", person.ausbildung],
      ["Religion", person.religion],
    ] as const
  ).filter(([, wert]) => wert);
  const folge = namensfolge(person);
  const amHof = person.vulgoname ? Object.values(baum.personen).filter((p) => p.vulgoname === person.vulgoname).length : 0;
  // Besitz geht Gäste nichts an.
  const hoefe = gast ? [] : hofzeilen(baum, id);
  const gelesen = drive?.lesen.auftraege.some((a) => a.lesung && a.auftrag.personId === id);
  const fotos = (!gast || person.medienIds.length > 0) && <Abschnitt titel="Fotos"><Fotoleiste person={person} /></Abschnitt>;
  const dokumente = (!gast || !!person.dokumentIds?.length) && <Abschnitt titel="Dokumente"><Dokumente person={person} /></Abschnitt>;

  const geschichte = (!gast || person.notiz) && (
    <Abschnitt titel="Lebensgeschichte" className="lg:p-8">
      {person.notiz ? (
        <div className="max-w-[62ch] font-serif text-[1.1rem] leading-[1.75]">
          <Vorlesen text={person.notiz} />
          {person.notiz.split(/\n\s*\n/).map((absatz, i) => (
            <p key={i} className="mb-5 whitespace-pre-line last:mb-0">{absatz}</p>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">
          Noch nichts aufgeschrieben.{" "}
          <Link to={`/person/${id}/bearbeiten?abschnitt=geschichte`} className="font-medium text-primary underline underline-offset-4">
            Geschichte erzählen
          </Link>
        </p>
      )}
    </Abschnitt>
  );
  const lebenslauf = !person.lebt && (
    <Abschnitt titel="Lebenslauf">
      {(angaben.length > 0 || folge.length > 0 || person.vulgoname || hoefe.length > 0) && (
        <dl className={cn("mb-5 grid gap-3", voll.kurz && "sm:grid-cols-2")}>
          {person.vulgoname && (
            <div>
              <dt className="text-muted-foreground">Vulgoname (Hofname)</dt>
              <dd className="leading-snug">
                {gast ? person.vulgoname : <Link to={hofadresse(person.vulgoname)} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">{person.vulgoname}</Link>}
                {amHof > 1 && (
                  <>
                    {" · "}
                    <Link to={`/personen?hof=${encodeURIComponent(person.vulgoname)}`} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4 print:hidden">
                      alle {amHof} Personen
                    </Link>
                  </>
                )}
              </dd>
            </div>
          )}
          {hoefe.length > 0 && (
            <div>
              <dt className="text-muted-foreground">{hoefe.length > 1 ? "Höfe" : "Hof"}</dt>
              {hoefe.map((h) => (
                <dd key={h.schluessel} className="leading-snug">
                  {h.davor}{" "}
                  <Link to={`${hofadresse(h.hof)}?wer=${encodeURIComponent(h.schluessel)}`} className="py-3 text-primary underline underline-offset-4">{h.hof}</Link>
                  {/* Jahre nicht am Strich umbrechen. */}
                  {h.danach.replace(" – ", "\u00a0–\u00a0")}
                </dd>
              ))}
            </div>
          )}
          {folge.length > 0 && (
            <div>
              <dt className="text-muted-foreground">Namen</dt>
              {folge.map((n) => (
                <dd key={n.id} className="leading-snug">{n.name}{n.dazu && <span className="text-muted-foreground"> · {n.dazu}</span>}</dd>
              ))}
            </div>
          )}
          {angaben.map(([name, wert]) => (
            <div key={name}>
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="leading-snug whitespace-pre-line">{wert}</dd>
            </div>
          ))}
        </dl>
      )}
      <Ereignisliste ereignisse={person.ereignisse} />
      <Kirchenbuch person={person} />
      {drive && !drive.geteiltVon && !lebtVielleicht(person) && (
        <div className="mt-5 border-t pt-5 print:hidden">
          {gelesen && <p className="mb-2 font-medium">Dein Eintrag ist gelesen.</p>}
          <Button asChild variant={gelesen ? "default" : "outline"} className={gelesen ? undefined : "border-input bg-card"}>
            <Link to={`/vorlesen/${id}`}><ScanText aria-hidden="true" />{gelesen ? "Eintrag ansehen" : "Eintrag vorlesen lassen"}</Link>
          </Button>
        </div>
      )}
    </Abschnitt>
  );
  const leere = !gast && (!voll.fotos || !voll.dokumente) && (
    // Am Handy erst nach dem Lebenslauf, auch wenn der bei langer Geschichte in der rechten Spalte steht.
    <div className="grid items-start gap-6 max-lg:order-1 kompakt:gap-4 md:grid-cols-2">
      {!voll.fotos && fotos}
      {!voll.dokumente && dokumente}
    </div>
  );
  const links = !!geschichte || (voll.kurz && !!lebenslauf);

  return (
    <article className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-10">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-4 sm:gap-6">
          <Bildnis person={person} groesse="gross" />
          <div className="min-w-0">
            <h1 className="text-3xl leading-tight font-semibold wrap-break-word sm:text-4xl">{nameMitGeburtsname(person)}</h1>
            <Beinamen person={person} />
            <div className="mt-2 leading-relaxed">
              {(["geburt", "tod"] as const).map((art) => {
                const zeile = lebenszeile(person, art);
                return zeile && <p key={art}>{zeile}</p>;
              })}
              <p className="text-muted-foreground">{person.lebt ? "Hier zeigt der Link nur Name, Foto und Verwandtschaft." : alterText(person)}</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2 max-sm:*:flex-1">
          {!gast && (
            <Button asChild>
              <Link to={`/person/${id}/bearbeiten`}><Pencil aria-hidden="true" />Bearbeiten</Link>
            </Button>
          )}
          <Button asChild variant="outline" className="border-input bg-card">
            <Link to={`/baum/${id}`}><Network aria-hidden="true" />Stammbaum</Link>
          </Button>
        </div>
      </header>

      {!gast && (person.vertraulich || person.vermoegen || person.verborgen) && (
        <section aria-label="Vertraulich" className="mt-6 rounded-xl border-2 border-dashed border-input bg-card p-5 print:hidden">
          {person.verborgen && <p className="flex items-center gap-2 font-medium"><EyeOff aria-hidden="true" className="size-5 shrink-0" />Gäste sehen diese Person nicht.</p>}
          {person.vertraulich && (
            <>
              <h2 className="text-xl font-semibold not-first:mt-3">Vertrauliche Notiz</h2>
              <p className="mt-1 whitespace-pre-line wrap-break-word">{person.vertraulich}</p>
            </>
          )}
          {person.vermoegen && (
            <>
              <h2 className="text-xl font-semibold not-first:mt-3">Vermögen</h2>
              <p className="mt-1 whitespace-pre-line wrap-break-word">{person.vermoegen}</p>
            </>
          )}
          {(person.vertraulich || person.vermoegen) && <p className="mt-1 text-muted-foreground">Lesen nur die, die am Stammbaum mitarbeiten.</p>}
        </section>
      )}

      {voll.fotos && <div className="mt-8 kompakt:mt-5">{fotos}</div>}
      {voll.dokumente && <div className="mt-6 kompakt:mt-4">{dokumente}</div>}

      {/* Am Handy untereinander. Am PC links die Geschichte und leere Kästen zum Hinzufügen, bei kurzer Geschichte auch der
          Lebenslauf. Die letzte Zeile nimmt auf, was links länger ist. */}
      <div className={cn("mt-6 grid items-start gap-6 kompakt:mt-4 kompakt:gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]", voll.kurz ? "lg:grid-rows-[auto_1fr]" : "lg:grid-rows-[auto_auto_1fr]")}>
        <Abschnitt titel="Familie" className={links ? "lg:col-start-2" : undefined}>
          <Angehoerige person={person} />
        </Abschnitt>
        {links && (
          <div className={cn("grid min-w-0 grid-cols-1 gap-6 kompakt:gap-4 max-lg:contents lg:col-start-1 lg:row-start-1", voll.kurz ? "lg:row-span-2" : "lg:row-span-3")}>
            {geschichte}
            {voll.kurz && lebenslauf}
            {leere}
          </div>
        )}
        {!voll.kurz && lebenslauf && <div className="min-w-0 lg:col-start-2">{lebenslauf}</div>}
        <Abschnitt titel="Mehr zu dieser Person" className="max-lg:order-2 print:hidden lg:col-start-2">
          <div className="-my-2 grid justify-items-start">
        <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
          <Link to={`/verwandt/-/${id}`}><Waypoints aria-hidden="true" />Wie sind wir verwandt?</Link>
        </Button>
        {person.elternFamilieId && (
          <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
            <Link to={`/aelteste/${id}`}><History aria-hidden="true" />Älteste Vorfahren</Link>
          </Button>
        )}
        <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
          <Link to={`/diashow/${id}`}><GalleryHorizontalEnd aria-hidden="true" />Diashow</Link>
        </Button>
        <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
          <Link to={`/buch/${id}?umfang=person`}><Printer aria-hidden="true" />Drucken</Link>
        </Button>
        {!gast && (
          <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
            <Link to={`/verlauf?person=${id}`}><FileClock aria-hidden="true" />Änderungen</Link>
          </Button>
        )}
        {!gast && !lebtVielleicht(person) && (
          <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
            <Link to={`/wikitree/${id}`}><SearchCheck aria-hidden="true" />Bei WikiTree suchen</Link>
          </Button>
        )}
        {drive && !drive.geteiltVon && (
          <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
            <Link to={`/bitten/${id}`}><Send aria-hidden="true" />Um Ergänzung bitten</Link>
          </Button>
        )}
        {drive && !drive.geteiltVon && (
          <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
            <Link to={`/teilen/${id}`}><Share2 aria-hidden="true" />Zweig teilen</Link>
          </Button>
        )}
          </div>
        </Abschnitt>
      </div>

      {/* Bewusst nur eine Zeile ganz unten: Die Karte ist am Handy zum Lesen da. */}
      {gast?.schlitz && (
        <p className="mt-4 text-center print:hidden">
          <Link to={`/vorschlagen/${id}`} className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4">Etwas ergänzen oder berichtigen</Link>
        </p>
      )}
    </article>
  );
}

function Beinamen({ person }: { person: Person }) {
  const teile = beinamen(person);
  return teile.length ? <p className="mt-1 font-serif text-lg text-muted-foreground italic">{teile.join(" · ")}</p> : null;
}

function Abschnitt({ titel, className = "", children }: { titel: string; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-xl border bg-card p-5 shadow-sm kompakt:p-4 ${className}`}>
      <h2 className="mb-4 text-2xl font-semibold">{titel}</h2>
      {children}
    </section>
  );
}

function Kirchenbuch({ person }: { person: Person }) {
  const id = useId();
  const eintraege = (person.kirchenbuch ?? []).flatMap((k) => {
    const link = pruefeLink(k.link);
    return link ? [{ ...k, link }] : [];
  });
  if (!eintraege.length) return null;
  return (
    <ul aria-label="Kirchenbuch" className="mt-5 grid gap-4 border-t pt-5 print:hidden">
      {eintraege.map((k) => (
        <li key={k.id}>
          <Button asChild variant="outline" className="border-input bg-card">
            <a href={k.link} target="_blank" rel="noreferrer" aria-describedby={`${id}-${k.id}`}><BookOpen aria-hidden="true" />Im Kirchenbuch ansehen</a>
          </Button>
          <p id={`${id}-${k.id}`} className="mt-1 leading-snug wrap-break-word text-muted-foreground">{k.titel}<span className="sr-only"> Öffnet ein neues Fenster.</span></p>
        </li>
      ))}
    </ul>
  );
}

function Ereignisliste({ ereignisse }: { ereignisse: Ereignis[] }) {
  if (!ereignisse.length) return <p className="text-muted-foreground">Noch keine Ereignisse eingetragen.</p>;
  return (
    <ol className="grid gap-4 border-l-2 border-border pl-4">
      {nachZeit(ereignisse).map((e) => {
        const wann = e.datum && zeigeDatum(e.datum);
        const weiteres = [
          e.zeit && `${e.zeit} Uhr`,
          e.adresse,
          e.telefon && `Telefon ${e.telefon}`,
          e.paten && `Paten: ${e.paten}`,
          e.ursache,
          e.notiz,
        ].filter(Boolean);
        return (
          <li key={e.id} className="relative leading-snug">
            <span aria-hidden="true" className="absolute top-2 -left-[1.36rem] size-2 rounded-full bg-primary" />
            <p className="font-semibold">{EREIGNIS_NAMEN[e.art]}</p>
            {(wann || e.ort) && <p>{[wann, e.ort].filter(Boolean).join(" · ")}</p>}
            {weiteres.map((w) => <p key={w} className="whitespace-pre-line text-muted-foreground">{w}</p>)}
          </li>
        );
      })}
    </ol>
  );
}
