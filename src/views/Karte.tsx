import L from "leaflet";
import { History, MapPin, MapPinned, Pause, Play, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { OrteSuchen } from "@/components/OrteSuchen";
import { Personenwahl } from "@/components/Personenwahl";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { erzeugeKarte } from "@/lib/karte";
import { EREIGNIS_NAMEN, kurzName, nachkommenIds, vorfahrenIds } from "@/model/abfragen";
import { heisst, kartenorte, setzeOrte, uebersprungen, verortet, type Kartenort } from "@/model/orte";
import { jahresbild, lebenslaeufe, zeitraum } from "@/model/zeitregler";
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
/** Hier beginnt der Zeitregler; außerhalb der bekannten Jahre rückt er von selbst an den Rand. */
const ANFANGSJAHR = 1900;
/** Millisekunden je Jahr beim Abspielen. */
const TAKT = 180;

/** Wo die Familie geboren wurde, lebte und starb. */
export function Karte() {
  const { baum, aendere, gast } = useStand();
  const feld = useId();
  const [zeit, setzeZeit] = useGemerkt("zeit", 0);
  const [personId, setzePersonId] = useGemerkt<string | undefined>("person", undefined);
  const [gewaehlt, setzeGewaehlt] = useGemerkt<string | undefined>("ort", undefined);
  const [mehr, setzeMehr] = useGemerkt("mehr", 1);
  const [sucheOffen, setzeSucheOffen] = useState(false);
  const navigiere = useNavigate();
  const person = personId ? baum.personen[personId] : undefined;
  /** Gewähltes Jahr; fehlt, solange der Zeitregler aus ist. */
  const [jahr, setzeJahr] = useGemerkt<number | undefined>("jahr", undefined);
  const mitRegler = jahr !== undefined;
  const laeufe = useMemo(() => {
    if (!mitRegler) return [];
    const nur = person && new Set([person.id, ...vorfahrenIds(baum, person.id), ...nachkommenIds(baum, person.id)]);
    return lebenslaeufe(baum).filter((l) => !nur || nur.has(l.person.id));
  }, [baum, person, mitRegler]);
  const damals = useMemo(() => (mitRegler ? jahresbild(baum, laeufe, jahr) : undefined), [baum, laeufe, mitRegler, jahr]);
  const alle = useMemo(() => {
    const [, von, bis] = ZEITRAEUME[mitRegler ? 0 : zeit]!;
    return kartenorte(baum, { personId: person?.id, von, bis });
  }, [baum, person, zeit, mitRegler]);
  const orte = damals?.orte ?? alle;
  const offene = useMemo(() => kartenorte(baum).filter((o) => !verortet(o) && !uebersprungen(o)), [baum]);
  const ort = orte.find((o) => heisst(o, gewaehlt));

  return (
    <div className="flex flex-1 flex-col gap-3 p-3 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:flex-none lg:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="mr-auto text-xl font-semibold sm:text-3xl">Karte der Orte</h1>
        {!mitRegler && (
          <>
            <Label htmlFor={feld} className="sr-only">Zeitraum</Label>
            <NativeSelect id={feld} value={zeit} onChange={(e) => setzeZeit(Number(e.target.value))}>
              {ZEITRAEUME.map(([name], i) => <NativeSelectOption key={name} value={i}>{name}</NativeSelectOption>)}
            </NativeSelect>
          </>
        )}
        <Button
          variant={mitRegler ? "default" : "outline"}
          className={mitRegler ? undefined : "border-input bg-card"}
          aria-pressed={mitRegler}
          onClick={() => setzeJahr(mitRegler ? undefined : ANFANGSJAHR)}
        >
          <History aria-hidden="true" />
          Zeitregler
        </Button>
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
      {offene.length > 0 && !gast && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-accent px-4 py-2">
          <p className="flex-1">{offene.length === 1 ? "1 Ort fehlt" : `${offene.length} Orte fehlen`} noch auf der Karte.</p>
          <Button onClick={() => setzeSucheOffen(true)}><MapPinned aria-hidden="true" />Orte finden</Button>
          <Button asChild variant="outline" className="border-input bg-card"><Link to="/orte">Selbst zuordnen</Link></Button>
        </div>
      )}
      {mitRegler && <Zeitregler key={person?.id ?? ""} spanne={zeitraum(laeufe)} jahr={jahr} onJahr={setzeJahr} />}
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        <Kartenbild orte={orte} rahmen={alle} gewaehlt={ort?.schluessel} onWahl={setzeGewaehlt} />
        <div className="rounded-xl border bg-card p-3 lg:w-96 lg:shrink-0 lg:overflow-y-auto">
          {ort ? (
            <Ortsdetails ort={ort} onZu={() => setzeGewaehlt(undefined)} aenderbar={!gast} />
          ) : (
            <>
              <h2 className="px-2 text-xl font-semibold">
                {damals ? `${jahr}: ${damals.anzahl === 1 ? "1 Person lebte" : `${damals.anzahl} Personen lebten`}` : orte.length === 1 ? "1 Ort" : `${orte.length} Orte`}
              </h2>
              {damals && (
                <p className="px-2 leading-snug text-muted-foreground">
                  Jede steht beim letzten Ort, zu dem ein Jahr eingetragen ist. Ohne Sterbejahr zählt nur der Zeitraum, der bekannt ist.
                  {damals.ohneOrt.length > 0 && ` Ohne solchen Ort: ${damals.ohneOrt.length}.`}
                </p>
              )}
              <ul className="mt-1">
                {orte.slice(0, mehr * JE_SEITE).map((o) => (
                  <li key={o.schluessel}>
                    <button
                      type="button"
                      onClick={() => setzeGewaehlt(o.schluessel)}
                      className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      <MapPin aria-hidden="true" className={verortet(o) ? "shrink-0 text-primary" : "shrink-0 text-baumlinie/60"} />
                      <span className="min-w-0 flex-1">{o.name}{!verortet(o) && <span className="block text-muted-foreground">{uebersprungen(o) ? "kein Ort" : "noch nicht auf der Karte"}</span>}</span>
                      <span className="text-muted-foreground">{o.eintraege.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {orte.length > mehr * JE_SEITE && <Button variant="outline" className="mt-2 w-full" onClick={() => setzeMehr(mehr + 1)}>Weitere Orte</Button>}
              {!orte.length && !damals && <p className="p-2 text-muted-foreground">Hier sind keine Orte eingetragen.</p>}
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
            if (n) aendere(n === 1 ? "1 Ort übernommen" : `${n} Orte übernommen`, (stand, { zeit: jetzt }) => setzeOrte(stand, neue, jetzt));
            setzeSucheOffen(false);
            if (n < offene.length) void navigiere("/orte");
          }}
        />
      )}
    </div>
  );
}

/** Schieber über alle Jahre mit Abspielen. */
function Zeitregler({ spanne, jahr, onJahr }: { spanne?: [number, number]; jahr: number; onJahr: (jahr: number) => void }) {
  const [spielt, setzeSpielt] = useState(false);
  const [von, bis] = spanne ?? [jahr, jahr];
  const jetzt = Math.min(Math.max(jahr, von), bis);
  const melde = useRef(onJahr);
  useEffect(() => {
    melde.current = onJahr;
  });
  useEffect(() => {
    if (jetzt !== jahr) melde.current(jetzt);
  }, [jetzt, jahr]);
  const laeuft = spielt && jetzt < bis;
  useEffect(() => {
    if (!laeuft) return;
    const uhr = setTimeout(() => melde.current(jetzt + 1), TAKT);
    return () => clearTimeout(uhr);
  }, [laeuft, jetzt]);
  if (!spanne) return <p className="rounded-xl border bg-card px-4 py-3">Hier ist noch kein Jahr eingetragen.</p>;
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2 sm:gap-4 sm:px-4">
      <Button
        size="icon"
        className="shrink-0 rounded-full"
        aria-label={laeuft ? "Anhalten" : "Abspielen"}
        onClick={() => {
          if (!laeuft && jetzt >= bis) onJahr(von);
          setzeSpielt(!laeuft);
        }}
      >
        {laeuft ? <Pause /> : <Play />}
      </Button>
      <input
        type="range"
        aria-label="Jahr"
        min={von}
        max={bis}
        value={jetzt}
        onChange={(e) => {
          setzeSpielt(false);
          onJahr(Number(e.target.value));
        }}
        className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
      />
      <output className="w-14 shrink-0 text-right font-serif text-2xl font-semibold tabular-nums">{jetzt}</output>
    </div>
  );
}

function Ortsdetails({ ort, onZu, aenderbar }: { ort: Kartenort; onZu: () => void; aenderbar: boolean }) {
  return (
    <section aria-label={ort.name}>
      <div className="flex items-start gap-2 pl-2">
        <h2 className="flex-1 pt-1.5 text-xl leading-snug font-semibold wrap-break-word">{ort.name}</h2>
        <Button variant="ghost" size="icon" aria-label="Zurück zu allen Orten" onClick={onZu}><X /></Button>
      </div>
      {ort.schreibweisen.length > 1 && (
        <p className="px-2 leading-snug text-muted-foreground">auch: {ort.schreibweisen.slice(1).map((s) => s.name).join(" · ")}</p>
      )}
      {aenderbar && (
        <Button asChild variant="ghost" className="px-2 text-primary">
          <Link to={`/orte/${encodeURIComponent(ort.schluessel)}`}>
            <MapPin aria-hidden="true" />
            {verortet(ort) ? "Ort berichtigen" : "Auf die Karte setzen"}
          </Link>
        </Button>
      )}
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
  /** Diese Orte bestimmen den Ausschnitt; er bleibt stehen, während der Zeitregler läuft. */
  rahmen: Kartenort[];
  gewaehlt?: string;
  onWahl: (schluessel: string) => void;
}

function Kartenbild({ orte, rahmen, gewaehlt, onWahl }: BildProps) {
  const feld = useRef<HTMLDivElement>(null);
  const karte = useRef<L.Map>(undefined);
  const punkte = useRef<L.LayerGroup>(undefined);
  const waehle = useRef(onWahl);
  useEffect(() => {
    waehle.current = onWahl;
  });

  useEffect(() => {
    const { karte: k, entferne } = erzeugeKarte(feld.current!);
    punkte.current = L.layerGroup().addTo(k);
    karte.current = k;
    return entferne;
  }, []);

  const sichtbare = useMemo(() => orte.filter(verortet), [orte]);
  const imRahmen = useMemo(() => rahmen.filter(verortet), [rahmen]);
  useEffect(() => {
    if (!imRahmen.length) return;
    // Einzelne weit entfernte Orte sollen nicht den ganzen Erdball zeigen: auf die mittleren neun Zehntel zoomen.
    const mitte = (werte: number[]) => {
      const s = werte.sort((a, b) => a - b);
      const rand = Math.floor(s.length * 0.1);
      return [s[rand]!, s[s.length - 1 - rand]!] as const;
    };
    const [s, n] = mitte(imRahmen.map((o) => o.ort.lat));
    const [w, o] = mitte(imRahmen.map((x) => x.ort.lon));
    karte.current!.fitBounds([[s, w], [n, o]], { padding: [40, 40], maxZoom: 12, animate: false });
  }, [imRahmen]);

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
      });
      punkt.bindTooltip(document.createTextNode(`${o.name} · ${o.eintraege.length}`) as unknown as HTMLElement);
      punkt.on("click", () => waehle.current(o.schluessel));
      punkt.addTo(ebene);
      if (an) punkt.bringToFront();
    }
  }, [sichtbare, gewaehlt]);

  const ziel = sichtbare.find((o) => o.schluessel === gewaehlt)?.ort;
  useEffect(() => {
    if (ziel) karte.current!.setView([ziel.lat, ziel.lon], Math.max(karte.current!.getZoom(), 11));
  }, [ziel]);

  return (
    <div className="isolate h-[52dvh] shrink-0 overflow-hidden rounded-xl border border-baumlinie/50 lg:h-auto lg:min-w-0 lg:flex-1">
      <div ref={feld} role="region" aria-label="Karte; alle Orte stehen auch in der Liste" className="size-full font-sans! text-base!" />
    </div>
  );
}
