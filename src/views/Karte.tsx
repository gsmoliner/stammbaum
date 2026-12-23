import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, MapPinned, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { OrteSuchen } from "@/components/OrteSuchen";
import { Personenwahl } from "@/components/Personenwahl";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { EREIGNIS_NAMEN, kurzName } from "@/model/abfragen";
import { kartenorte, verortet, type Kartenort } from "@/model/orte";
import type { Ort } from "@/model/typen";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

const ZEITRAEUME: [string, number | undefined, number | undefined][] = [
  ["Alle Zeiten", undefined, undefined],
  ["vor 1800", undefined, 1799],
  ["1800 bis 1849", 1800, 1849],
  ["1850 bis 1899", 1850, 1899],
  ["1900 bis 1949", 1900, 1949],
  ["1950 bis 1999", 1950, 1999],
  ["ab 2000", 2000, undefined],
];
const JE_SEITE = 40;

/** Wo die Familie geboren wurde, lebte und starb. */
export function Karte() {
  const { baum, aendere, gast } = useStand();
  const feld = useId();
  const [zeit, setzeZeit] = useGemerkt("zeit", 0);
  const [personId, setzePersonId] = useGemerkt<string | undefined>("person", undefined);
  const [gewaehlt, setzeGewaehlt] = useGemerkt<string | undefined>("ort", undefined);
  const [mehr, setzeMehr] = useGemerkt("mehr", 1);
  const [sucheOffen, setzeSucheOffen] = useState(false);
  /** Dieser Ort bekommt beim nächsten Klick auf die Karte seinen Platz. */
  const [setzt, setzeSetzt] = useState<Kartenort>();
  const person = personId ? baum.personen[personId] : undefined;
  const orte = useMemo(() => {
    const [, von, bis] = ZEITRAEUME[zeit]!;
    return kartenorte(baum, { personId: person?.id, von, bis });
  }, [baum, person, zeit]);
  const offene = useMemo(() => kartenorte(baum).filter((o) => !verortet(o)), [baum]);
  const ort = orte.find((o) => o.schluessel === gewaehlt);

  const speichere = (text: string, neue: Record<string, Ort>) =>
    aendere(text, (stand, { zeit: jetzt }) => ({ ...stand, meta: { ...stand.meta, geaendert: jetzt }, orte: { ...stand.orte, ...neue } }));
  const setzePlatz = (lat: number, lon: number) => {
    if (!setzt) return;
    speichere(`${setzt.name} auf die Karte gesetzt`, { [setzt.schluessel]: { name: setzt.name, lat, lon, quelle: "hand" } });
    setzeGewaehlt(setzt.schluessel);
    setzeSetzt(undefined);
  };

  return (
    <div className="flex flex-1 flex-col gap-3 p-3 lg:h-[calc(100dvh-3.5rem-1px)] lg:flex-none lg:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="mr-auto text-xl font-semibold sm:text-3xl">Karte der Orte</h1>
        <Label htmlFor={feld} className="sr-only">Zeitraum</Label>
        <NativeSelect id={feld} value={zeit} onChange={(e) => setzeZeit(Number(e.target.value))}>
          {ZEITRAEUME.map(([name], i) => <NativeSelectOption key={name} value={i}>{name}</NativeSelectOption>)}
        </NativeSelect>
        {person ? (
          <Button variant="outline" className="border-input bg-card" onClick={() => setzePersonId(undefined)}>
            Familie von {kurzName(person)}
            <X aria-hidden="true" />
            <span className="sr-only">aufheben</span>
          </Button>
        ) : (
          <Personenwahl text="Nur eine Familie" onWahl={(p) => setzePersonId(p.id)} />
        )}
      </div>
      {offene.length > 0 && !setzt && !gast && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-accent px-4 py-2">
          <p className="flex-1">{offene.length === 1 ? "1 Ort fehlt" : `${offene.length} Orte fehlen`} noch auf der Karte.</p>
          <Button onClick={() => setzeSucheOffen(true)}><MapPinned aria-hidden="true" />Orte finden</Button>
        </div>
      )}
      {setzt && (
        <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border-2 border-primary bg-accent px-4 py-2">
          <p className="flex-1">Klicke auf die Karte, wo „{setzt.name}“ liegt.</p>
          <Button variant="outline" className="bg-card" onClick={() => setzeSetzt(undefined)}>Abbrechen</Button>
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        <Kartenbild orte={orte} gewaehlt={gewaehlt} onWahl={setzeGewaehlt} onStelle={setzt && setzePlatz} />
        <div className="rounded-xl border bg-card p-3 lg:w-96 lg:shrink-0 lg:overflow-y-auto">
          {ort ? (
            <Ortsdetails ort={ort} onZu={() => setzeGewaehlt(undefined)} onSetzen={gast ? undefined : () => setzeSetzt(ort)} />
          ) : (
            <>
              <h2 className="px-2 text-xl font-semibold">{orte.length === 1 ? "1 Ort" : `${orte.length} Orte`}</h2>
              <ul className="mt-1">
                {orte.slice(0, mehr * JE_SEITE).map((o) => (
                  <li key={o.schluessel}>
                    <button
                      type="button"
                      onClick={() => setzeGewaehlt(o.schluessel)}
                      className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      <MapPin aria-hidden="true" className={verortet(o) ? "shrink-0 text-primary" : "shrink-0 text-baumlinie/60"} />
                      <span className="min-w-0 flex-1">{o.name}{!verortet(o) && <span className="block text-muted-foreground">noch nicht auf der Karte</span>}</span>
                      <span className="text-muted-foreground">{o.eintraege.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {orte.length > mehr * JE_SEITE && <Button variant="outline" className="mt-2 w-full" onClick={() => setzeMehr(mehr + 1)}>Weitere Orte</Button>}
              {!orte.length && <p className="p-2 text-muted-foreground">Hier sind keine Orte eingetragen.</p>}
            </>
          )}
        </div>
      </div>
      {sucheOffen && (
        <OrteSuchen
          offene={offene}
          onZu={() => setzeSucheOffen(false)}
          onFertig={(neue) => {
            const n = Object.keys(neue).length;
            speichere(n === 1 ? "1 Ort übernommen" : `${n} Orte übernommen`, neue);
            setzeSucheOffen(false);
          }}
        />
      )}
    </div>
  );
}

function Ortsdetails({ ort, onZu, onSetzen }: { ort: Kartenort; onZu: () => void; onSetzen?: () => void }) {
  return (
    <section aria-label={ort.name}>
      <div className="flex items-start gap-2 pl-2">
        <h2 className="flex-1 pt-1.5 text-xl leading-snug font-semibold wrap-break-word">{ort.name}</h2>
        <Button variant="ghost" size="icon" aria-label="Zurück zu allen Orten" onClick={onZu}><X /></Button>
      </div>
      {onSetzen && <Button variant="ghost" className="px-2 text-primary" onClick={onSetzen}>
        <MapPin aria-hidden="true" />
        {verortet(ort) ? "Liegt woanders" : "Auf die Karte setzen"}
      </Button>}
      <ul>
        {ort.eintraege.flatMap(({ art, personen, jahr }, i) =>
          personen.map((p) => (
            <li key={`${i} ${p.id}`}><PersonenZeile person={p} zusatz={[EREIGNIS_NAMEN[art], jahr].filter(Boolean).join(" ")} /></li>
          )),
        )}
      </ul>
    </section>
  );
}

interface BildProps {
  orte: Kartenort[];
  gewaehlt?: string;
  onWahl: (schluessel: string) => void;
  /** Gesetzt, während ein Ort seinen Platz bekommt. */
  onStelle?: (lat: number, lon: number) => void;
}

function Kartenbild({ orte, gewaehlt, onWahl, onStelle }: BildProps) {
  const feld = useRef<HTMLDivElement>(null);
  const karte = useRef<L.Map>(undefined);
  const punkte = useRef<L.LayerGroup>(undefined);
  const rufe = useRef({ onWahl, onStelle });
  useEffect(() => {
    rufe.current = { onWahl, onStelle };
  });

  useEffect(() => {
    const k = L.map(feld.current!, { center: [47.6, 14], zoom: 7, zoomControl: false });
    L.control.zoom({ position: "topright", zoomInTitle: "Vergrößern", zoomOutTitle: "Verkleinern" }).addTo(k);
    k.attributionControl.setPrefix(false);
    // Regeln: https://operations.osmfoundation.org/policies/tiles/
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>',
    }).addTo(k);
    k.on("click", (e: L.LeafletMouseEvent) => rufe.current.onStelle?.(e.latlng.lat, e.latlng.lng));
    punkte.current = L.layerGroup().addTo(k);
    karte.current = k;
    const beobachter = new ResizeObserver(() => k.invalidateSize());
    beobachter.observe(feld.current!);
    return () => {
      beobachter.disconnect();
      k.remove();
    };
  }, []);

  const sichtbare = useMemo(() => orte.filter(verortet), [orte]);
  useEffect(() => {
    if (!sichtbare.length) return;
    // Einzelne weit entfernte Orte sollen nicht den ganzen Erdball zeigen: auf die mittleren neun Zehntel zoomen.
    const mitte = (werte: number[]) => {
      const s = werte.sort((a, b) => a - b);
      const rand = Math.floor(s.length * 0.1);
      return [s[rand]!, s[s.length - 1 - rand]!] as const;
    };
    const [s, n] = mitte(sichtbare.map((o) => o.ort.lat));
    const [w, o] = mitte(sichtbare.map((x) => x.ort.lon));
    karte.current!.fitBounds([[s, w], [n, o]], { padding: [40, 40], maxZoom: 12, animate: false });
  }, [sichtbare]);

  useEffect(() => {
    const ebene = punkte.current!;
    ebene.clearLayers();
    for (const o of sichtbare) {
      const an = o.schluessel === gewaehlt;
      const punkt = L.circleMarker([o.ort.lat, o.ort.lon], {
        radius: Math.min(22, 7 + 2.2 * Math.sqrt(o.eintraege.length)),
        weight: an ? 5 : 2,
        color: an ? "#23291f" : "#fffdf9",
        fillColor: "#285943",
        fillOpacity: 0.85,
        bubblingMouseEvents: true,
      });
      punkt.bindTooltip(document.createTextNode(`${o.name} · ${o.eintraege.length}`) as unknown as HTMLElement);
      punkt.on("click", () => {
        if (!rufe.current.onStelle) rufe.current.onWahl(o.schluessel);
      });
      punkt.addTo(ebene);
      if (an) punkt.bringToFront();
    }
  }, [sichtbare, gewaehlt]);

  const ziel = sichtbare.find((o) => o.schluessel === gewaehlt)?.ort;
  useEffect(() => {
    if (ziel) karte.current!.setView([ziel.lat, ziel.lon], Math.max(karte.current!.getZoom(), 11));
  }, [ziel]);

  return (
    <div
      className={cn(
        "isolate h-[52dvh] shrink-0 overflow-hidden rounded-xl border border-baumlinie/50 lg:h-auto lg:min-w-0 lg:flex-1",
        onStelle && "[&_.leaflet-container]:cursor-crosshair!",
      )}
    >
      {/* Leaflet hängt eigene Klassen an dieses Element; ein wechselndes className würde sie löschen. */}
      <div ref={feld} role="region" aria-label="Karte; alle Orte stehen auch in der Liste" className="size-full font-sans! text-base!" />
    </div>
  );
}
