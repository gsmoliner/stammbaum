import { arc } from "d3";
import type { ZoomTransform } from "d3";
import { CircleDot, Fan, ListTree, Printer, Sparkle, type LucideIcon } from "lucide-react";
import { useId, useMemo, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Leiter, Stern } from "@/components/Ahnenbilder";
import { Zoomleiste } from "@/components/Baumteile";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { druckmass, useAusschnitt } from "@/lib/ausschnitt";
import { useSchmal } from "@/lib/schmal";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { berechneLeiter, berechneStern, partnerVon } from "@/model/ahnenbilder";
import type { Baumbild } from "@/model/baumlayout";
import { berechneFaecher, type Segment } from "@/model/faecher";
import type { Person, Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel } from "@/stand/weg";

/** Ringe: innen Bögen mit Schrift entlang der Rundung, ab dieser Generation Schrift nach außen. */
const RADIAL_AB = 4;
const RADIEN = [0, 105, 205, 305, 405, 575, 735, 885];
const HALB = Math.PI / 2;

/** Im Ring ist jedes Feld doppelt so breit, darum steht die Schrift eine Generation länger entlang der Rundung. */
const RINGE = [0, 105, 200, 300, 400, 510, 680, 840];

/** Vorfahren als Halbkreis, Vollkreis, Leiter oder Stern. */
export function Faecher() {
  const { baum, zuletzt } = useStand();
  const { id = zuletzt[0] ?? startpersonId(baum) ?? "" } = useParams();
  const person = baum.personen[id];
  const [suche] = useSearchParams();
  const art = ARTEN.find((a) => a.art === suche.get("art"))?.art ?? "faecher";
  return person ? <Bild key={`${id} ${art}`} person={person} art={art} /> : <NichtGefunden />;
}

type Art = "faecher" | "ring" | "leiter" | "stern";
const ARTEN: { art: Art; name: string; Symbol: LucideIcon; titel: string; flaeche: string }[] = [
  { art: "faecher", name: "Fächer", Symbol: Fan, titel: "Vorfahren von", flaeche: "Fächer der Vorfahren" },
  { art: "ring", name: "Ring", Symbol: CircleDot, titel: "Vorfahren von", flaeche: "Ring der Vorfahren" },
  { art: "leiter", name: "Leiter", Symbol: ListTree, titel: "Vorfahren von", flaeche: "Leiter der Vorfahren" },
  { art: "stern", name: "Stern", Symbol: Sparkle, titel: "Vorfahren und Nachkommen von", flaeche: "Stern der Vorfahren und Nachkommen" },
];

