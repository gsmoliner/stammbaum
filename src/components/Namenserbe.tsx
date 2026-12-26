import { useMemo } from "react";
import { alsKnopf } from "@/lib/taste";
import { cn } from "@/lib/utils";
import { kurzName, lebensjahre } from "@/model/abfragen";
import type { Film } from "@/model/film";
import type { Erbe } from "@/model/namenserbe";
import type { Person } from "@/model/typen";

/** Alle Maße in rem, damit das Bild mit der eingestellten Schriftgröße wächst. */
const RAND = { links: 3.9, rechts: 2.2, oben: 1.7, unten: 1.7 };
/** Dauer, in der das Leuchten von den Ältesten zu den Jüngsten wandert. */
const WANDERN = 2.6;

interface Props {
  film: Film;
  erben: Erbe[];
  breite: number;
  hoehe: number;
  /** Bildpunkte je rem. */
  rem: number;
  gewaehlt?: string;
  onWahl: (p: Person) => void;
}

/** Der ganze Stammbaum als blasse Punkte, die Ältesten oben. Wer den Namen trägt, leuchtet, Linien zeigen das Weitergeben. */
export function Namenserbe({ film, erben, breite, hoehe, rem, gewaehlt, onWahl }: Props) {
  const x = (n: number) => rem * RAND.links + n * (breite - rem * (RAND.links + RAND.rechts));
  const y = (n: number) => rem * RAND.oben + n * (hoehe - rem * (RAND.oben + RAND.unten));
  const stelle = useMemo(() => new Map(film.punkte.map((p) => [p.person.id, p])), [film]);
  // `zeitVon` läuft vom Vorspann bis zum letzten Jahr; hier zählt nur der Anteil.
  const [anfang, ende] = [film.zeitVon(film.jahre[0]), film.zeitVon(film.jahre[1] + 1)];
  const jahreslage = (j: number) => y((film.zeitVon(j) - anfang) / (ende - anfang));
  const marken: number[] = [];
  for (let j = Math.ceil(film.jahre[0] / 25) * 25; j <= film.jahre[1]; j += 25) if (!marken.length || jahreslage(j) - jahreslage(marken.at(-1)!) > 1.7 * rem) marken.push(j);

  const leuchten = erben.flatMap((e) => (stelle.get(e.person.id) ? [{ ...e, p: stelle.get(e.person.id)! }] : [])).sort((a, b) => a.p.y - b.p.y);
  const warte = (n: number) => ({ animationDelay: `${(n * WANDERN).toFixed(2)}s` });
  const schilder = beschrifte(leuchten.map((l) => ({ id: l.person.id, x: x(l.p.x), y: y(l.p.y), text: l.p.ungefaehr ? l.person.nachname : `${l.person.nachname} ${Math.floor(film.jahrBei(l.p.zeit + 0.001))}` })), breite, rem);

  return (
    <svg width={breite} height={hoehe} viewBox={`0 0 ${breite} ${hoehe}`} className="block select-none print:size-full">
      <g aria-hidden="true">
        {marken.map((j) => (
          <g key={j}>
            <line x1={rem * (RAND.links - 0.8)} x2={breite - 12} y1={jahreslage(j)} y2={jahreslage(j)} className="stroke-baumlinie/15" />
            <text x={rem * (RAND.links - 1.2)} y={jahreslage(j)} textAnchor="end" dominantBaseline="central" className="fill-muted-foreground text-base tabular-nums">{j}</text>
          </g>
        ))}
        {film.linien.map((l, i) => <line key={i} x1={x(l.von.x)} y1={y(l.von.y)} x2={x(l.zu.x)} y2={y(l.zu.y)} className="stroke-baumlinie/25" />)}
        {film.punkte.map((p) => <circle key={p.person.id} cx={x(p.x)} cy={y(p.y)} r={3} className="fill-baumlinie/45" />)}
        {leuchten.flatMap((l) =>
          l.wege.map((weg, i) => {
            const punkte = weg.flatMap((p) => stelle.get(p.id) ?? []).reverse();
            return (
              <path
                key={`${l.person.id} ${i}`}
                d={punkte.map((p, k) => `${k ? "L" : "M"}${x(p.x)},${y(p.y)}`).join("")}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeWidth={l.herkunft === "eltern" ? 4 : 2.5}
                strokeDasharray={l.herkunft === "eltern" ? undefined : "7 7"}
                style={warte(l.p.y)}
                className="animate-in fill-mode-both duration-700 fade-in-0 motion-reduce:animate-none stroke-erbe"
              />
            );
          }),
        )}
      </g>
      {leuchten.map((l) => {
        const [px, py] = [x(l.p.x), y(l.p.y)];
        const schild = schilder.get(l.person.id);
        const neu = l.herkunft === "neu" || l.herkunft === "offen";
        return (
          <g
            key={l.person.id}
            {...alsKnopf(`${kurzName(l.person)}, ${lebensjahre(l.person)}`, () => onWahl(l.person))}
            style={warte(l.p.y)}
            className="group cursor-pointer animate-in fill-mode-both duration-700 outline-none fade-in-0 motion-reduce:animate-none"
          >
            <circle cx={px} cy={py} r={20} className="fill-erbe/20 group-hover:fill-erbe/45 group-focus-visible:fill-erbe/60" />
            <circle cx={px} cy={py} r={8} strokeWidth={3} className={cn("stroke-erbe", neu ? "fill-card" : "fill-erbe")} />
            {gewaehlt === l.person.id && <circle cx={px} cy={py} r={14} fill="none" strokeWidth={3} className="stroke-primary" />}
            {schild && (
              <text x={schild.x} y={schild.y} textAnchor={schild.anker} dominantBaseline="central" className="fill-foreground text-base font-semibold" style={{ paintOrder: "stroke", stroke: "var(--baumflaeche)", strokeWidth: 5, strokeLinejoin: "round" }}>{schild.text}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

interface Schild {
  x: number;
  y: number;
  text: string;
  anker: "start" | "end";
}

/** Beschriftet, wo Platz ist: rechts oder links vom Punkt. Wer keinen findet, nennt sich beim Antippen. */
function beschrifte(punkte: { id: string; x: number; y: number; text: string }[], breite: number, rem: number): Map<string, Schild> {
  const belegt = punkte.map((p) => ({ links: p.x - 11, rechts: p.x + 11, oben: p.y - 11, unten: p.y + 11 }));
  const schilder = new Map<string, Schild>();
  for (const p of punkte) {
    const lang = p.text.length * 0.51 * rem;
    for (const anker of ["start", "end"] as const) {
      const links = anker === "start" ? p.x + 14 : p.x - 14 - lang;
      const feld = { links, rechts: links + lang, oben: p.y - 0.55 * rem, unten: p.y + 0.55 * rem };
      if (feld.links < rem * (RAND.links - 0.6) || feld.rechts > breite - 4) continue;
      if (belegt.some((b) => b.links < feld.rechts && feld.links < b.rechts && b.oben < feld.unten && feld.oben < b.unten)) continue;
      belegt.push(feld);
      schilder.set(p.id, { x: anker === "start" ? p.x + 14 : p.x - 14, y: p.y, text: p.text, anker });
      break;
    }
  }
  return schilder;
}
