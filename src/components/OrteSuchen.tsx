import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { gegend, sucheOrt, type Fund } from "@/lib/ortssuche";
import type { Kartenort } from "@/model/orte";
import type { Ort } from "@/model/typen";

interface Ergebnis {
  ort: Kartenort;
  fund?: Fund;
  passt: boolean;
}

interface Props {
  offene: Kartenort[];
  onFertig: (orte: Record<string, Ort>) => void;
  onZu: () => void;
}

/** Sucht alle Orte ohne Koordinaten und zeigt die Funde zum Prüfen; übernommen wird erst danach. */
export function OrteSuchen({ offene, onFertig, onZu }: Props) {
  const [ergebnisse, setzeErgebnisse] = useState<Ergebnis[]>([]);
  const [stand, setzeStand] = useState<"bereit" | "sucht" | "fertig">("bereit");
  const [fehler, setzeFehler] = useState("");
  const abbruch = useRef<AbortController>(undefined);
  useEffect(() => () => abbruch.current?.abort(), []);

  const suche = async () => {
    const steuerung = (abbruch.current = new AbortController());
    setzeStand("sucht");
    setzeFehler("");
    const fertige = new Set(ergebnisse.map((e) => e.ort.schluessel));
    const funde = ergebnisse.flatMap((e) => e.fund ?? []);
    // Genaue Angaben mit Land zuerst: Ihre Gegend hilft danach bei Ortsnamen, die es mehrfach gibt.
    const reihe = offene.filter((o) => !fertige.has(o.schluessel)).sort((a, b) => Number(b.name.includes(",")) - Number(a.name.includes(",")));
    try {
      for (const ort of reihe) {
        const fund = await sucheOrt(ort.name, gegend(funde), steuerung.signal);
        if (fund) funde.push(fund);
        setzeErgebnisse((alt) => [...alt, { ort, fund, passt: !!fund }]);
      }
    } catch {
      if (!steuerung.signal.aborted) setzeFehler("Die Ortssuche ist gerade nicht erreichbar. Das bisher Gefundene kannst du schon übernehmen.");
    }
    if (!steuerung.signal.aborted || abbruch.current === steuerung) setzeStand("fertig");
  };

  const gefunden = ergebnisse.filter((e) => e.fund);
  const passend = gefunden.filter((e) => e.passt);
  const fehlende = ergebnisse.filter((e) => !e.fund);
  const minuten = Math.ceil((offene.length * 1.2) / 60);
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Orte auf der Karte finden</DialogTitle>
        <DialogDescription>
          {offene.length === 1 ? "1 Ort hat" : `${offene.length} Orte haben`} noch keinen Platz auf der Karte.
        </DialogDescription>
        {stand === "bereit" && (
          <>
            <p>
              Die App fragt dafür einmalig den freien Kartendienst OpenStreetMap. Übertragen werden nur Ortsnamen, keine
              Namen, Daten oder Hausnummern. Das dauert etwa {minuten === 1 ? "eine Minute" : `${minuten} Minuten`}, lass das Fenster so lange offen.
            </p>
            <Button size="lg" className="justify-self-start" onClick={() => void suche()}>Orte suchen</Button>
          </>
        )}
        {stand === "sucht" && (
          <>
            <p role="status">Ort {Math.min(ergebnisse.length + 1, offene.length)} von {offene.length} wird gesucht …</p>
            <progress max={offene.length} value={ergebnisse.length} aria-label="Fortschritt" className="h-3 w-full accent-primary" />
            <Button variant="outline" className="justify-self-start" onClick={() => abbruch.current?.abort()}>Anhalten</Button>
          </>
        )}
        {fehler && <p role="alert" className="font-medium text-destructive">{fehler}</p>}
        {stand === "fertig" && (
          <>
            <p>
              {gefunden.length} von {ergebnisse.length} gefunden. Bitte schau durch, ob alles stimmt, und nimm das Häkchen
              weg, wo der Fund nicht passt. Den Rest ordnest du danach selbst zu.
            </p>
            {fehlende.length > 0 && (
              <section>
                <h3 className="text-xl font-semibold">Nicht gefunden ({fehlende.length})</h3>
                <ul className="mt-1 list-disc pl-6">
                  {fehlende.map(({ ort }) => <li key={ort.schluessel}>{ort.name}</li>)}
                </ul>
              </section>
            )}
            {gefunden.length > 0 && <h3 className="text-xl font-semibold">Gefunden ({gefunden.length})</h3>}
            <ul className="divide-y rounded-xl border bg-card px-3 empty:hidden">
              {gefunden.map(({ ort, fund, passt }) => (
                <li key={ort.schluessel}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                    <input
                      type="checkbox"
                      checked={passt}
                      className="size-6 shrink-0 accent-primary"
                      onChange={() => setzeErgebnisse((alt) => alt.map((e) => (e.ort.schluessel === ort.schluessel ? { ...e, passt: !passt } : e)))}
                    />
                    <span className="min-w-0 leading-snug">
                      <span className="block font-semibold">{ort.name}</span>
                      <span className="block text-muted-foreground">{fund!.anzeige}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="sticky -bottom-6 -mx-1 flex flex-wrap gap-2 bg-background px-1 py-3">
              <Button
                size="lg"
                onClick={() =>
                  onFertig(Object.fromEntries(passend.map(({ ort, fund }) => [ort.schluessel, { name: ort.name, lat: fund!.lat, lon: fund!.lon, quelle: "nominatim" }])))
                }
              >
                {!passend.length ? "Weiter zum Zuordnen" : passend.length === 1 ? "1 Ort übernehmen" : `${passend.length} Orte übernehmen`}
              </Button>
              {ergebnisse.length < offene.length && <Button size="lg" variant="outline" onClick={() => void suche()}>Weitersuchen</Button>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
