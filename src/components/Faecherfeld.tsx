import { arc } from "d3";
import { useId } from "react";
import { alsKnopf } from "@/lib/taste";
import { kurzName, lebensjahre } from "@/model/abfragen";
import type { Faecherfeld } from "@/model/doppelfaecher";
import type { Person } from "@/model/typen";

const FARBEN = { m: "fill-mann stroke-mann-rand", w: "fill-frau stroke-frau-rand", u: "fill-neutral stroke-neutral-rand" };

/** Ein Feld in Fächer, Ring oder Doppelfächer, mit Name und Jahren. */
export function Feld({ feld: { person, von, bis, innen, aussen, schrift, wort }, onWahl }: { feld: Faecherfeld; onWahl: (p: Person) => void }) {
  const pfadId = useId();
  const flaeche = arc()({ innerRadius: innen, outerRadius: aussen, startAngle: von, endAngle: bis })!;
  if (!person) return <path d={flaeche} className="fill-card/40 stroke-baumlinie/40" strokeDasharray="6 6" />;
  const name = kurzName(person);
  const jahre = lebensjahre(person);
  const text = [name, jahre, wort].filter(Boolean).join(", ");
  const ganz = bis - von > Math.PI + 0.01;
  return (
    <g
      {...alsKnopf(text, () => onWahl(person))}
      className="cursor-pointer outline-none [&:focus-visible>path]:stroke-primary [&:focus-visible>path]:stroke-5 [&:hover>path]:brightness-95"
    >
      <title>{text}</title>
      <path d={flaeche} strokeWidth={wort ? 3 : 1.5} strokeDasharray={wort && "9 6"} className={FARBEN[person.geschlecht]} />
      {schrift === "mitte" ? (
        <text textAnchor="middle" className="fill-foreground font-serif text-[19px] font-semibold">
          {umbrochen(name, 15).map((z, i) => <tspan key={i} x={0} y={(ganz ? -14 : -52) + i * 21}>{z} </tspan>)}
          <tspan x={0} y={ganz ? 32 : -10} className="font-sans text-[15px] font-normal">{jahre}</tspan>
        </text>
      ) : schrift === "bogen" ? (
        <Bogenschrift id={pfadId} zeilen={umbrochen(name, Math.floor((((innen + aussen) / 2) * (bis - von)) / 10.5))} jahre={jahre} mitte={(innen + aussen) / 2} von={von} bis={bis} />
      ) : (
        <Strahlschrift name={name} jahre={jahre} winkel={(von + bis) / 2} innen={innen} aussen={aussen} hoehe={innen * (bis - von)} />
      )}
    </g>
  );
}

function Bogenschrift({ id, zeilen, jahre, mitte, von, bis }: { id: string; zeilen: string[]; jahre: string; mitte: number; von: number; bis: number }) {
  const alle = [...zeilen, jahre];
  // In der unteren Hälfte des Rings andersherum, damit nichts auf dem Kopf steht.
  const unten = Math.cos((von + bis) / 2) < 0;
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
  const links = Math.sin(winkel) < 0;
  const grad = (winkel * 180) / Math.PI + (links ? 90 : -90);
  const groesse = Math.min(17, hoehe / 2.6);
  const platz = Math.floor((aussen - innen - 12) / (groesse * 0.52));
  // Ist das Feld hoch genug, bekommt ein langer Name zwei Zeilen.
  const zeilen = hoehe >= 58 ? umbrochen(name, platz) : [name.length > platz ? `${name.slice(0, platz - 1)}…` : name];
  const erste = -groesse * (zeilen.length > 1 ? 0.7 : 0.15);
  return (
    <text
      textAnchor="middle"
      transform={`rotate(${grad}) translate(${(links ? -1 : 1) * ((innen + aussen) / 2)},0)`}
      className="fill-foreground font-serif font-semibold"
      style={{ fontSize: groesse }}
    >
      {zeilen.map((z, i) => <tspan key={i} x={0} y={erste + i * groesse * 1.1}>{z} </tspan>)}
      <tspan x={0} y={erste + groesse * 1.1 * zeilen.length} className="font-sans font-normal" style={{ fontSize: groesse * 0.85 }}>{jahre}</tspan>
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
