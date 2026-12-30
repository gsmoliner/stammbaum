import { ImagePlus, Network, Pencil, Sprout, TreeDeciduous, UsersRound, Waypoints } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { LebensdatenFenster } from "@/components/LebensdatenFenster";
import { PartnerschaftFenster } from "@/components/PartnerschaftFenster";
import { Ringschild } from "@/components/Ringschild";
import { Button } from "@/components/ui/button";
import { useFotosNehmen } from "@/lib/fotos-nehmen";
import { cn } from "@/lib/utils";
import { kurzName, vulgozusatz, type Paarart } from "@/model/abfragen";
import { beinamen, nameMitGeburtsname } from "@/model/namen";
import type { Lebensart } from "@/model/lebensdaten";
import { lebensweg, schildchen, UNBEKANNT, type Station } from "@/model/personenkopf";
import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { istVerwitwet } from "@/model/paartext";
import { useStand } from "@/stand/kontext";

/** Wer das ist, auf einen Blick: Bild, Name, Verwandtschaft und der Lebensweg von der Geburt bis zum Tod oder heute. */
export function Personenkopf({ person }: { person: Person }) {
  const { baum, gast } = useStand();
  const stamm = baum.personen[startpersonId(baum) ?? ""];
  const schild = useMemo(() => stamm && schildchen(baum, stamm, person), [baum, stamm, person]);
  const weg = lebensweg(baum, person, !!gast);
  // Der Hofname steht schon in der Überschrift; in alten Daten kommt er zusätzlich als weiterer Name vor.
  const beiname = beinamen(person).filter((n) => !person.vulgoname || n.replace(/^(vulgo|vlg\.?)\s+/i, "") !== person.vulgoname);

  const kopf = useRef<HTMLElement>(null);
  const vorbei = useVorbei(kopf);

  return (
    <>
      {vorbei && <Mitgehend person={person} />}
      <header ref={kopf} data-dicht className="@container rounded-2xl border bg-linear-to-b from-accent to-card to-60% p-4 shadow-sm flach:to-30% flach:px-4 flach:py-3">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-5 @min-[38rem]:items-start @min-[38rem]:gap-x-5 @min-[38rem]:gap-y-3 flach:gap-y-1.5">
          <div className="@min-[38rem]:row-span-2">
            {!gast && !person.medienIds.length ? <Bildnisknopf person={person} /> : <Bildnis person={person} groesse="kopf" />}
          </div>
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-6 gap-y-4 gross:max-sm:col-span-2">
            <div className="min-w-0 @min-[38rem]:flex-1 @min-[38rem]:basis-64 flach:flex flach:flex-wrap flach:items-center flach:gap-x-4 flach:gap-y-1">
              <Name person={person} />
              <div className="mt-1 flach:mt-0 flex flex-wrap items-center gap-x-4 gap-y-2 empty:hidden">
                {beiname.length > 0 && <p className="font-serif text-lg leading-snug text-muted-foreground italic">{beiname.join(" · ")}</p>}
                {schild && stamm && <Schild text={schild} ziel={stamm.id === person.id ? undefined : `/verwandt/${stamm.id}/${person.id}`} className="@max-[30rem]:hidden" />}
              </div>
            </div>
            <Knoepfe person={person} className="@max-[38rem]:hidden" />
          </div>
          {/* Am Handy ist neben dem Bild zu wenig Platz für lange Bezeichnungen. */}
          {schild && stamm && <Schild text={schild} ziel={stamm.id === person.id ? undefined : `/verwandt/${stamm.id}/${person.id}`} className="col-span-2 -my-1 justify-self-start @min-[30rem]:hidden" />}
          {(weg.length > 0 || person.lebt || person.nurGeburt) && (
            <div className="col-span-2 min-w-0 @min-[38rem]:col-span-1 @min-[38rem]:col-start-2">
              {weg.length > 0 && <Lebensweg person={person} stationen={weg} />}
              {(person.lebt || person.nurGeburt) && <p className="mt-3 text-muted-foreground">Hier zeigt der Link nur {person.nurGeburt ? "Name, Foto, Geburtsdatum" : "Name, Foto"} und Verwandtschaft.</p>}
            </div>
          )}
          <Knoepfe person={person} className="col-span-2 *:flex-1 @min-[38rem]:hidden" />
        </div>
      </header>
    </>
  );
}

