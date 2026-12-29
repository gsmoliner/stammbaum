import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { Farblegende, Hofband, Jahreslinien } from "@/components/Hofband";
import { anteil, useBreite, zeitachse } from "@/lib/hofband";
import { alleHoefe, familienname, farbenFuer, hofadresse, ordneHoefe, verbindungen, type Verbindung } from "@/model/hoefe";
import { useStand } from "@/stand/kontext";

/** Höhe einer Zeile und Lage des Bandes darin, in rem; am Handy steht der Name darüber. */
const ZEILE = { breit: 5.5, schmal: 6.75 };
const OBEN = { breit: 0.25, schmal: 3.25 };
const BAND = 2.75;

/** Alle Höfe untereinander: wer sie wann hatte und wer von einem zum anderen kam. */
export function Hoefe() {
  const { baum } = useStand();
  const navigiere = useNavigate();
  const { ref, breite, schrift } = useBreite();
  const { hoefe, linien, farben, achse, uebrige } = useMemo(() => {
    const alle = alleHoefe(baum);
    const linien = verbindungen(baum, alle);
    const hoefe = ordneHoefe(alle, linien);
    const farben = farbenFuer(hoefe);
    return { hoefe, linien, farben, achse: zeitachse(hoefe), uebrige: hoefe.some((h) => h.abschnitte.some((a) => a.familie && !farben.has(a.familie))) };
  }, [baum]);

  if (!hoefe.length) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
        <h1 className="text-3xl font-semibold sm:text-4xl">Höfe</h1>
        <p className="mt-3 text-lg">
          Hier erscheint jeder Hof, sobald bei einer Person unter „Bearbeiten“ ein Vulgoname steht. Die App zeigt dann, wer den Hof wann hatte.
        </p>
      </div>
    );
  }
  // Dieselbe Grenze wie `lg:` unten, gemessen am Platz statt am Fenster.
  const art = breite >= schrift * 48 ? "breit" : "schmal";
  const rand = art === "breit" ? 12 : 0;
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Höfe</h1>
      <p className="mt-2 text-lg text-muted-foreground">Wer war wann auf welchem Hof? Ein Klick auf ein Band zeigt die Einzelheiten.</p>
      <div className="mt-6 rounded-xl border bg-card p-3 shadow-sm sm:p-6">
        <Farblegende farben={farben} namen={(f) => familienname(hoefe, f)} uebrige={uebrige} />
        <div ref={ref} className="relative mt-5 mb-8">
          {breite > 0 && (
            <>
              {achse && <div className="absolute inset-y-0 right-0" style={{ left: `${rand}rem` }}><Jahreslinien achse={achse} breite={breite - rand * schrift} /></div>}
              {/* Unter den Bändern, damit die Pfeile keine Namen durchstreichen. */}
              {achse && art === "breit" && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0" style={{ left: `${rand}rem` }}>
                  {linien.map((l) => (
                    <Linie key={`${l.von}/${l.nach}/${l.person.id}`} linie={l} links={anteil(l.jahr, achse)} platz={breite - rand * schrift} schrift={schrift} zeilen={[l.von, l.nach].map((n) => hoefe.findIndex((h) => h.name === n)) as [number, number]} />
                  ))}
                </div>
              )}
              <ul>
                {hoefe.map((h) => (
                  <li key={h.name} className="relative" style={{ height: `${ZEILE[art]}rem` }}>
                    <Link
                      to={hofadresse(h.name)}
                      className="absolute top-0 left-0 flex min-h-11 flex-col justify-center rounded-md bg-card pr-2 leading-tight underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
                      style={art === "breit" ? { width: `${rand - 0.5}rem` } : { maxWidth: "100%" }}
                    >
                      <span className="font-serif text-lg font-semibold">{h.name}</span>
                      {h.lage && <span className="text-muted-foreground">{h.lage}</span>}
                    </Link>
                    <div className="absolute right-0" style={{ top: `${OBEN[art]}rem`, left: `${rand}rem` }}>
                      {achse && (
                        <Hofband hof={h} achse={achse} farben={farben} breite={breite - rand * schrift} schrift={schrift} onWahl={(a) => void navigiere(`${hofadresse(h.name)}?wer=${encodeURIComponent(a.schluessel)}`)} />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Linie({ linie, links, platz, schrift, zeilen: [von, nach] }: { linie: Verbindung; links: number; platz: number; schrift: number; zeilen: [number, number] }) {
  const ab = nach > von;
  const [oben, unten] = ab ? [von, nach] : [nach, von];
  // Vom Rand des einen Bandes zum Rand des anderen.
  const beginn = oben * ZEILE.breit + OBEN.breit + BAND;
  const ende = unten * ZEILE.breit + OBEN.breit;
  // Nur zwischen Nachbarn ist Platz für den Text; sonst steht er auf der Seite des Hofs.
  const linksDavon = (platz * links) / 100 > linie.text.length * schrift * 0.52 + 16;
  return (
    <div className="absolute w-0 border-l-2 border-foreground/70" style={{ left: `${links}%`, top: `${beginn}rem`, height: `${ende - beginn}rem` }}>
      <span className={`absolute -left-[calc(0.3rem+1px)] size-2.5 rounded-full bg-foreground ring-2 ring-card ${ab ? "-top-1" : "-bottom-1"}`} />
      <span className={`absolute -left-[calc(0.3rem+1px)] size-2.5 rotate-45 border-foreground ${ab ? "bottom-0 border-r-2 border-b-2" : "top-0 border-t-2 border-l-2"}`} />
      {unten - oben === 1 && (
        <span className={`absolute top-1/2 -translate-y-1/2 bg-card px-1 leading-tight whitespace-nowrap ${linksDavon ? "right-2" : "left-2"}`}>{linie.text}</span>
      )}
    </div>
  );
}