function Bild({ person, art }: { person: Person; art: Art }) {
  const { baum } = useStand();
  const navigiere = useNavigate();
  const feld = useId();
  const schmal = useSchmal();
  const [generationen, setzeGenerationen] = useGemerkt("generationen", art === "stern" || art === "leiter" ? 3 : 5);
  const moegliche = useMemo(() => (art === "leiter" ? partnerVon(baum, person) : []), [baum, person, art]);
  const [partnerId, setzePartnerId] = useGemerkt<string | undefined>("partner", undefined);
  const partner = moegliche.find((p) => p.id === partnerId) ?? moegliche[0];
  const gemerkt = useMerkzettel<ZoomTransform>(`ausschnitt ${art}`);
  const adresse = (id: string, neue = art) => `/faecher/${id}${neue === "faecher" ? "" : `?art=${neue}`}`;
  const waehle = (p: Person) => void navigiere(adresse(p.id));
  const { rahmen, inhalt } = useMemo(() => zeichne(baum, person, partner, art, generationen), [baum, person, partner, art, generationen]);
  const bild = useMemo(() => {
    const mitte = art === "faecher" ? { x: 0, y: rahmen.y / 2 } : { x: 0, y: 0 };
    return { kaesten: [], linien: [], rahmen, mitte };
  }, [rahmen, art]);
  const { flaeche, ebene, passeEin, vergroessere } = useAusschnitt(bild, {
    gemerkt,
    ...(schmal
      // Am Handy ist zu Beginn alles zu sehen, zum Lesen zoomt man hinein. Die Leiter wäre so nur ein schmaler Strich.
      ? { kleinster: 0.05, startgroesse: art === "leiter" ? 0.6 : 0, rand: 8, unten: 8 }
      : { kleinster: art === "stern" ? 0.1 : 0.2, startgroesse: art === "leiter" ? 0.6 : art === "stern" ? 0.5 : 0.4 }),
  });
  const zahl = (
    <div className="flex items-center gap-2 print:hidden">
      <Label htmlFor={feld} className="text-base">Generationen</Label>
      <NativeSelect id={feld} value={generationen} onChange={(e) => setzeGenerationen(Number(e.target.value))}>
        {(art === "stern" || art === "leiter" ? [2, 3, 4, 5, 6] : [4, 5, 6]).map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  );
  const { titel, flaeche: name } = ARTEN.find((a) => a.art === art)!;

  return (
    <div className="flex min-h-[calc(100dvh-11.75rem)] flex-col gap-3 p-3 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="mr-auto flex items-center gap-2 max-lg:w-full">
          <h1 className="min-w-0 flex-1 text-xl leading-tight font-semibold wrap-break-word sm:text-3xl">{titel} {kurzName(person)}{art === "leiter" && partner && ` und ${kurzName(partner)}`}</h1>
          {schmal && <Personenwahl ohne={[person.id]} nurSymbol onWahl={waehle} />}
        </div>
        <div role="group" aria-label="Darstellung" className="flex rounded-lg border border-input bg-card p-0.5 max-sm:w-full print:hidden">
          {ARTEN.map(({ art: a, name: n, Symbol }) => (
            <button
              key={a}
              type="button"
              aria-pressed={a === art}
              onClick={() => void navigiere(adresse(person.id, a), { replace: true })}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-base font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground max-sm:flex-1 max-sm:px-1"
            >
              <Symbol aria-hidden="true" className="size-5 max-sm:hidden" />
              {n}
            </button>
          ))}
        </div>
        {moegliche.length > 1 && (
          <NativeSelect aria-label="Partner/in" className="print:hidden" value={partner!.id} onChange={(e) => setzePartnerId(e.target.value)}>
            {moegliche.map((p) => <NativeSelectOption key={p.id} value={p.id}>mit {kurzName(p)}</NativeSelectOption>)}
          </NativeSelect>
        )}
        {!schmal && <>{zahl}<Personenwahl ohne={[person.id]} onWahl={waehle} /></>}
        <Button variant="outline" className="border-input bg-card max-lg:hidden print:hidden" onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          Drucken
        </Button>
      </div>
      <div
        ref={flaeche}
        role="group"
        aria-label={`${name}, mit der Maus oder dem Finger verschiebbar`}
        className="druckflaeche relative min-h-[max(38dvh,12rem)] flex-1 lg:min-h-0 cursor-grab touch-none overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche active:cursor-grabbing"
        onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
      >
        <div
          ref={ebene}
          className="druckebene absolute top-0 left-0 origin-top-left"
          style={druckmass(bild)}
        >
          <svg
            className="absolute overflow-visible"
            style={{ left: rahmen.x, top: rahmen.y }}
            width={rahmen.breite}
            height={rahmen.hoehe}
            viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
          >
            {inhalt(waehle)}
          </svg>
        </div>
        {!schmal && <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />}
      </div>
      {schmal && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {zahl}
          <Zoomleiste unter vergroessere={vergroessere} passeEin={passeEin} />
        </div>
      )}
    </div>
  );
}

type Waehle = (p: Person) => void;

function zeichne(baum: Stammbaum, person: Person, partner: Person | undefined, art: Art, generationen: number): { rahmen: Baumbild["rahmen"]; inhalt: (waehle: Waehle) => ReactNode } {
  if (art === "leiter") {
    const { schilder, linien, rahmen } = berechneLeiter(baum, person, partner, generationen);
    return { rahmen, inhalt: (waehle) => <Leiter schilder={schilder} linien={linien} onWahl={waehle} /> };
  }
  if (art === "stern") {
    const { strahlen, radius: r } = berechneStern(baum, person, generationen);
    return { rahmen: { x: -r, y: -r, breite: 2 * r, hoehe: 2 * r }, inhalt: (waehle) => <Stern strahlen={strahlen} onWahl={waehle} /> };
  }
  const ganz = art === "ring";
  const segmente = berechneFaecher(baum, person, generationen);
  const r = (ganz ? RINGE : RADIEN)[generationen + 1]!;
  return {
    rahmen: { x: -r, y: -r, breite: 2 * r, hoehe: ganz ? 2 * r : r + 8 },
    inhalt: (waehle) => segmente.map((s) => <Feld key={s.schluessel} segment={s} ganz={ganz} onWahl={waehle} />),
  };
}

const FARBEN = { m: "fill-mann stroke-mann-rand", w: "fill-frau stroke-frau-rand", u: "fill-neutral stroke-neutral-rand" };