/** Solange kein Foto da ist, lädt das leere Bildnis dazu ein. Ein Klick öffnet gleich die Auswahl, am Handy samt Kamera. */
function Bildnisknopf({ person }: { person: Person }) {
  const { nimm, meldung } = useFotosNehmen({ person });
  return (
    <>
      <label data-knopf="Foto hinzufügen" title="Foto hinzufügen" className="relative block cursor-pointer rounded-[28%] hover:opacity-90 has-focus-visible:ring-[3px] has-focus-visible:ring-ring">
        <Bildnis person={person} groesse="kopf" />
        <span aria-hidden="true" className="absolute -right-1.5 -bottom-1.5 flex size-10 items-center justify-center rounded-full border-2 border-primary bg-card text-primary shadow-sm print:hidden"><ImagePlus className="size-5" /></span>
        <input type="file" accept="image/*" multiple aria-label={`Foto von ${kurzName(person)} hinzufügen`} className="sr-only" onClick={(e) => (e.currentTarget.value = "")} onChange={(e) => void nimm([...(e.target.files ?? [])])} />
      </label>
      {meldung && <p role="status" className="mt-2 max-w-32 leading-snug">{meldung}</p>}
    </>
  );
}

/** Ob die Knöpfe im Kopf nach oben aus dem Bild gerollt sind. Es gibt sie zweimal, je nach Breite ist einer ausgeblendet. */
function useVorbei(kopf: RefObject<HTMLElement | null>): boolean {
  const [vorbei, setzeVorbei] = useState(false);
  useEffect(() => {
    const oben = new Map<Element, boolean>();
    const waechter = new IntersectionObserver(
      (alle) => {
        for (const e of alle) oben.set(e.target, !e.isIntersecting && e.boundingClientRect.height > 0 && e.boundingClientRect.top < RAND);
        setzeVorbei([...oben.values()].some(Boolean));
      },
      // Unter der festen Zeile ganz oben ist nichts mehr zu sehen.
      { rootMargin: `-${RAND}px 0px 0px` },
    );
    kopf.current?.querySelectorAll("[data-kopfknoepfe]").forEach((k) => waechter.observe(k));
    return () => waechter.disconnect();
  }, [kopf]);
  return vorbei;
}
const RAND = 56;

/** Schmale Leiste, solange der Kopf nicht zu sehen ist: wer das ist, und „Bearbeiten“. Ohne eigene Höhe, damit nichts springt. */
function Mitgehend({ person }: { person: Person }) {
  const { gast } = useStand();
  const name = kurzName(person);
  return (
    <div className={cn("sticky top-(--kopfzeile) z-10 h-0 lg:top-[calc(var(--wegleiste)+1px)] print:hidden", gast && "max-lg:hidden")}>
      <div data-dicht role="group" aria-label={name} className="absolute inset-x-0 top-0 flex items-center gap-3 rounded-b-xl border border-t-0 bg-card px-3 py-1.5 shadow-md max-sm:-mx-4 max-sm:rounded-none flach:py-1">
        <Bildnis person={person} groesse="winzig" />
        <p className="min-w-0 flex-1 truncate font-serif text-lg font-semibold">{name}</p>
        {!gast && (
          <Button asChild className="max-lg:px-3">
            <Link to={`/person/${person.id}/bearbeiten`} data-knopf="Bearbeiten" aria-label={`Bearbeiten: ${name}`}><Pencil aria-hidden="true" /><span className="max-lg:hidden">Bearbeiten</span></Link>
          </Button>
        )}
        <Button asChild variant="outline" className="border-input bg-card max-lg:hidden">
          <Link to={`/baum/${person.id}`} data-knopf="Stammbaum" aria-label={`Stammbaum: ${name}`}><Network aria-hidden="true" />Stammbaum</Link>
        </Button>
      </div>
    </div>
  );
}

