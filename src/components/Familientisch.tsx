import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { druckmass } from "@/lib/ausschnitt";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { kurzName } from "@/model/abfragen";
import { EINHEIT, stelleTafel, type Gast, type Platz, type Tafel } from "@/model/familientisch";
import type { Person } from "@/model/typen";

/** Lange Wörter wie „Ururgroßmutter“ brechen an der richtigen Stelle um. */
const trennbar = (wort: string) => wort.replace(/(ur|groß)(?=\p{L})/giu, "$1\u00AD");
/** Kinder sitzen auf kleineren Stühlen. */
const stuhl = (alter: number | undefined) => (alter === undefined || alter >= 16 ? 46 : alter >= 6 ? 38 : 32);
const FARBEN = 6;
const rem = (n: number) => `${n / EINHEIT}rem`;

interface Props {
  tafel: Tafel;
  jahr: number;
  mitte: Person;
  /** In Einheiten, siehe EINHEIT. */
  breite: number;
  hochkant: boolean;
  /** Was jemand für die gewählte Person ist, etwa „Großmutter“. */
  wie: (p: Person) => string;
  onWahl: (p: Person) => void;
}

/** Die Tafel von oben: Wer in dem Jahr gelebt hat, sitzt mit seinem Alter am Tisch, Familien nebeneinander. */
export function Familientisch({ tafel, jahr, mitte, breite, hochkant, wie, onWahl }: Props) {
  const { gaeste, hochzeiten } = tafel;
  const plan = useMemo(() => stelleTafel(gaeste.length, breite, hochkant), [gaeste.length, breite, hochkant]);
  const { tisch } = plan;
  // Immer in derselben Folge im Dokument, sonst ließe der Browser die Bewegung aus, wenn jemand umrückt.
  const nachKennung = gaeste.map((g, i) => ({ g, platz: plan.plaetze[i]! })).sort((a, b) => (a.g.person.id < b.g.person.id ? -1 : 1));
  const bewegt = "transition-[left,top,width,height] duration-700 ease-in-out motion-reduce:transition-none";
  const flaeche = { left: rem(tisch.x), top: rem(tisch.y), width: rem(tisch.breite), height: rem(tisch.hoehe) };
  const jahre = gaeste.reduce((summe, g) => summe + (g.leer ? 0 : (g.alter ?? 0)), 0);
  const da = gaeste.filter((g) => !g.leer).length;
  return (
    <div className="druckebene relative mx-auto origin-top-left" style={{ width: rem(plan.breite), height: rem(plan.hoehe), ...druckmass({ rahmen: { x: 0, y: 0, breite: plan.breite, hoehe: plan.hoehe } }) }}>
      <div
        className={cn("absolute rounded-[2.5rem] border-[6px] border-baumlinie bg-card shadow-lg", bewegt)}
        style={flaeche}
      />
      <div
        className={cn("absolute flex flex-col items-center justify-center gap-1 text-center leading-snug", hochkant ? "px-2" : "px-16", bewegt)}
        style={flaeche}
      >
        <p className={cn("font-serif font-semibold tabular-nums", hochkant ? "text-3xl" : "text-6xl")}>{jahr}</p>
        <p className={hochkant ? "" : "text-lg"}>{da} am Tisch{jahre > 0 && `, zusammen ${jahre} Jahre`}</p>
        <Neuigkeiten gaeste={gaeste} hochzeiten={hochzeiten} />
      </div>
      <ul>
        {nachKennung.map(({ g, platz }) => <Stuhl key={g.person.id} gast={g} platz={platz} selbst={g.person.id === mitte.id} wie={wie(g.person)} neben={plan.neben} onWahl={onWahl} />)}
      </ul>
    </div>
  );
}

function Neuigkeiten({ gaeste, hochzeiten }: Pick<Tafel, "gaeste" | "hochzeiten">) {
  const name = (p: Person) => p.vorname || kurzName(p);
  const teile = [
    ...hochzeiten.map(([a, b]) => `${name(a)} und ${name(b)} heiraten`),
    ...gaeste.filter((g) => g.neu).map((g) => `${name(g.person)} kommt zur Welt`),
    ...gaeste.filter((g) => g.leer && !g.neu).map((g) => `Abschied von ${name(g.person)}`),
  ];
  const mehr = teile.length - 4;
  return (
    <div className="text-primary">
      {teile.slice(0, 4).map((t) => <p key={t} className="font-medium">{t}</p>)}
      {mehr > 0 && <p>und {mehr} mehr</p>}
    </div>
  );
}

function Stuhl({ gast: g, platz: { x, y, seite }, selbst, wie, neben, onWahl }: { gast: Gast; platz: Platz; selbst: boolean; wie: string; neben: number; onWahl: (p: Person) => void }) {
  const groesse = stuhl(g.alter);
  const quer = seite === "links" || seite === "rechts";
  const vorname = g.person.vorname.split(/\s+/)[0] || kurzName(g.person);
  return (
    <li
      className="absolute transition-[left,top] duration-700 ease-in-out animate-in fade-in-0 zoom-in-75 motion-reduce:animate-none motion-reduce:transition-none"
      style={{ left: rem(x), top: rem(y) }}
    >
      <button
        type="button"
        onClick={() => onWahl(g.person)}
        // Auch ein kleiner Stuhl lässt sich gut antippen.
        style={{ width: `max(44px, ${rem(46)})`, height: `max(44px, ${rem(46)})` }}
        className="group absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center outline-none"
      >
        <span className="sr-only">{`${kurzName(g.person)}${g.alter === undefined ? "" : `, ${g.alter} Jahre`}${wie ? `, ${wie}` : ""}${g.leer ? ", in diesem Jahr gestorben" : ""}`}</span>
        <span
          aria-hidden="true"
          className={cn(
            "flex items-center justify-center rounded-full border-[3px] font-serif text-lg font-semibold tabular-nums shadow-sm transition-[width,height] duration-500 group-hover:ring-[3px] group-hover:ring-ring group-focus-visible:ring-[3px] group-focus-visible:ring-ring",
            geschlechtsfarbe(g.person.geschlecht),
            g.leer && "border-dashed bg-transparent opacity-70",
            selbst && "ring-4 ring-primary",
            groesse < 40 && "text-base",
          )}
          // Die Farbe der Familie liegt wie ein Platzdeckchen unter dem Stuhl.
          style={{ width: rem(groesse), height: rem(groesse), boxShadow: `0 0 0 5px color-mix(in srgb, var(--ort-${(g.gruppe % FARBEN) + 1}) 45%, transparent)${selbst ? ", 0 0 0 9px var(--primary)" : ""}` }}
        >
          {g.leer ? "†" : (g.alter ?? "?")}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "absolute block leading-tight",
            seite === "oben" && "bottom-full left-1/2 mb-2.5 -translate-x-1/2 text-center",
            seite === "unten" && "top-full left-1/2 mt-2.5 -translate-x-1/2 text-center",
            seite === "links" && "top-1/2 right-full mr-2.5 -translate-y-1/2 text-right",
            seite === "rechts" && "top-1/2 left-full ml-2.5 -translate-y-1/2 text-left",
          )}
          style={{ width: rem(quer ? neben : 104) }}
        >
          <span className="block font-semibold wrap-break-word">{vorname}</span>
          <span className="block wrap-break-word text-muted-foreground">{selbst ? "" : trennbar(wie) || g.person.nachname}</span>
        </span>
      </button>
    </li>
  );
}
