import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MONATE } from "@/model/datum";
import { anlassImJahr, istRund, kalendername, monatsblatt, naechste, WOCHENTAGE, type Kalendertag } from "@/model/geburtstage";
import { useGemerkt } from "@/stand/weg";

const JE_SEITE = 20;

/** Am PC: ein Monat als Blatt, zum Blättern. */
export function Monatsansicht({ tage }: { tage: Kalendertag[] }) {
  const jetzt = new Date();
  const dieser = jetzt.getFullYear() * 12 + jetzt.getMonth();
  // Monate durchgezählt, damit das Blättern von selbst über den Jahreswechsel geht.
  const [gezeigt, setzeGezeigt] = useGemerkt("monat", dieser);
  const [jahr, monat] = [Math.floor(gezeigt / 12), (gezeigt % 12) + 1];
  const { wochen } = monatsblatt(tage, jahr, monat);
  const rund = wochen.flat().some((feld) => feld?.tage.some((t) => istRund(t, jahr)));
  return (
    <section aria-labelledby="monat">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="monat" aria-live="polite" className="mr-auto text-2xl font-semibold">{MONATE[monat - 1]} {jahr}</h2>
        <Button variant="outline" size="icon" className="border-input bg-card" aria-label="Voriger Monat" onClick={() => setzeGezeigt(gezeigt - 1)}><ChevronLeft aria-hidden="true" /></Button>
        <Button variant="outline" className="border-input bg-card" disabled={gezeigt === dieser} onClick={() => setzeGezeigt(dieser)}>Heute</Button>
        <Button variant="outline" size="icon" className="border-input bg-card" aria-label="Nächster Monat" onClick={() => setzeGezeigt(gezeigt + 1)}><ChevronRight aria-hidden="true" /></Button>
      </div>
      <table aria-labelledby="monat" className="mt-3 w-full table-fixed border-collapse bg-card">
        <thead>
          <tr>{WOCHENTAGE.map((tag) => <th key={tag} scope="col" className="border bg-muted px-2 py-1 text-left font-semibold"><span className="xl:hidden">{tag.slice(0, 2)}</span><span className="max-xl:hidden">{tag}</span></th>)}</tr>
        </thead>
        <tbody>
          {wochen.map((woche, w) => (
            <tr key={w}>
              {woche.map((feld, d) => {
                const heute = !!feld && gezeigt === dieser && feld.t === jetzt.getDate();
                return (
                  <td key={d} aria-current={heute ? "date" : undefined} className={cn("h-24 border p-1 align-top", !feld && "bg-muted/60", heute && "outline-2 -outline-offset-2 outline-primary")}>
                    {feld && (
                      <>
                        <p className="px-1"><span className={cn("leading-7", heute && "inline-block min-w-7 rounded-full bg-primary px-1.5 text-center font-semibold text-primary-foreground")}>{feld.t}</span></p>
                        <ul>
                          {feld.tage.map((t) => (
                            <li key={t.id}>
                              <Eintrag tag={t} className={cn("min-h-11 gap-x-1.5 px-1 py-1 max-xl:flex-col max-xl:items-start", istRund(t, jahr) && RUND)}>
                                <span className="flex shrink-0 -space-x-2">{t.personen.map((p) => <Bildnis key={p.id} person={p} groesse="winzig" />)}</span>
                                <span className="w-full min-w-0 leading-tight hyphens-auto wrap-break-word">{kalendername(t)} <Anlass tag={t} jahr={jahr} /></span>
                              </Eintrag>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rund && <p className="mt-2 text-muted-foreground">Grün hinterlegt: runde Geburtstage und Hochzeitstage.</p>}
    </section>
  );
}

/** Am Handy: was als Nächstes kommt, ein Jahr voraus. Ein ganzes Monatsblatt wäre dort zu klein. */
export function Naechste({ tage }: { tage: Kalendertag[] }) {
  const [mehr, setzeMehr] = useState(1);
  const alle = naechste(tage);
  return (
    <section aria-labelledby="naechste">
      <h2 id="naechste" className="text-2xl font-semibold">Als Nächstes</h2>
      <ul className="mt-2 divide-y rounded-xl border bg-card">
        {alle.slice(0, mehr * JE_SEITE).map(({ tag, wann, inTagen }) => {
          const jahr = wann.getUTCFullYear();
          return (
            <li key={tag.id}>
              <Eintrag tag={tag} className={cn("min-h-14 gap-3 px-3 py-2", istRund(tag, jahr) && RUND)}>
                <span className="flex shrink-0 -space-x-4">{tag.personen.map((p) => <Bildnis key={p.id} person={p} />)}</span>
                <span className="min-w-0 leading-snug">
                  <span className="block font-serif text-lg leading-snug font-semibold wrap-break-word">{kalendername(tag)}</span>
                  <span className="block"><Anlass tag={tag} jahr={jahr} /> · {inTagen === 0 ? "heute" : inTagen === 1 ? "morgen" : `in ${inTagen} Tagen`}</span>
                  <span className="block text-muted-foreground">{WOCHENTAGE[(wann.getUTCDay() + 6) % 7]}, {wann.getUTCDate()}. {MONATE[wann.getUTCMonth()]}</span>
                </span>
              </Eintrag>
            </li>
          );
        })}
      </ul>
      {alle.length > mehr * JE_SEITE && <Button variant="outline" className="mt-3 border-input bg-card" onClick={() => setzeMehr(mehr + 1)}>Weitere anzeigen</Button>}
    </section>
  );
}

const RUND = "bg-accent text-accent-foreground hover:bg-primary/25";

function Eintrag({ tag, className, children }: { tag: Kalendertag; className: string; children: ReactNode }) {
  return (
    <Link to={`/person/${tag.personen[0]!.id}`} className={cn("flex items-center rounded-md outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring", className)}>
      {children}
    </Link>
  );
}

/** Rundes auch fett, nicht nur an der Farbe erkennbar. */
const Anlass = ({ tag, jahr }: { tag: Kalendertag; jahr: number }) => <span className={cn("whitespace-nowrap", istRund(tag, jahr) && "font-bold")}>{anlassImJahr(tag, jahr)}</span>;