/** Der Hofname steht in einer eigenen Farbe, bleibt aber Teil der Überschrift. */
function Name({ person }: { person: Person }) {
  const name = nameMitGeburtsname(person);
  const vulgo = vulgozusatz(person);
  const [vorher, nachher] = vulgo ? [name.slice(0, name.lastIndexOf(vulgo)), name.slice(name.lastIndexOf(vulgo) + vulgo.length)] : [name, ""];
  return (
    <h1 className="text-3xl leading-tight font-semibold wrap-break-word">
      {vorher}
      {vulgo && <span className="inline-block max-w-full text-[0.8em] font-normal text-primary italic">{vulgo}</span>}
      {nachher}
    </h1>
  );
}

function Schild({ text, ziel, className }: { text: string; ziel?: string; className?: string }) {
  const form = cn("inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-primary/40 bg-card px-3 py-1.5 dicht:min-h-8 dicht:px-2.5 dicht:py-0.5 leading-snug font-medium text-primary", className);
  const Bild = ziel ? Waypoints : Network;
  const inhalt = <><Bild aria-hidden="true" className="size-5 shrink-0" />{text}</>;
  return ziel ? <Link to={ziel} className={cn(form, "outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring")}>{inhalt}</Link> : <p className={form}>{inhalt}</p>;
}

function Knoepfe({ person, className }: { person: Person; className?: string }) {
  const { gast } = useStand();
  return (
    <div data-kopfknoepfe className={cn("flex gap-2 gross:flex-wrap print:hidden", className)}>
      {!gast && (
        <Button asChild>
          <Link to={`/person/${person.id}/bearbeiten`}><Pencil aria-hidden="true" />Bearbeiten</Link>
        </Button>
      )}
      <Button asChild variant="outline" className="border-input bg-card">
        <Link to={`/baum/${person.id}`}><Network aria-hidden="true" />Stammbaum</Link>
      </Button>
    </div>
  );
}

const ringe = (inhalt: ReactNode) => <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{inhalt}</svg>;

/** Wie im Stammbaum: verschlungene Ringe für die Ehe, getrennte mit Strich für die Scheidung, getrennte ohne eingetragene Heirat. */
const RINGE: Record<Paarart, ReactNode> = {
  ehe: ringe(<><circle cx="8.5" cy="12" r="5.5" /><circle cx="15.5" cy="12" r="5.5" /></>),
  getrennt: ringe(<><circle cx="5" cy="12" r="3.75" /><circle cx="19" cy="12" r="3.75" /><path d="M12 4v16" /></>),
  partner: ringe(<><circle cx="6.5" cy="12" r="4.25" /><circle cx="17.5" cy="12" r="4.25" /></>),
  // Gästen verrät der Link bei Lebenden nicht, ob sie verheiratet sind.
  paar: <UsersRound className="size-5" />,
};

/** Einer der beiden ist verstorben: dieselben Ringe, daneben ein †. */
const RINGE_VERWITWET: Partial<Record<Paarart, ReactNode>> = {
  ehe: ringe(<><circle cx="6" cy="12" r="5" /><circle cx="12" cy="12" r="5" /><path d="M21 6v12M18.75 9.5h4.5" /></>),
  partner: ringe(<><circle cx="4.5" cy="12" r="3.5" /><circle cx="13.5" cy="12" r="3.5" /><path d="M21 6v12M18.75 9.5h4.5" /></>),
};

const ZEICHEN: Record<Exclude<Station["zeichen"], "paar">, ReactNode> = {
  geburt: <Sprout className="size-5" />,
  tod: (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M12 3v18M7 8.5h10" />
    </svg>
  ),
  heute: <TreeDeciduous className="size-5" />,
};

const KREIS = "relative flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary/50 bg-card text-primary @min-[38rem]:size-7 @min-[38rem]:*:size-4";

const UMBRUCH = "@min-[38rem]:flex-wrap @min-[38rem]:gap-y-3";
const DRITTEL = "@min-[38rem]:flex-none @min-[38rem]:basis-1/3";

/**
 * Ab der genannten Breite ist Platz für alle in einer Zeile, darunter geht es in einer zweiten weiter. `minmax(0,auto)` gibt
 * kurzen Angaben ihre volle Breite, den Rest teilen sich die langen. Ausgeschrieben, weil Tailwind nur ganze Namen findet.
 */
