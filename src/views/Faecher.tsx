import { arc } from "d3";
import type { ZoomTransform } from "d3";
import { Printer } from "lucide-react";
import { useId, useMemo } from "react";
import { useNavigate, useParams } from "react-router";
import { Zoomleiste } from "@/components/Baumteile";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { druckmass, useAusschnitt } from "@/lib/ausschnitt";
import { useSchmal } from "@/lib/schmal";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { berechneFaecher, type Segment } from "@/model/faecher";
import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel } from "@/stand/weg";

/** Ringe: innen Bögen mit Schrift entlang der Rundung, ab dieser Generation Schrift nach außen. */
const RADIAL_AB = 4;
const RADIEN = [0, 105, 205, 305, 405, 575, 735, 885];
const HALB = Math.PI / 2;

/** Vorfahren als Halbkreis. */
export function Faecher() {
  const { baum, zuletzt } = useStand();
  const { id = zuletzt[0] ?? startpersonId(baum) ?? "" } = useParams();
  const person = baum.personen[id];
  return person ? <Bild key={id} person={person} /> : <NichtGefunden />;
}

function Bild({ person }: { person: Person }) {
  const { baum } = useStand();
  const navigiere = useNavigate();
  const feld = useId();
  const schmal = useSchmal();
  const [generationen, setzeGenerationen] = useGemerkt("generationen", 5);
  const gemerkt = useMerkzettel<ZoomTransform>("ausschnitt");
  const segmente = useMemo(() => berechneFaecher(baum, person, generationen), [baum, person, generationen]);
  const radius = RADIEN[generationen + 1]!;
  const bild = useMemo(
    () => ({ kaesten: [], linien: [], rahmen: { x: -radius, y: -radius, breite: 2 * radius, hoehe: radius + 8 }, mitte: { x: 0, y: -radius / 2 } }),
    [radius],
  );
  const { flaeche, ebene, passeEin, vergroessere } = useAusschnitt(bild, { gemerkt, startgroesse: schmal ? 0.45 : 0.4, rand: schmal ? 12 : 32 });

  return (
    <div className="flex h-[calc(100dvh-13rem)] flex-col gap-3 p-3 lg:h-[calc(100dvh-3.5rem-1px)] lg:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="mr-auto text-xl font-semibold sm:text-3xl">Vorfahren von {kurzName(person)}</h1>
        <div className="flex items-center gap-2 print:hidden">
          <Label htmlFor={feld} className="text-base">Generationen</Label>
          <NativeSelect id={feld} value={generationen} onChange={(e) => setzeGenerationen(Number(e.target.value))}>
            {[4, 5, 6].map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <Personenwahl onWahl={(p) => void navigiere(`/faecher/${p.id}`)} />
        <Button variant="outline" className="border-input bg-card max-lg:hidden print:hidden" onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          Drucken
        </Button>
      </div>
      <div
        ref={flaeche}
        role="group"
        aria-label="Fächer der Vorfahren, mit der Maus oder dem Finger verschiebbar"
        className="druckflaeche relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche active:cursor-grabbing"
        onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
      >
        <div
          ref={ebene}
          className="druckebene absolute top-0 left-0 origin-top-left"
          style={druckmass(bild)}
        >
          <svg
            className="absolute overflow-visible"
            style={{ left: -radius, top: -radius }}
            width={2 * radius}
            height={radius + 8}
            viewBox={`${-radius} ${-radius} ${2 * radius} ${radius + 8}`}
          >
            {segmente.map((s) => <Feld key={s.schluessel} segment={s} onWahl={(p) => void navigiere(`/faecher/${p.id}`)} />)}
          </svg>
        </div>
        <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />
      </div>
    </div>
  );
}

const FARBEN = { m: "fill-mann stroke-mann-rand", w: "fill-frau stroke-frau-rand", u: "fill-neutral stroke-neutral-rand" };

function Feld({ segment: { person, generation, platz }, onWahl }: { segment: Segment; onWahl: (p: Person) => void }) {
  const pfadId = useId();
  const breite = (2 * HALB) / 2 ** generation;
  const [von, bis] = [-HALB + platz * breite, -HALB + (platz + 1) * breite];
  const [innen, aussen] = [RADIEN[generation]!, RADIEN[generation + 1]!];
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
          {umbrochen(name, 15).map((z, i) => <tspan key={i} x={0} y={-52 + i * 21}>{z} </tspan>)}
          <tspan x={0} y={-10} className="font-sans text-[15px] font-normal">{jahre}</tspan>
        </text>
      ) : generation < RADIAL_AB ? (
        <Bogenschrift id={pfadId} zeilen={umbrochen(name, Math.floor((((innen + aussen) / 2) * breite) / 10.5))} jahre={jahre} mitte={(innen + aussen) / 2} von={von} bis={bis} />
      ) : (
        <Strahlschrift name={name} jahre={jahre} winkel={(von + bis) / 2} innen={innen} aussen={aussen} hoehe={innen * breite} />
      )}
    </g>
  );
}

function Bogenschrift({ id, zeilen, jahre, mitte, von, bis }: { id: string; zeilen: string[]; jahre: string; mitte: number; von: number; bis: number }) {
  const alle = [...zeilen, jahre];
  return alle.map((zeile, i) => {
    const r = mitte + ((alle.length - 1) / 2 - i) * 21 - 6;
    const p = (w: number) => `${r * Math.sin(w)},${-r * Math.cos(w)}`;
    const letzte = i === alle.length - 1;
    return (
      <g key={i}>
        <path id={`${id}${i}`} d={`M${p(von)}A${r},${r} 0 0 1 ${p(bis)}`} className="fill-none! stroke-none!" />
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
