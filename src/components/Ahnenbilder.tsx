import { kurzName, lebensjahre } from "@/model/abfragen";
import { SCHILD, STRAHL, type Schild, type Strahl } from "@/model/ahnenbilder";
import type { Person } from "@/model/typen";

const FARBEN = { m: "fill-mann stroke-mann-rand", w: "fill-frau stroke-frau-rand", u: "fill-neutral stroke-neutral-rand" };
const kuerze = (text: string, laenge: number) => (text.length > laenge ? `${text.slice(0, laenge - 1)}…` : text);

interface TafelProps {
  person: Person;
  breite: number;
  hoehe: number;
  transform: string;
  zeichen: number;
  onWahl: (p: Person) => void;
}

/** Abgerundetes Schild mit Name und Jahren. */
function Tafel({ person, breite, hoehe, transform, zeichen, onWahl }: TafelProps) {
  const [name, jahre] = [kurzName(person), lebensjahre(person)];
  const text = [name, jahre].filter(Boolean).join(", ");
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
      <rect x={-breite / 2} y={-hoehe / 2} width={breite} height={hoehe} rx={hoehe / 2} strokeWidth={1.5} className={FARBEN[person.geschlecht]} />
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
      {schilder.map(({ schluessel, person, x, y }) => (
        <Tafel key={schluessel} person={person} {...SCHILD} transform={`translate(${x},${y})`} zeichen={20} onWahl={onWahl} />
      ))}
    </>
  );
}

const punkt = (winkel: number, radius: number) => `${radius * Math.sin(winkel)},${-radius * Math.cos(winkel)}`;

export function Stern({ strahlen, onWahl }: { strahlen: Strahl[]; onWahl: (p: Person) => void }) {
  return (
    <>
      {strahlen.map(({ schluessel, winkel, radius, von, art }) => {
        if (!von) return null;
        const innen = radius - STRAHL.breite / 2;
        return (
          <path
            key={schluessel}
            d={`M${punkt(von.winkel, von.radius)}L${punkt(winkel, innen)}`}
            strokeWidth={2}
            // Nachkommen gestrichelt: Die Farbe der Schilder sagt schon, wer Mann und wer Frau ist.
            strokeDasharray={art === "nachkomme" ? "5 4" : undefined}
            className="fill-none stroke-baumlinie"
          />
        );
      })}
      {strahlen.map(({ schluessel, person, winkel, radius, art }) => {
        if (art === "mitte") return <Tafel key={schluessel} person={person} breite={2 * STRAHL.mitte} hoehe={2 * STRAHL.mitte} transform="" zeichen={16} onWahl={onWahl} />;
        // Auf der linken Hälfte andersherum, damit nichts auf dem Kopf steht.
        const links = Math.sin(winkel) < 0;
        const grad = (winkel * 180) / Math.PI + (links ? 90 : -90);
        return (
          <Tafel
            key={schluessel}
            person={person}
            breite={STRAHL.breite}
            hoehe={STRAHL.hoehe}
            transform={`rotate(${grad}) translate(${(links ? -1 : 1) * radius},0)`}
            zeichen={18}
            onWahl={onWahl}
          />
        );
      })}
    </>
  );
}