const VIELE: Record<number, { ol: string; li: string }> = {
  5: { ol: `${UMBRUCH} @min-[50rem]:grid @min-[50rem]:grid-cols-[repeat(5,minmax(0,auto))]`, li: DRITTEL },
  6: { ol: `${UMBRUCH} @min-[58rem]:grid @min-[58rem]:grid-cols-[repeat(6,minmax(0,auto))]`, li: DRITTEL },
};
const NOCH_MEHR = { ol: UMBRUCH, li: "@min-[38rem]:flex-none @min-[38rem]:basis-1/4" };

/** Eine Linie mit den Stationen, am PC nebeneinander, am Handy untereinander. */
function Lebensweg({ person, stationen }: { person: Person; stationen: Station[] }) {
  const { baum, gast } = useStand();
  const [paar, setzePaar] = useState<string>();
  const [lebensart, setzeLebensart] = useState<Lebensart>();
  const viele = VIELE[stationen.length] ?? (stationen.length > 6 ? NOCH_MEHR : undefined);
  return (
    <>
    <ol aria-label="Lebensweg" className={cn("flex flex-col @min-[38rem]:flex-row", viele?.ol)}>
      {stationen.map((s, i) => {
        const naechste = stationen[i + 1];
        const verwitwet = s.zeichen === "paar" && !!baum.familien[s.id] && istVerwitwet(baum, baum.familien[s.id]!, !!gast);
        const zeichen = s.zeichen === "paar" ? (verwitwet && RINGE_VERWITWET[s.paar ?? "paar"]) || RINGE[s.paar ?? "paar"] : ZEICHEN[s.zeichen];
        // Bei wenig Höhe neben dem Zeichen; der Hintergrund unterbricht die Linie. In schmalen Spalten ist dort kein Platz.
        const titelform = cn("text-muted-foreground", !viele && "flach:absolute flach:top-0.5 flach:left-7 flach:bg-card flach:px-2");
        return (
          <li key={s.id} className={cn("relative flex min-w-0 gap-3 pb-4 last:pb-0 @min-[38rem]:flex-1 @min-[38rem]:flex-col @min-[38rem]:gap-1 @min-[38rem]:pr-4 @min-[38rem]:pb-0 flach:gap-0", viele?.li)}>
            {naechste && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-9 bottom-0 left-[1.0625rem] border-l-2 border-primary/50 @min-[38rem]:top-[0.8125rem] @min-[38rem]:right-0 @min-[38rem]:bottom-auto @min-[38rem]:left-7 @min-[38rem]:border-t-2 @min-[38rem]:border-l-0",
                  naechste.zeichen === "heute" && "border-dashed",
                )}
              />
            )}
            {s.zeichen !== "paar" && !gast ? (
              <Lebensknopf station={s} titelform={titelform} zeichen={zeichen} onKlick={() => setzeLebensart(s.zeichen === "geburt" ? "geburt" : "tod")} />
            ) : (
              <>
                {s.zeichen === "paar" && !gast ? (
                  // Rundum etwas mehr Fläche zum Treffen, ohne dass die Zeile höher wird.
                  <Ringschild familieId={s.id} aendern>
                  <button
                    type="button"
                    data-knopf="Partnerschaft"
                    aria-label={`Partnerschaft mit ${s.wert} ändern`}
                    onClick={() => setzePaar(s.id)}
                    className="group/ringe relative z-10 -m-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring @min-[38rem]:-m-2"
                  >
                    <span aria-hidden="true" className={cn(KREIS, verwitwet && "@min-[38rem]:*:size-5", "group-hover/ringe:bg-accent")}>{zeichen}</span>
                  </button>
                  </Ringschild>
                ) : s.zeichen === "paar" && s.paar !== "paar" ? (
                  <Ringschild familieId={s.id}><span aria-hidden="true" className={cn(KREIS, verwitwet && "@min-[38rem]:*:size-5")}>{zeichen}</span></Ringschild>
                ) : <span aria-hidden="true" className={KREIS}>{zeichen}</span>}
                <div className="min-w-0 leading-snug wrap-break-word">
                  {s.zeichen === "paar" && !gast ? (
                    // Dasselbe wie die Ringe. Mit der Tastatur genügen die, sonst käme man zweimal an dieselbe Stelle.
                    <button type="button" tabIndex={-1} data-knopf="Partnerschaft" title="Partnerschaft ändern" onClick={() => setzePaar(s.id)} className={cn("group/titel -my-3 block cursor-pointer py-3 text-left dicht:-my-1.5 dicht:py-1.5", titelform)}>
                      {s.titel}<Pencil aria-hidden="true" className={cn(STIFT, "group-hover/titel:text-primary")} />
                    </button>
                  ) : <p className={titelform}>{s.titel}</p>}
                  {s.person ? (
                    <Link to={`/person/${s.person.id}`} className="-my-3 inline-block py-3 dicht:-my-1.5 dicht:py-1.5 font-serif text-lg leading-snug font-semibold text-primary underline decoration-1 underline-offset-4">{s.wert}</Link>
                  ) : (
                    <p className="font-serif text-lg leading-snug font-semibold">{s.wert}</p>
                  )}
                  {/* In einer Zeile, damit der Kopf niedrig bleibt. */}
                  <p>
                    {s.weiteres.map((w) => (
                      <span key={w} className="not-first:before:content-['_·_']">{w}</span>
                    ))}
                  </p>
                </div>
              </>
            )}
          </li>
        );
      })}
    </ol>
    {lebensart && <LebensdatenFenster person={person} art={lebensart} onZu={() => setzeLebensart(undefined)} />}
    {paar && <PartnerschaftFenster familieId={paar} onZu={() => setzePaar(undefined)} />}
    </>
  );
}

