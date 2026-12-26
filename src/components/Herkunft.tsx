import { alsKnopf } from "@/lib/taste";
import { kurzName } from "@/model/abfragen";
import { FUSS, generationsname, JE_ZEILE, LEGENDE, prozent, STROM, ZEILE, type Herkunftsbild, type Station } from "@/model/herkunft";

const farbe = (nummer: number) => (nummer ? `var(--ort-${nummer})` : "var(--neutral-rand)");
/** Lesbar auch über den Strömen. */
const HOF = { paintOrder: "stroke", stroke: "var(--baumflaeche)", strokeWidth: 5, strokeLinejoin: "round" } as const;
const kuerze = (text: string, laenge: number) => (text.length > laenge ? `${text.slice(0, laenge - 1)}…` : text);

export function Herkunft({ bild, onStation }: { bild: Herkunftsbild; onStation: (s: Station) => void }) {
  const { stationen, fluesse, ursprung, rahmen } = bild;
  const tiefste = Math.max(...stationen.map((s) => s.generation));
  const legendeY = rahmen.y + rahmen.hoehe + FUSS;
  return (
    <>
      {Array.from({ length: tiefste }, (_, i) => i + 1).map((g) => (
        <text key={g} x={-g * STROM.spalte} y={rahmen.y - 28} className="fill-muted-foreground text-[17px] font-semibold">{generationsname(g)}</text>
      ))}
      {fluesse.map((f) => {
        const knick = (f.von.x + f.bis.x) / 2;
        return (
          <path
            key={f.schluessel}
            d={`M${f.von.x},${f.von.y}C${knick},${f.von.y} ${knick},${f.bis.y} ${f.bis.x},${f.bis.y}`}
            strokeWidth={f.dicke}
            className="fill-none"
            style={{ stroke: farbe(f.farbe), strokeOpacity: 0.55 }}
          />
        );
      })}
      {stationen.map((s) => {
        const mitte = s.y + s.hoehe / 2;
        const wer = s.ahnen.length === 1 ? kurzName(s.ahnen[0]!.person) : `${s.ahnen.length} Vorfahren`;
        // Vorgelesen wird, was dasteht; der volle Text steht im Hinweis und in der Liste.
        const [ort, text] = [kuerze(s.ort, 22), kuerze(wer, 25)];
        const zweizeilig = s.hoehe + STROM.abstand >= 40;
        return (
          <g
            key={s.schluessel}
            {...alsKnopf(`${ort}: ${text}`, () => onStation(s))}
            className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-primary [&:focus-visible>rect]:stroke-4 [&:hover>text]:underline"
          >
            <title>{`${s.ort}: ${s.ahnen.map((a) => kurzName(a.person)).join(", ")}`}</title>
            <rect x={s.x} y={s.y} width={STROM.knoten} height={s.hoehe} rx={Math.min(4, s.hoehe / 2)} className="fill-foreground/75" />
            <text x={s.x + STROM.knoten + 8} y={zweizeilig ? mitte - 2 : mitte + 6} className="fill-foreground" style={HOF}>
              <tspan className="font-serif text-[19px] font-semibold">{ort} </tspan>
              {zweizeilig && <tspan x={s.x + STROM.knoten + 8} dy={18} className="text-[16px]">{text}</tspan>}
            </text>
          </g>
        );
      })}
      <text x={rahmen.x} y={legendeY} className="fill-foreground font-serif text-[19px] font-semibold">Hier entspringen die Ströme, bei den ältesten bekannten Vorfahren</text>
      {ursprung.map((u, i) => {
        const [x, y] = [rahmen.x + (i % JE_ZEILE) * LEGENDE, legendeY + (Math.floor(i / JE_ZEILE) + 1) * ZEILE];
        return (
          <g key={u.ort}>
            <rect x={x} y={y - 13} width={16} height={16} rx={4} style={{ fill: farbe(u.farbe) }} />
            <text x={x + 24} y={y + 1} className="fill-foreground text-[17px]">{kuerze(u.ort, 22)} · {prozent(u.anteil)}</text>
          </g>
        );
      })}
    </>
  );
}