function Feld({ segment: { person, generation, platz }, ganz, onWahl }: { segment: Segment; ganz: boolean; onWahl: (p: Person) => void }) {
  const pfadId = useId();
  const anfang = ganz ? -Math.PI : -HALB;
  const breite = (-2 * anfang) / 2 ** generation;
  const [von, bis] = [anfang + platz * breite, anfang + (platz + 1) * breite];
  const radien = ganz ? RINGE : RADIEN;
  const [innen, aussen] = [radien[generation]!, radien[generation + 1]!];
  const flaeche = arc()({ innerRadius: innen, outerRadius: aussen, startAngle: von, endAngle: bis })!;
  if (!person) return <path d={flaeche} className="fill-card/40 stroke-baumlinie/40" strokeDasharray="6 6" />;
  const name = kurzName(person);
  const jahre = lebensjahre(person);
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${name}, ${jahre}`}
      className="cursor-pointer outline-none [&:focus-visible>path]:stroke-primary [&:focus-visible>path]:stroke-5 [&:hover>path]:brightness-95"
      onClick={() => onWahl(person)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onWahl(person);
      }}
    >
      <title>{`${name}, ${jahre}`}</title>
      <path d={flaeche} strokeWidth={1.5} className={FARBEN[person.geschlecht]} />
      {generation === 0 ? (
        <text textAnchor="middle" className="fill-foreground font-serif text-[19px] font-semibold">
          {umbrochen(name, 15).map((z, i) => <tspan key={i} x={0} y={(ganz ? -14 : -52) + i * 21}>{z} </tspan>)}
          <tspan x={0} y={ganz ? 32 : -10} className="font-sans text-[15px] font-normal">{jahre}</tspan>
        </text>
      ) : generation < (ganz ? RADIAL_AB + 1 : RADIAL_AB) ? (
        <Bogenschrift id={pfadId} zeilen={umbrochen(name, Math.floor((((innen + aussen) / 2) * breite) / 10.5))} jahre={jahre} mitte={(innen + aussen) / 2} von={von} bis={bis} />
      ) : (
        <Strahlschrift name={name} jahre={jahre} winkel={(von + bis) / 2} innen={innen} aussen={aussen} hoehe={innen * breite} />
      )}
    </g>
  );
}

function Bogenschrift({ id, zeilen, jahre, mitte, von, bis }: { id: string; zeilen: string[]; jahre: string; mitte: number; von: number; bis: number }) {
  const alle = [...zeilen, jahre];
  // In der unteren Hälfte des Rings andersherum, damit nichts auf dem Kopf steht.
  const unten = Math.abs((von + bis) / 2) > HALB;
  return alle.map((zeile, i) => {
    const r = mitte + ((alle.length - 1) / 2 - i) * (unten ? -21 : 21) + (unten ? 6 : -6);
    const p = (w: number) => `${r * Math.sin(w)},${-r * Math.cos(w)}`;
    const letzte = i === alle.length - 1;
    return (
      <g key={i}>
        <path id={`${id}${i}`} d={unten ? `M${p(bis)}A${r},${r} 0 0 0 ${p(von)}` : `M${p(von)}A${r},${r} 0 0 1 ${p(bis)}`} className="fill-none! stroke-none!" />
        <text textAnchor="middle" className={letzte ? "fill-foreground text-[15px]" : "fill-foreground font-serif text-[18px] font-semibold"}>
          <textPath href={`#${id}${i}`} startOffset="50%">{zeile} </textPath>
        </text>
      </g>
    );
  });
}

function Strahlschrift({ name, jahre, winkel, innen, aussen, hoehe }: { name: string; jahre: string; winkel: number; innen: number; aussen: number; hoehe: number }) {
  // Links der Mitte andersherum, damit nichts auf dem Kopf steht.
  const links = winkel < 0;
  const grad = (winkel * 180) / Math.PI + (links ? 90 : -90);
  const groesse = Math.min(17, hoehe / 2.6);
  const platz = Math.floor((aussen - innen - 12) / (groesse * 0.52));
  const kurz = name.length > platz ? `${name.slice(0, platz - 1)}…` : name;
  return (
    <text
      textAnchor="middle"
      transform={`rotate(${grad}) translate(${(links ? -1 : 1) * ((innen + aussen) / 2)},0)`}
      className="fill-foreground font-serif font-semibold"
      style={{ fontSize: groesse }}
    >
      <tspan x={0} y={-groesse * 0.15}>{kurz} </tspan>
      <tspan x={0} y={groesse * 0.95} className="font-sans font-normal" style={{ fontSize: groesse * 0.85 }}>{jahre}</tspan>
    </text>
  );
}

/** Höchstens zwei Zeilen; der Rest wird gekürzt. */
function umbrochen(name: string, laenge: number): string[] {
  const kuerze = (s: string) => (s.length > laenge ? `${s.slice(0, laenge - 1)}…` : s);
  if (name.length <= laenge) return [name];
  const woerter = name.split(" ");
  let erste = woerter.shift()!;
  while (woerter.length > 1 && `${erste} ${woerter[0]}`.length <= laenge) erste += ` ${woerter.shift()}`;
  return [erste, woerter.join(" ")].filter(Boolean).map(kuerze);
}
