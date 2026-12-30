import { BookOpen, EyeOff, Pencil, ScanText } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Angehoerige } from "@/components/Angehoerige";
import { Dokumente } from "@/components/Dokumente";
import { EigeneBeitraege } from "@/components/EigeneBeitraege";
import { Fotoleiste } from "@/components/Fotoleiste";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Aktionsliste, Aktionszeile } from "@/components/Personenaktionen";
import { Kurzhinweise } from "@/components/Kurzhinweise";
import { Personenkopf } from "@/components/Personenkopf";
import { Vorlesen } from "@/components/Vorlesen";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EREIGNIS_NAMEN, lebtVielleicht, nachZeit } from "@/model/abfragen";
import { zeigeDatum } from "@/model/datum";
import { hofadresse, hofzeilen } from "@/model/hoefe";
import { notizOhneQuellen, pruefeLink } from "@/model/kirchenbuch";
import { namensfolge } from "@/model/namen";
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
      ["Hobby", person.hobby],
      ["Ausbildung", person.ausbildung],
      ["Religion", person.religion],
    ] as const
  ).filter(([, wert]) => wert);
  const vertraulich = notizOhneQuellen(person);
  const folge = namensfolge(person);
  const amHof = person.vulgoname ? Object.values(baum.personen).filter((p) => p.vulgoname === person.vulgoname).length : 0;
  // Besitz geht Gäste nichts an.
  const hoefe = gast ? [] : hofzeilen(baum, id);
  const gelesen = drive?.lesen.auftraege.some((a) => a.lesung && a.auftrag.personId === id);
  const fotos = (!gast || person.medienIds.length > 0) && <Leiste id="fotos"><Fotoleiste person={person} titel="Fotos" aktion={<Aendern id={id} abschnitt="fotos" name="Fotos bearbeiten" />} /></Leiste>;
  const dokumente = (!gast || !!person.dokumentIds?.length) && <Leiste id="dokumente"><Dokumente person={person} titel="Dokumente" /></Leiste>;

  const geschichte = (!gast || person.notiz) && (
    <Abschnitt titel="Lebensgeschichte" aktion={person.notiz && <><Vorlesen text={person.notiz} className="mb-0" />{!gast && <Aendern id={id} abschnitt="geschichte" name="Lebensgeschichte bearbeiten" />}</>}>
      {person.notiz ? (
        <div className="max-w-[62ch] font-serif text-[1.1rem] leading-[1.75]">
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
    <Abschnitt titel="Lebenslauf" aktion={!gast && <Aendern id={id} abschnitt="leben" name="Lebenslauf bearbeiten" />}>
      {(angaben.length > 0 || folge.length > 0 || person.vulgoname || hoefe.length > 0) && (
        <dl className={cn("mb-5 grid gap-3", voll.kurz && "sm:grid-cols-2")}>
          {person.vulgoname && (
            <div>
              <dt className="text-muted-foreground">Vulgoname (Hofname){!gast && <Stift id={id} abschnitt="name" name="Vulgoname bearbeiten" />}</dt>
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
              <dt className="text-muted-foreground">Namen{!gast && <Stift id={id} abschnitt="name" name="Namen bearbeiten" />}</dt>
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
      {!gast && (
        <div data-dicht className="-mt-2 mb-3 -ml-2 flex">
          <Aendern id={id} abschnitt="beruf" name="Beruf, Hobby, Religion bearbeiten" text="Beruf, Hobby, Religion" className="mr-auto ml-0" />
        </div>
      )}
      <Ereignisliste ereignisse={person.ereignisse} />
      <Kirchenbuch person={person} />
      {drive && !drive.geteiltVon && !lebtVielleicht(person) && (
        <div className="mt-5 border-t pt-5 print:hidden">
          {gelesen && <p className="mb-2 font-medium">Dein Eintrag ist gelesen.</p>}
          <Button asChild variant={gelesen ? "default" : "outline"} className={gelesen ? undefined : "border-input bg-card"}>
            <Link to={`/vorlesen/${id}`}><ScanText aria-hidden="true" />{gelesen ? "Eintrag ansehen" : "Handschrift entziffern lassen"}</Link>
          </Button>
        </div>
      )}
    </Abschnitt>
  );
  const leere = !gast && (!voll.fotos || !voll.dokumente) && (
    // Am Handy erst nach dem Lebenslauf, auch wenn der bei langer Geschichte in der rechten Spalte steht.
    <div className="grid grid-cols-1 items-start gap-6 max-lg:order-1 kompakt:gap-4 lg:gap-3">
      {!voll.fotos && fotos}
      {!voll.dokumente && dokumente}
    </div>
  );
  const links = !!geschichte || (voll.kurz && !!lebenslauf);

  return (
    <article className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-5 flach:py-3">
      <Kurzhinweise ansicht="person" className="mb-4" />
      <Personenkopf person={person} />
      <Aktionszeile person={person} className="mt-2 max-lg:hidden print:hidden flach:mt-1" />

      {!gast && person.verborgen && <p className="mt-3 flex items-center gap-2 text-muted-foreground print:hidden"><EyeOff aria-hidden="true" className="size-5 shrink-0" />Gäste sehen diese Person nicht.</p>}

      {voll.fotos && <div className="mt-8 kompakt:mt-5 lg:mt-2 flach:mt-1">{fotos}</div>}
      {voll.dokumente && <div className="mt-6 kompakt:mt-4 lg:mt-3">{dokumente}</div>}

      {/* Am Handy untereinander. Am PC links die Geschichte und leere Kästen zum Hinzufügen, bei kurzer Geschichte auch der
          Lebenslauf. Die letzte Zeile nimmt auf, was links länger ist. */}
      <div className={cn("mt-6 grid items-start gap-6 kompakt:mt-4 kompakt:gap-4 lg:mt-4 lg:gap-4 flach:mt-1 flach:gap-3 lg:grid-cols-[minmax(0,1fr)_23rem]", voll.kurz ? "lg:grid-rows-[auto_1fr]" : "lg:grid-rows-[auto_auto_1fr]")}>
        <Abschnitt titel="Familie" aktion={!gast && <Aendern id={id} abschnitt="familie" name="Familie bearbeiten" />} className={links ? "lg:col-start-2" : undefined}>
          <Angehoerige person={person} />
        </Abschnitt>
        {links && (
          <div className={cn("grid min-w-0 grid-cols-1 gap-6 kompakt:gap-4 max-lg:contents lg:gap-4 lg:col-start-1 lg:row-start-1", voll.kurz ? "lg:row-span-2" : "lg:row-span-3")}>
            {geschichte}
            {voll.kurz && lebenslauf}
            {leere}
          </div>
        )}
        {!voll.kurz && lebenslauf && <div className="min-w-0 lg:col-start-2">{lebenslauf}</div>}
        <Abschnitt titel="Mehr zu dieser Person" className="order-2 lg:hidden print:hidden">
          <Aktionsliste person={person} />
        </Abschnitt>
      </div>

      {!gast && (vertraulich || person.vermoegen) && (
        <Abschnitt titel="Vertrauliches" aktion={<Aendern id={id} abschnitt="vertraulich" name="Vertrauliches bearbeiten" />} className="mt-6 kompakt:mt-4 print:hidden">
          <div className="grid gap-3 wrap-break-word">
            {vertraulich && <p className="whitespace-pre-line">{vertraulich}</p>}
            {person.vermoegen && (
              <div>
                <h3 className="text-muted-foreground">Vermögen</h3>
                <p className="whitespace-pre-line">{person.vermoegen}</p>
              </div>
            )}
            <p className="text-muted-foreground">Lesen nur die, die am Stammbaum mitarbeiten.</p>
          </div>
        </Abschnitt>
      )}

      <EigeneBeitraege person={person} className="mt-6 kompakt:mt-4" />
      {/* Bewusst nur eine Zeile ganz unten: Die Karte ist am Handy zum Lesen da. */}
      {gast?.schlitz && (
        <p className="mt-4 text-center print:hidden">
          <Link to={`/vorschlagen/${id}`} className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4">Etwas ergänzen oder berichtigen</Link>
        </p>
      )}
    </article>
  );
}

function Abschnitt({ titel, aktion, className = "", children }: { titel: string; aktion?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-xl border bg-card p-5 shadow-sm kompakt:p-4 lg:px-5 lg:py-4 flach:py-3 ${className}`}>
      <div data-dicht className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:mb-3 flach:mb-2">
        <h2 className="text-2xl font-semibold lg:text-xl">{titel}</h2>
        {aktion}
      </div>
      {children}
    </section>
  );
}

/** Führt beim Bearbeiten gleich an die richtige Stelle. */
function Aendern({ id, abschnitt, name, text = "Bearbeiten", className }: { id: string; abschnitt: string; name: string; text?: string; className?: string }) {
  return (
    <Button asChild variant="ghost" className={cn("ml-auto px-2 text-primary has-[>svg]:px-2 print:hidden", className)}>
      <Link to={`/person/${id}/bearbeiten?abschnitt=${abschnitt}`} aria-label={name}><Pencil aria-hidden="true" />{text}</Link>
    </Button>
  );
}

/** Neben einer einzelnen Angabe, wo ein Wort zu viel wäre. Die Fläche zum Treffen ist größer als der Stift. */
function Stift({ id, abschnitt, name }: { id: string; abschnitt: string; name: string }) {
  return (
    <Link to={`/person/${id}/bearbeiten?abschnitt=${abschnitt}`} aria-label={name} title={name} className="-my-3 inline-flex size-11 items-center justify-center rounded-md align-middle text-primary outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring print:hidden">
      <Pencil aria-hidden="true" className="size-4" />
    </Link>
  );
}

/** Fotos und Dokumente: am PC niedriger, ihre Überschrift steht mit den Knöpfen in einer Zeile. */
function Leiste({ id, children }: { id: string; children: ReactNode }) {
  const abschnitt = useRef<HTMLElement>(null);
  // Aus „Erste Schritte“: gleich dorthin, wo man etwas dazulegen kann.
  const gesucht = useSearchParams()[0].get("abschnitt") === id;
  useEffect(() => {
    if (gesucht) abschnitt.current?.scrollIntoView({ block: "center" });
  }, [gesucht]);
  return <section ref={abschnitt} data-dicht className={cn("rounded-xl border bg-card p-5 shadow-sm kompakt:p-4 lg:px-5 lg:py-3", gesucht && "border-primary ring-[3px] ring-primary/40")}>{children}</section>;
}

function Kirchenbuch({ person }: { person: Person }) {
  const id = useId();
  const { gast } = useStand();
  const eintraege = (person.kirchenbuch ?? []).flatMap((k) => {
    const link = pruefeLink(k.link);
    return link ? [{ ...k, link }] : [];
  });
  if (!eintraege.length) return null;
  return (
    <ul aria-label="Kirchenbuch" className="mt-5 grid gap-4 border-t pt-5 print:hidden">
      {eintraege.map((k, i) => (
        <li key={k.id}>
          <Button asChild variant="outline" className="border-input bg-card">
            <a href={k.link} target="_blank" rel="noreferrer" aria-describedby={`${id}-${k.id}`}><BookOpen aria-hidden="true" />Im Kirchenbuch ansehen</a>
          </Button>
          {!gast && i === 0 && <span className="ml-1 inline-flex h-11 items-center"><Stift id={person.id} abschnitt="kirchenbuch" name="Kirchenbuch-Links bearbeiten" /></span>}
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
            {weiteres.map((w) => <p key={w} className={cn("whitespace-pre-line", e.art !== "wohnort" && "text-muted-foreground")}>{w}</p>)}
          </li>
        );
      })}
    </ol>
  );
}
