import { kalenderblaetter, type Kalenderblatt, type Kalendertag } from "@/model/geburtstage";
import { MONATE } from "@/model/datum";

const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

/** Platz für alle Wochen eines Blatts und für den Text in einem Tag, in mm. */
const HOEHE = 162;
const BREITE = 36;
const KOPF = 7;
const ZEILE = 1.15;
const MM_JE_PUNKT = 25.4 / 72;
const GROESSEN = [10, 9, 8, 7, 6, 5];

/** Größte Schrift in Punkt, bei der auch der vollste Monat auf ein Blatt passt. Geschätzt, daher eher vorsichtig. */
function schrift({ wochen }: Kalenderblatt): number {
  const passt = (punkt: number) => {
    const zeichen = Math.floor(BREITE / (punkt * MM_JE_PUNKT * 0.55));
    const hoch = (texte: string[]) => KOPF + texte.reduce((summe, text) => summe + (Math.ceil(text.length / zeichen) + 0.6) * punkt * MM_JE_PUNKT * ZEILE, 0);
    return wochen.reduce((summe, woche) => summe + Math.max(...woche.map((tag) => hoch(tag?.texte ?? []))), 0) <= HOEHE;
  };
  return GROESSEN.find(passt) ?? GROESSEN.at(-1)!;
}

/** Jahreskalender, ein Blatt je Monat. */
export function Kalenderdruck({ tage, jahr }: { tage: Kalendertag[]; jahr: number }) {
  return kalenderblaetter(tage, jahr).map((b) => <Monatsblatt key={b.monat} blatt={b} jahr={jahr} />);
}

/** Ein Monat auf einem Blatt A4 quer; Maße in mm, weil es nur auf dem Papier erscheint. */
function Monatsblatt({ blatt, jahr }: { blatt: Kalenderblatt; jahr: number }) {
  return (
    // Einen Hauch niedriger als der Platz, damit durch Runden keine leere Seite dazukommt.
    <section className="flex h-[189.5mm] w-[277mm] flex-col overflow-hidden bg-white text-black contain-strict not-last:break-after-page">
      <h2 className="flex h-[16mm] shrink-0 items-baseline justify-between text-[26pt] leading-none font-semibold">
        {MONATE[blatt.monat - 1]}
        <span className="text-[18pt] font-normal">{jahr}</span>
      </h2>
      <div className="grid h-[7mm] shrink-0 grid-cols-7 text-[10pt] leading-none font-semibold">
        {WOCHENTAGE.map((tag) => <p key={tag} className="px-[1.5mm]">{tag}</p>)}
      </div>
      <div
        className="grid min-h-0 flex-1 grid-cols-7 border-t border-l border-neutral-500"
        // Volle Wochen bekommen mehr Höhe als leere.
        style={{ gridTemplateRows: `repeat(${blatt.wochen.length}, minmax(min-content, 1fr))`, fontSize: `${schrift(blatt)}pt`, lineHeight: ZEILE }}
      >
        {blatt.wochen.flat().map((tag, i) => (
          <div key={i} className={`min-w-0 border-r border-b border-neutral-500 px-[1.5mm] py-[1mm] ${tag ? "" : "bg-neutral-100"}`}>
            {tag && <p className="text-[12pt] leading-none font-semibold">{tag.t}</p>}
            {tag?.texte.map((text, k) => <p key={k} className="mt-[0.4em] hyphens-auto wrap-break-word">{text.replace(/ (\d+)$/, "\u00A0$1")}</p>)}
          </div>
        ))}
      </div>
    </section>
  );
}
