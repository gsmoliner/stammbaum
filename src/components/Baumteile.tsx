import { ArrowLeft, LocateFixed, Minus, Network, Pencil, Plus, RotateCcw, UserRound, UsersRound, X } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { Angehoerige } from "@/components/Angehoerige";
import { Bildnis } from "@/components/Bildnis";
import { Button } from "@/components/ui/button";
import type { useAusschnitt } from "@/lib/ausschnitt";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { cn } from "@/lib/utils";
import { alterText, kurzName, lebensjahre, lebenszeile, vollerName } from "@/model/abfragen";
import { KASTEN, type Baumbild, type Kasten } from "@/model/baumlayout";
import { KLEINER_KASTEN } from "@/model/gesamtlayout";
import { hauptfoto } from "@/model/fotos";
import { andereNamen } from "@/model/namen";
import type { Elternseite } from "@/model/seiten";
import type { Person } from "@/model/typen";
import { useFoto, useStand } from "@/stand/kontext";

export function Linien({ bild: { rahmen, linien } }: { bild: Baumbild }) {
  return (
    <svg
      aria-hidden="true"
      className="absolute fill-none stroke-baumlinie"
      style={{ left: rahmen.x, top: rahmen.y }}
      width={rahmen.breite}
      height={rahmen.hoehe}
      viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
    >
      {linien.map((l) => (
        <path
          key={l.schluessel}
          d={l.pfad}
          strokeWidth={l.art === "paar" ? 4 : 2}
          strokeDasharray={l.art === "getrennt" ? "3 5" : l.art === "offen" ? "6 6" : undefined}
        />
      ))}
    </svg>
  );
}

/** Das in der Ahnenforschung übliche Zeichen: zwei getrennte Ringe. Liegt über den Kästchen, weil die Lücke schmal ist. */
export function Scheidungszeichen({ bild: { linien } }: { bild: Baumbild }) {
  return linien.map(
    ({ schluessel, zeichen: z }) =>
      z && (
        <svg
          key={schluessel}
          aria-hidden="true"
          viewBox="0 0 36 28"
          className="pointer-events-none absolute h-[28px] w-[36px] fill-none stroke-foreground stroke-2"
          style={{ left: z.x - 18, top: z.y - 14 }}
        >
          <rect x="1" y="1" width="34" height="26" rx="13" className="fill-card stroke-baumlinie" />
          <circle cx="10.5" cy="14" r="4.5" />
          <circle cx="25.5" cy="14" r="4.5" />
          <path d="M18 6V22" />
        </svg>
      ),
  );
}

/** Größer, kleiner, zurück zum Anfang. */
export function Zoomleiste({ vergroessere, passeEin }: Pick<ReturnType<typeof useAusschnitt>, "vergroessere" | "passeEin">) {
  return (
    <div className="absolute bottom-3 left-3 flex cursor-default print:hidden overflow-hidden rounded-xl border border-input bg-card shadow-sm">
      <Button variant="ghost" size="icon" className="rounded-none" aria-label="Verkleinern" onClick={() => vergroessere(1 / 1.25)}><Minus /></Button>
      <Button variant="ghost" size="icon" className="rounded-none" aria-label="Vergrößern" onClick={() => vergroessere(1.25)}><Plus /></Button>
      <Button variant="ghost" className="rounded-none border-l border-border px-4" onClick={passeEin}>
        <RotateCcw aria-hidden="true" />
        Ansicht zurücksetzen
      </Button>
    </div>
  );
}

/** Ocker am linken Rand für die Seite des Vaters, Violett am rechten für die der Mutter: auch ohne Farben zu unterscheiden. */
const RAND = { vater: "border-l-8 border-vaterseite", mutter: "border-r-8 border-mutterseite" };

/** Erklärt die beiden Farben, sobald sie im Bild vorkommen. */
export function Seitenlegende({ seiten, className }: { seiten: ReadonlyMap<string, Elternseite>; className?: string }) {
  const da = new Set(seiten.values());
  if (!da.size) return null;
  return (
    <ul aria-label="Farben" className={cn("flex flex-wrap gap-x-4 gap-y-1 leading-tight", className)}>
      {(["vater", "mutter"] as const).filter((s) => da.has(s)).map((s) => (
        <li key={s} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn("h-5 w-8 rounded-md border border-baumlinie bg-card", RAND[s])} />
          {s === "vater" ? "Seite des Vaters" : "Seite der Mutter"}
        </li>
      ))}
    </ul>
  );
}