/** Immer zu sehen, damit man weiß, was sich ändern lässt, aber leise genug für den Kopf. */
const STIFT = "ml-1.5 inline size-3.5 align-[-0.1em] text-muted-foreground print:hidden";

const KNOPFNAME: Record<Exclude<Station["zeichen"], "paar">, string> = { geburt: "Geburt", tod: "Tod", heute: "Heute" };

/** Geburt, Tod oder „Heute“ für den Eigentümer: Die ganze Station öffnet das Fenster mit Datum und Ort. */
function Lebensknopf({ station: s, titelform, zeichen, onKlick }: { station: Station; titelform: string; zeichen: ReactNode; onKlick: () => void }) {
  const leer = s.wert === UNBEKANNT && s.fehlt;
  const plus = (was: string) => <span className="text-primary underline decoration-1 underline-offset-4 print:hidden">+&nbsp;{was}</span>;
  return (
    <button
      type="button"
      data-knopf={s.zeichen === "paar" ? undefined : KNOPFNAME[s.zeichen]}
      title={s.zeichen === "heute" ? "Lebt oder verstorben?" : "Datum und Ort ändern"}
      onClick={onKlick}
      className="group/leben flex min-w-0 flex-1 cursor-pointer gap-3 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring @min-[38rem]:flex-none @min-[38rem]:flex-col @min-[38rem]:gap-1 flach:gap-0"
    >
      <span aria-hidden="true" className={cn(KREIS, "group-hover/leben:bg-accent")}>{zeichen}</span>
      <span className="block min-w-0 leading-snug wrap-break-word">
        <span className={cn("block", titelform)}>
          {s.titel}
          <Pencil aria-hidden="true" className={cn(STIFT, "group-hover/leben:text-primary group-focus-visible/leben:text-primary")} />
        </span>
        <span className="block font-serif text-lg leading-snug font-semibold">
          {leer ? <>{plus(leer)}<span className="hidden print:inline">{s.wert}</span></> : s.wert}
        </span>
        <span className="block">
          {s.weiteres.map((w) => (
            <span key={w} className="not-first:before:content-['_·_']">{w}</span>
          ))}
          {s.fehlt && !leer && <span className="not-first:before:content-['_·_'] print:hidden">{plus(s.fehlt)}</span>}
        </span>
        <span className="sr-only">, ändern</span>
      </span>
    </button>
  );
}
