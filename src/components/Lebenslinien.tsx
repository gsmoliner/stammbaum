import { useId } from "react";
import { alsKnopf } from "@/lib/taste";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { BALKEN, JAHR, KOPF, lebensrahmen, xVon, yVon, type Lebensbild, type Lebenslinie } from "@/model/lebenslinien";
import type { Person } from "@/model/typen";

/** So lang läuft ein Balken aus, wenn Anfang oder Ende nicht genau bekannt sind. */
const AUSLAUF = 6;
/** Halbe Breite der Altersangabe samt Abstand. */
const PLATZ = 26;
const FARBEN = { m: "fill-mann stroke-mann-rand", w: "fill-frau stroke-frau-rand", u: "fill-neutral stroke-neutral-rand" };
const VERLAUF = { m: "text-mann-rand", w: "text-frau-rand", u: "text-neutral-rand" };
/** Lesbar auch über Linien. */
const HOF = { paintOrder: "stroke", stroke: "var(--baumflaeche)", strokeWidth: 5, strokeLinejoin: "round" } as const;

interface Props {
  bild: Lebensbild;
  onWahl: (p: Person) => void;
  /** An dieser Stelle steht auf den Balken das Alter; dort weichen die Namen aus. */
  marke?: number;
}

export function Lebenslinien({ bild, onWahl, marke }: Props) {
  const kennung = useId();
  const { hoehe } = lebensrahmen(bild);
  const { von, bis } = bild.jahre;
  const mitte = bild.linien.find((l) => l.rolle === "mitte");
  const zehner = Array.from({ length: (bis - von) / 10 + 1 }, (_, i) => von + i * 10);
  return (
    <>
      <defs>
        {(["m", "w", "u"] as const).flatMap((g) =>
          (["von", "bis"] as const).map((seite) => (
            <linearGradient key={g + seite} id={`${kennung}${g}${seite}`} className={VERLAUF[g]} x1={seite === "von" ? 1 : 0} x2={seite === "von" ? 0 : 1}>
              <stop offset="0" stopColor="currentColor" stopOpacity={0.35} />
              <stop offset="1" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          )),
        )}
      </defs>
      {mitte && (
        <rect
          x={xVon(bild, mitte.von)}
          y={KOPF - 8}
          width={(mitte.bis - mitte.von) * JAHR}
          height={hoehe - 2 * KOPF + 16}
          className="fill-primary/12"
        />
      )}
      {zehner.map((j) => (
        <g key={j}>
          <path d={`M${xVon(bild, j)},${KOPF - 8}V${hoehe - KOPF + 8}`} strokeWidth={1} className={j % 50 ? "stroke-baumlinie/20" : "stroke-baumlinie/50"} />
          {[KOPF - 18, hoehe - KOPF + 28].map((y) => (
            <text key={y} x={xVon(bild, j)} y={y} textAnchor="middle" className={j % 50 ? "fill-muted-foreground text-[15px]" : "fill-foreground text-[18px] font-semibold"}>{j}</text>
          ))}
        </g>
      ))}
      {bild.abstammung.map(({ schluessel, jahr, von: a, bis: b, gestrichelt }) => (
        <path key={schluessel} d={`M${xVon(bild, jahr)},${yVon(a)}V${yVon(b)}`} strokeWidth={gestrichelt ? 3 : 2} strokeDasharray={gestrichelt && "8 5"} className="stroke-baumlinie" />
      ))}
      {bild.linien.map((l) => <Balken key={l.person.id} bild={bild} linie={l} kennung={kennung} onWahl={onWahl} marke={marke} />)}
    </>
  );
}

function Balken({ bild, linie: l, kennung, onWahl, marke }: Props & { linie: Lebenslinie; kennung: string }) {
  const { person } = l;
  const [name, jahre] = [kurzName(person), lebensjahre(person)];
  const [x, y] = [xVon(bild, l.von), yVon(l.zeile) - BALKEN / 2];
  const breite = Math.max(4, (l.bis - l.von) * JAHR);
  const auslauf = AUSLAUF * JAHR;
  const schrift = name.length * 8.4 + jahre.length * 7.2;
  const verdeckt = marke !== undefined && marke >= x && marke <= x + breite && marke < x + 10 + schrift + PLATZ;
  const beginn = verdeckt ? marke + PLATZ : x + 10;
  const passt = beginn + schrift + 18 <= x + breite;
  const daneben = x + breite + (l.bisOffen ? auslauf : 0) + 8;
  const textX = passt ? beginn : verdeckt ? Math.max(beginn, daneben) : daneben;
  const verlauf = (seite: "von" | "bis") => `url(#${kennung}${person.geschlecht}${seite})`;
  return (
    <g
      {...alsKnopf([name, jahre, l.rolle !== "mitte" && l.gemeinsam && "gemeinsame Lebenszeit"].filter(Boolean).join(", "), () => onWahl(person))}
      className="cursor-pointer outline-none [&:focus-visible>rect.leben]:stroke-primary [&:focus-visible>rect.leben]:stroke-4 [&:hover>rect.leben]:brightness-95"
    >
      <title>{[name, jahre].filter(Boolean).join(", ")}</title>
      {l.vonOffen && <rect x={x - auslauf} y={y} width={auslauf} height={BALKEN} fill={verlauf("von")} />}
      {l.bisOffen && <rect x={x + breite} y={y} width={auslauf} height={BALKEN} fill={verlauf("bis")} />}
      <rect
        x={x}
        y={y}
        width={breite}
        height={BALKEN}
        rx={Math.min(5, breite / 2)}
        strokeWidth={l.rolle === "mitte" ? 3.5 : 1.5}
        // Wer nie zugleich gelebt hat, tritt zurück.
        className={`leben ${FARBEN[person.geschlecht]} ${l.rolle === "mitte" ? "stroke-primary" : l.gemeinsam ? "" : "[fill-opacity:0.35] [stroke-opacity:0.5]"}`}
      />
      <text x={textX} y={y + BALKEN / 2 + 5.5} className="fill-foreground" style={passt ? undefined : HOF}>
        <tspan className="font-serif text-[16px] font-semibold">{name} </tspan>
        <tspan dx={7} className="text-[14px]">{jahre}</tspan>
      </text>
    </g>
  );
}