interface KaestchenProps {
  kasten: Kasten;
  person: Person;
  seite?: Elternseite;
  istMitte: boolean;
  /** Für das Gesamtbild, in dem Hunderte Kästchen stehen. */
  klein?: boolean;
  gewaehlt: boolean;
  onKlick: () => void;
  onFokus: () => void;
}

export function Kaestchen({ kasten, person, seite, istMitte, klein, gewaehlt, onKlick, onFokus }: KaestchenProps) {
  const { breite, hoehe } = klein ? KLEINER_KASTEN : KASTEN;
  const lage = { left: kasten.x - breite / 2, top: kasten.y - hoehe / 2, width: breite, height: hoehe };
  // Im Gesamtbild wären die Fotos zu klein, um jemanden zu erkennen.
  const foto = useFoto(klein || kasten.fehlt ? undefined : hauptfoto(person));
  const beiTastatur = (e: React.FocusEvent) => e.currentTarget.matches(":focus-visible") && onFokus();
  if (kasten.fehlt) {
    const wer = kasten.fehlt === "vater" ? "Vater" : "Mutter";
    return (
      <button
        type="button"
        style={lage}
        onClick={onKlick}
        onFocus={beiTastatur}
        aria-label={`${wer} hinzufügen für ${vollerName(person)}`}
        className="absolute flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-baumlinie bg-baumflaeche text-[18px] leading-tight outline-none hover:bg-card focus-visible:ring-4 focus-visible:ring-ring"
      >
        <Plus aria-hidden="true" className="size-[22px]" />
        {wer} hinzufügen
      </button>
    );
  }
  return (
    <button
      type="button"
      style={lage}
      data-person={kasten.schluessel}
      onClick={onKlick}
      onFocus={beiTastatur}
      aria-pressed={gewaehlt}
      className={cn(
        "absolute flex cursor-pointer items-center justify-center gap-1 border-2 text-center text-[18px] leading-tight shadow-sm outline-none hover:shadow-md focus-visible:ring-4 focus-visible:ring-ring",
        klein ? "px-[7px]" : foto ? "px-[4px]" : "px-[13px]",
        geschlechtsfarbe(person.geschlecht),
        person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-md",
        istMitte && "border-4 border-primary",
        gewaehlt && "ring-4 ring-primary/45",
      )}
    >
      {seite && <span aria-hidden="true" className={cn("pointer-events-none absolute -inset-0.5 rounded-[inherit]", RAND[seite])} />}
      {foto && <img src={foto} alt="" draggable={false} className="bildnis h-[72px] w-[45px] shrink-0 rounded-md object-cover object-[50%_25%]" />}
      <span className="flex min-w-0 flex-col items-center">
        <span className={cn("line-clamp-2 font-serif text-[20.25px] leading-[1.15] font-semibold", foto && "max-w-full text-[18px] leading-[1.15] wrap-break-word hyphens-auto")}>{kurzName(person)}</span>
        <span className="mt-0.5">{lebensjahre(person)}</span>
        {seite && <span className="sr-only">, Seite {seite === "vater" ? "des Vaters" : "der Mutter"}</span>}
      </span>
      {kasten.mehr && (
        <span className="absolute -right-[9px] -bottom-[9px] flex size-[27px] items-center justify-center rounded-full border border-baumlinie bg-card">
          <Network aria-hidden="true" className="size-[16px]" />
          <span className="sr-only">Weitere Angehörige nicht im Bild</span>
        </span>
      )}
    </button>
  );
}

interface RandknoepfeProps extends Pick<ReturnType<typeof useAusschnitt>, "vergroessere" | "passeEin"> {
  mitPartnern: boolean;
  onPartner: (an: boolean) => void;
  onZurueck: () => void;
}

