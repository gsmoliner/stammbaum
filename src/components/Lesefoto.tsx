import { ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { FELDFARBEN, FELDZEILE } from "@/lib/lesebild";
import { cn } from "@/lib/utils";
import type { Lesefeld } from "@/model/lesung";

export function Feldnummer({ stelle, art, className }: { stelle: number; art: Lesefeld["art"]; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-white text-base leading-none font-bold text-white", className)} style={{ backgroundColor: FELDFARBEN[art] }}>
      {stelle + 1}
    </span>
  );
}

interface Props {
  adresse: string;
  felder: Lesefeld[];
  /** Stelle des hervorgehobenen Feldes. */
  auswahl?: number;
  onAuswahl: (stelle: number | undefined) => void;
  className?: string;
}

/** Foto des Eintrags mit nummerierten Feldern. Das gewählte Feld wird herangeholt und leuchtet auf. */
export function Lesefoto({ adresse, felder, auswahl, onAuswahl, className }: Props) {
  const rahmen = useRef<HTMLDivElement>(null);
  const [gross, setzeGross] = useState(false);
  /** Wohin getippt wurde, als Anteil am Bild; dort wird vergrößert. */
  const [ziel, setzeZiel] = useState<{ x: number; y: number }>();
  const gedrueckt = useRef({ x: 0, y: 0 });
  const flaechen = auswahl === undefined ? undefined : felder[auswahl]?.flaechen;
  const links = flaechen && Math.min(...flaechen.map((f) => f[0]));
  const rechts = flaechen && Math.max(...flaechen.map((f) => f[2]));
  const oben = flaechen && Math.min(...flaechen.map((f) => f[1]));
  const unten = flaechen && Math.max(...flaechen.map((f) => f[3]));
  // So nah, dass die Stelle den Rahmen gut füllt, aber mit etwas Umgebung.
  const lupe = links !== undefined && rechts !== undefined ? Math.min(2.5, Math.max(1, 750 / (rechts - links))) : gross ? 2.2 : 1;
  // Auch ein gewähltes Feld holt das Bild heran; der Knopf führt dann ebenso zurück.
  const vergroessert = lupe > 1;

  useEffect(() => {
    const r = rahmen.current;
    if (!r || links === undefined || rechts === undefined || oben === undefined || unten === undefined) return;
    r.scrollTo({
      left: ((links + rechts) / 2000) * r.scrollWidth - r.clientWidth / 2,
      // Was höher ist als der Rahmen, beginnt oben.
      top: Math.min(((oben + unten) / 2000) * r.scrollHeight - r.clientHeight / 2, (oben / 1000) * r.scrollHeight - 12),
    });
  }, [links, rechts, oben, unten, lupe]);
  useEffect(() => {
    const r = rahmen.current;
    if (r && gross && ziel) r.scrollTo({ left: ziel.x * r.scrollWidth - r.clientWidth / 2, top: ziel.y * r.scrollHeight - r.clientHeight / 2 });
  }, [gross, ziel]);

  const schalte = (an: boolean, wo?: { x: number; y: number }) => {
    onAuswahl(undefined);
    setzeZiel(wo);
    setzeGross(an);
  };
  const tippe = (e: MouseEvent<HTMLDivElement>) => {
    // Wer mit der Maus zieht, will verschieben oder markieren.
    if (Math.hypot(e.clientX - gedrueckt.current.x, e.clientY - gedrueckt.current.y) > 6) return;
    const bild = e.currentTarget.getBoundingClientRect();
    schalte(lupe === 1, { x: (e.clientX - bild.left) / bild.width, y: (e.clientY - bild.top) / bild.height });
  };

  return (
    <div className={className}>
      <div ref={rahmen} className="max-h-[35dvh] overflow-auto rounded-lg bg-muted motion-safe:scroll-smooth sm:max-h-[45dvh] lg:max-h-[calc(100dvh-13rem)]" tabIndex={0} role="group" aria-label="Foto des Eintrags, verschiebbar">
        {/* Nur für Maus und Finger; mit der Tastatur geht es über den Knopf darunter. */}
        <div data-bildflaeche="" className={cn("relative", lupe === 1 ? "cursor-zoom-in" : "cursor-zoom-out")} style={{ width: `${lupe * 100}%` }} onPointerDown={(e) => void (gedrueckt.current = { x: e.clientX, y: e.clientY })} onClick={tippe}>
          <img src={adresse} alt="Foto des Eintrags" className="w-full max-w-none" />
          {/* Nur für Maus und Finger, mit der Tastatur geht es über die Liste daneben. */}
          <svg aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 size-full">
            {felder.map((f, i) => (
              <g key={i} data-feld={i + 1} onClick={(e) => { e.stopPropagation(); onAuswahl(i); }} className="cursor-pointer" fill={FELDFARBEN[f.art]} stroke={FELDFARBEN[f.art]} strokeWidth={auswahl === i ? 5 : 2} opacity={auswahl === undefined || auswahl === i ? 1 : 0.35}>
                {f.flaechen.map(([l, o, r, u], j) => <rect key={j} x={l} y={o} width={r - l} height={u - o} fillOpacity={auswahl === i ? 0.08 : 0.16} vectorEffect="non-scaling-stroke" />)}
              </g>
            ))}
          </svg>
          {felder.map((f, i) => {
            const [l, o] = f.flaechen[0]!;
            return (
              <div key={i} className="pointer-events-none absolute -translate-1/2" style={{ left: `clamp(1rem, ${l / 10}%, 100% - 1rem)`, top: `clamp(1rem, ${o / 10}%, 100% - 1rem)` }}>
                <Feldnummer stelle={i} art={f.art} />
              </div>
            );
          })}
        </div>
      </div>
      <Button variant="outline" className="mt-2" aria-pressed={vergroessert} onClick={() => schalte(!vergroessert)}>{vergroessert ? <ZoomOut aria-hidden="true" /> : <ZoomIn aria-hidden="true" />}{vergroessert ? "Verkleinern" : "Vergrößern"}</Button>
    </div>
  );
}

/** Was in welchem Feld steht. Ein Tipp auf die Zeile holt die Stelle im Foto heran. */
export function Feldliste({ felder, auswahl, onAuswahl }: Pick<Props, "felder" | "auswahl"> & { onAuswahl: (stelle: number) => void }) {
  return (
    <ol className="-mx-2 mt-2 grid gap-1">
      {felder.map((f, i) => (
        <li key={i}>
          <button type="button" aria-pressed={auswahl === i} onClick={() => onAuswahl(i)} className={cn(FELDZEILE, auswahl === i && "bg-accent")}>
            <Feldnummer stelle={i} art={f.art} />
            <span className="min-w-0 wrap-break-word">
              <span className="block font-semibold">{f.titel}</span>
              <span className="block whitespace-pre-line">{f.text}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
