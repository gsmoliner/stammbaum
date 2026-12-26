import { MONATE } from "@/model/datum";
import { eintragstext, istRund, jahrestext, kalenderblaetter, WOCHENTAGE, type Kalenderblatt, type Kalendertag } from "@/model/geburtstage";
import { jahresblaetter, monatsschrift, SATZ, ZEILE, type Jahresblatt } from "@/model/kalendersatz";

/** Jahreskalender A4 quer: ein Blatt je Monat oder das ganze Jahr auf einem, bei vielen Einträgen auf zwei. */
export function Kalenderdruck({ tage, jahr, ganzesJahr }: { tage: Kalendertag[]; jahr: number; ganzesJahr: boolean }) {
  if (ganzesJahr) return jahresblaetter(tage, jahr).map((b) => <Jahresseite key={b.monate[0]!.monat} blatt={b} jahr={jahr} />);
  return kalenderblaetter(tage, jahr).map((b) => <Monatsblatt key={b.monat} blatt={b} jahr={jahr} />);
}

/** Einen Hauch niedriger als der Platz, damit durch Runden keine leere Seite dazukommt. */
const SEITE = "flex h-[189.5mm] w-[277mm] flex-col overflow-hidden bg-white text-black contain-strict not-last:break-after-page";
const mm = (wert: number) => `${wert}mm`;

/** Maße in mm, weil es nur auf dem Papier erscheint. */
function Monatsblatt({ blatt, jahr }: { blatt: Kalenderblatt; jahr: number }) {
  return (
    <section className={SEITE}>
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
        style={{ gridTemplateRows: `repeat(${blatt.wochen.length}, minmax(min-content, 1fr))`, fontSize: `${monatsschrift(blatt, jahr)}pt`, lineHeight: ZEILE }}
      >
        {blatt.wochen.flat().map((tag, i) => (
          <div key={i} className={`min-w-0 border-r border-b border-neutral-500 px-[1.5mm] py-[1mm] ${tag ? "" : "bg-neutral-100"}`}>
            {tag && <p className="text-[12pt] leading-none font-semibold">{tag.t}</p>}
            {tag?.tage.map((t) => <p key={t.id} className="mt-[0.4em] hyphens-auto wrap-break-word">{eintragstext(t, jahr).replace(/ (\d+)$/, "\u00A0$1")}</p>)}
          </div>
        ))}
      </div>
    </section>
  );
}

function Jahresseite({ blatt, jahr }: { blatt: Jahresblatt; jahr: number }) {
  return (
    <section className={SEITE}>
      <h2 className="h-[13mm] shrink-0 text-[26pt] leading-none font-semibold">{jahr}</h2>
      <div
        className="grid min-h-0 flex-1"
        style={{
          gridTemplateColumns: `repeat(${blatt.spalten}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${blatt.monate.length / blatt.spalten}, minmax(min-content, 1fr))`,
          gap: mm(SATZ.abstand),
          fontSize: `${blatt.punkt}pt`,
          lineHeight: ZEILE,
        }}
      >
        {blatt.monate.map(({ monat, eintraege }) => (
          <div key={monat} className="border border-neutral-500" style={{ padding: mm(SATZ.rand) }}>
            <h3 className="text-[14pt] leading-none font-semibold" style={{ height: mm(SATZ.kopf - 1) }}>{MONATE[monat - 1]}</h3>
            {eintraege.map(({ t, tag }) => (
              <p key={tag.id} className={`mb-[0.4mm] flex ${istRund(tag, jahr) ? "font-bold" : ""}`}>
                <span className="shrink-0" style={{ width: mm(SATZ.tag) }}>{t}.</span>
                <span className="min-w-0 wrap-break-word">{jahrestext(tag, jahr)}</span>
              </p>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
