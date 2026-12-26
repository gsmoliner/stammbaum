import type { CSSProperties, ReactNode } from "react";
import { abschnittsfarbe, anteil, FARBEN, UEBRIGE, type Zeitachse } from "@/lib/hofband";
import { cn } from "@/lib/utils";
import type { Abschnitt, Hofansicht } from "@/model/hoefe";

export function Farblegende({ farben, namen, uebrige }: { farben: Map<string, number>; namen: (familie: string) => string; uebrige: boolean }) {
  const zeichen = (stil: CSSProperties, text: string) => (
    <li key={text} className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-7 shrink-0 rounded" style={stil} />{text}</li>
  );
  return (
    <ul aria-label="Zeichenerklärung" className="flex flex-wrap gap-x-6 gap-y-1">
      {[...farben].sort((a, b) => a[1] - b[1]).map(([f, i]) => zeichen({ background: FARBEN[i]!.voll }, `Familie ${namen(f)}`))}
      {uebrige && zeichen({ background: UEBRIGE.voll }, "andere Familien")}
      {zeichen({ background: "var(--card)", border: "2px dashed var(--input)" }, "vermutet, noch nicht bestätigt")}
    </ul>
  );
}

export function Jahreslinien({ achse, breite }: { achse: Zeitachse; breite: number }) {
  const schritt = [10, 20, 50, 100, 200].find((s) => (breite * s) / (achse.bis - achse.von) >= 70) ?? 200;
  const jahre: number[] = [];
  for (let j = Math.ceil(achse.von / schritt) * schritt; j <= achse.bis; j += schritt) jahre.push(j);
  return (
    <div aria-hidden="true" className="absolute inset-0 text-muted-foreground">
      {jahre.map((j) => {
        const links = anteil(j, achse);
        return (
          <div key={j} className="absolute inset-y-0 border-l" style={{ left: `${links}%` }}>
            <span className={cn("absolute top-full", links < 4 ? "left-0" : links > 96 ? "right-0" : "-translate-x-1/2")}>{j}</span>
          </div>
        );
      })}
    </div>
  );
}

interface Props {
  hof: Hofansicht;
  achse: Zeitachse;
  farben: Map<string, number>;
  breite: number;
  schrift: number;
  gewaehlt?: string;
  onWahl: (a: Abschnitt) => void;
}

/** Das Band eines Hofs. Für Tastatur und Vorlesen gibt es daneben Links und die Liste, daher hier ausgenommen. */
export function Hofband({ hof, achse, farben, breite, schrift, gewaehlt, onWahl }: Props) {
  const teile: ReactNode[] = hof.abschnitte.flatMap((a) => {
    if (a.von === undefined && a.bis === undefined) return [];
    const [von, bis] = [a.von ?? a.bis!, a.bis ?? a.von!];
    const links = anteil(von, achse);
    if (bis <= von) {
      // Nur ein Jahr bekannt: ein Punkt statt eines Abschnitts.
      return (
        <button key={a.schluessel} type="button" tabIndex={-1} title={`${a.name}, ${a.jahre}`} onClick={() => onWahl(a)} className="absolute top-0 flex h-11 w-11 -translate-x-1/2 cursor-pointer items-center justify-center" style={{ left: `${links}%` }}>
          <span className={cn("size-4 rounded-full", a.schluessel === gewaehlt && "outline-3 outline-offset-2 outline-foreground")} style={abschnittsfarbe(a, farben)} />
        </button>
      );
    }
    const weite = anteil(bis, achse) - links;
    const platz = (breite * weite) / 100 - 18;
    const passt = (text: string) => text.length * schrift * 0.56 <= platz;
    const kurz = a.person?.vorname ?? a.name;
    const text = a.stand === "offen" ? ["offen", "?"].find(passt) : [a.name, kurz, kurz.split(" ")[0]!].find(passt);
    return (
      <button
        key={a.schluessel}
        type="button"
        tabIndex={-1}
        title={`${a.name}, ${a.jahre}`}
        onClick={() => onWahl(a)}
        className={cn("absolute top-0 h-11 cursor-pointer overflow-hidden rounded-md px-1.5 text-left font-medium whitespace-nowrap", a.schluessel === gewaehlt && "z-10 outline-3 outline-offset-2 outline-foreground")}
        style={{ ...abschnittsfarbe(a, farben), left: `calc(${links}% + 1px)`, width: `calc(${weite}% - 2px)`, ...(!text && { paddingInline: 0 }) }}
      >
        {text}
      </button>
    );
  });
  return <div aria-hidden="true" className="relative h-11">{teile}</div>;
}