/** Bedienung des großen Baums am Handy: nur runde Knöpfe am Rand, damit das Bild den ganzen Schirm hat. */
export function Randknoepfe({ vergroessere, passeEin, mitPartnern, onPartner, onZurueck }: RandknoepfeProps) {
  const rund = "size-12 rounded-full border-input bg-card shadow-md";
  return (
    <>
      <Button variant="outline" className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 h-12 rounded-full border-input bg-card shadow-md" onClick={onZurueck}>
        <ArrowLeft aria-hidden="true" />
        Familie
      </Button>
      <Button
        variant="outline"
        size="icon"
        className={cn(rund, "absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3", mitPartnern && "bg-primary text-primary-foreground")}
        aria-label="Partner zeigen"
        aria-pressed={mitPartnern}
        onClick={() => onPartner(!mitPartnern)}
      >
        <UsersRound />
      </Button>
      <div className="absolute right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] grid gap-2">
        <Button variant="outline" size="icon" className={rund} aria-label="Ansicht zurücksetzen" onClick={passeEin}><RotateCcw /></Button>
        <Button variant="outline" size="icon" className={rund} aria-label="Vergrößern" onClick={() => vergroessere(1.25)}><Plus /></Button>
        <Button variant="outline" size="icon" className={rund} aria-label="Verkleinern" onClick={() => vergroessere(1 / 1.25)}><Minus /></Button>
      </div>
    </>
  );
}

interface DetailsProps {
  person: Person;
  istMitte: boolean;
  /** Zusatz zur Adresse, wenn die Person in die Mitte rückt. */
  frage?: string;
  /** Beschriftung der Schaltfläche, die den Stammbaum dieser Person öffnet. */
  oeffnen?: string;
  onZu: () => void;
}

export function Details({ person, istMitte, oeffnen = "In die Mitte stellen", frage = "", onZu }: DetailsProps) {
  const { gast } = useStand();
  const navigiere = useNavigate();
  const andere = andereNamen(person);
  return (
    <aside
      aria-label={`Details zu ${vollerName(person)}`}
      className="overflow-y-auto border-t bg-card p-5 print:hidden max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[var(--details-unten,calc(4rem+env(safe-area-inset-bottom)))] max-lg:z-10 max-lg:max-h-[48dvh] max-lg:rounded-t-2xl max-lg:shadow-[0_-6px_24px_rgb(0_0_0/0.15)] lg:w-[min(22rem,28vw)] lg:shrink-0 lg:border-t-0 lg:border-l"
    >
      <div className="flex items-start gap-3">
        <Bildnis person={person} groesse="mittel" />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl leading-tight font-semibold wrap-break-word">{vollerName(person)}</h2>
          {andere.length > 0 && <p className="font-serif text-muted-foreground italic">{andere.join(" · ")}</p>}
        </div>
        <Button variant="ghost" size="icon" className="-mt-2 -mr-2" aria-label="Details schließen" onClick={onZu}><X /></Button>
      </div>
      <div className="mt-3 leading-relaxed">
        <p>{lebenszeile(person, "geburt")}</p>
        <p>{lebenszeile(person, "tod")}</p>
        <p className="text-muted-foreground">{alterText(person)}</p>
      </div>
      <div className="my-4 grid gap-2">
        <div className="flex flex-wrap gap-2 *:flex-1">
          <Button asChild><Link to={`/person/${person.id}`}><UserRound aria-hidden="true" />Ganze Karte</Link></Button>
          {!gast && (
            <Button asChild variant="outline" className="border-input bg-card max-lg:hidden">
              <Link to={`/person/${person.id}/bearbeiten`}><Pencil aria-hidden="true" />Bearbeiten</Link>
            </Button>
          )}
        </div>
        {!istMitte && (
          <Button variant="outline" className="border-input bg-card" onClick={() => void navigiere(`/baum/${person.id}${frage}`)}>
            <LocateFixed aria-hidden="true" />
            {oeffnen}
          </Button>
        )}
      </div>
      {person.notiz && <p className="mb-5 line-clamp-5 font-serif max-lg:hidden leading-relaxed">{person.notiz}</p>}
      <Angehoerige person={person} kompakt />
    </aside>
  );
}
