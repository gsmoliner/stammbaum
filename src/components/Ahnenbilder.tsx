import { kurzName, lebensjahre } from "@/model/abfragen";
import { SCHILD, type Schild } from "@/model/ahnenbilder";
import type { Person } from "@/model/typen";

const FARBEN = { m: "fill-mann stroke-mann-rand", w: "fill-frau stroke-frau-rand", u: "fill-neutral stroke-neutral-rand" };
const kuerze = (text: string, laenge: number) => (text.length > laenge ? `${text.slice(0, laenge - 1)}…` : text);

interface TafelProps {
  person: Person;
  breite: number;
  hoehe: number;
  transform: string;
  zeichen: number;
  wort?: string;
  onWahl: (p: Person) => void;
}

/** Abgerundetes Schild mit Name und Jahren. */
function Tafel({ person, breite, hoehe, transform, zeichen, wort, onWahl }: TafelProps) {
  const [name, jahre] = [kurzName(person), lebensjahre(person)];
  const text = [name, jahre, wort].filter(Boolean).join(", ");
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={text}
      transform={transform}
      className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-primary [&:focus-visible>rect]:stroke-4 [&:hover>rect]:brightness-95"
      onClick={() => onWahl(person)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onWahl(person);
      }}
    >
      <title>{text}</title>
      <rect x={-breite / 2} y={-hoehe / 2} width={breite} height={hoehe} rx={hoehe / 2} strokeWidth={wort ? 3 : 1.5} strokeDasharray={wort && "9 6"} className={FARBEN[person.geschlecht]} />
      <text textAnchor="middle" className="fill-foreground">
        <tspan x={0} y={jahre ? -2 : 5} className="font-serif text-[16px] font-semibold">{kuerze(name, zeichen)} </tspan>
        {jahre && <tspan x={0} y={14} className="text-[13px]">{jahre}</tspan>}
      </text>
    </g>
  );
}

export function Leiter({ schilder, linien, onWahl }: { schilder: Schild[]; linien: string[]; onWahl: (p: Person) => void }) {
  return (
    <>
      {linien.map((d, i) => <path key={i} d={d} strokeWidth={2} className="fill-none stroke-baumlinie" />)}
      {schilder.map(({ schluessel, person, x, y, wort }) => (
        <Tafel key={schluessel} person={person} {...SCHILD} transform={`translate(${x},${y})`} zeichen={20} wort={wort} onWahl={onWahl} />
      ))}
    </>
  );
}
