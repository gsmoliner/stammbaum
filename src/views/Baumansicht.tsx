import type { ZoomTransform } from "d3";
import { Expand, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { Details, Ergaenzen, Kaestchen, Linien, Legende, Paare, Randknoepfe, Zoomleiste } from "@/components/Baumteile";
import { NichtGefunden } from "@/components/NichtGefunden";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Richtungswahl } from "@/components/Richtungswahl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useGleiten } from "@/lib/gleiten";
import { druckmass, useAusschnitt } from "@/lib/ausschnitt";
import { useRichtung } from "@/lib/richtung";
import { useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { berechneBaum, KASTEN } from "@/model/baumlayout";
import type { Richtung } from "@/model/richtung";
import { elternseiten } from "@/model/seiten";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel, useWeg } from "@/stand/weg";
import { Familienansicht } from "@/views/Familienansicht";

export function Baumansicht() {
  const { id } = useParams();
  const { baum } = useStand();
  const schmal = useSchmal();
  const richtung = useRichtung();
  const gross = useSearchParams()[0].has("gross");
  const [mitten, setzeMitten] = useState<{ jetzt?: string; vorige?: string }>({});
  if (!Object.keys(baum.personen).length) return <Navigate to="/" replace />;
  const mitteId = id ?? startpersonId(baum) ?? "";
  if (mitten.jetzt !== mitteId) setzeMitten({ jetzt: mitteId, vorige: mitten.jetzt });
  const mitte = baum.personen[mitteId];
  if (!mitte) return <NichtGefunden />;
  // key: Mit einer neuen Mitte beginnt die Ansicht frisch, samt Ausschnitt und Auswahl.
  if (schmal && !gross) return <Familienansicht key={mitteId} person={mitte} vorigeId={mitten.vorige} />;
  return <Baum key={`${mitteId} ${schmal} ${richtung}`} richtung={richtung} mitteId={mitteId} vollbild={schmal} />;
}

/** `vollbild`: am Handy, dort liegt der Baum über der ganzen Oberfläche. */
function Baum({ mitteId, richtung, vollbild }: { mitteId: string; richtung: Richtung; vollbild: boolean }) {
  const { baum, gast } = useStand();
  const navigiere = useNavigate();
  const { halte, stelle } = useWeg();
  const mitte = baum.personen[mitteId]!;
  const [mitPartnern, setzeMitPartnern] = useGemerkt("partner", true);
  const gemerkt = useMerkzettel<ZoomTransform>(`ausschnitt ${richtung}`);
  const [gewaehltId, setzeGewaehltId] = useGemerkt<string | undefined>("gewaehlt", vollbild ? undefined : mitteId);
  const [neu, setzeNeu] = useState<Bezug>();
  const bild = useMemo(() => berechneBaum(baum, mitteId, { mitPartnern, nurLesen: !!gast, richtung }), [baum, mitteId, mitPartnern, gast, richtung]);
  const seiten = useMemo(() => elternseiten(baum, mitteId), [baum, mitteId]);
  const { flaeche, ebene, passeEin, vergroessere, zeige } = useAusschnitt(bild, vollbild ? { gemerkt, startgroesse: 0.5, rand: 16, unten: 16 } : { gemerkt });
  useGleiten(bild, mitteId, flaeche, ebene);
  const gewaehlt = gewaehltId ? baum.personen[gewaehltId] : undefined;

  // Kam man von der Familienansicht, dorthin zurück statt einen neuen Schritt anzulegen.
  const zurFamilie = () =>
    halte[stelle - 1]?.pfad === `/baum/${mitteId}` ? void navigiere(-1) : void navigiere(`/baum/${mitteId}`, { replace: true });

  return (
    <div className={vollbild ? "fixed inset-0 z-30 flex flex-col [--details-unten:0px]" : "flex h-[calc(100dvh-3.5rem-1px)]"}>
      <div className={cn("flex min-w-0 flex-1 flex-col", !vollbild && "gap-3 p-5 max-xl:gap-2 max-xl:p-4")}>
        <div className={cn("flex flex-wrap items-center gap-x-6 gap-y-1 max-xl:gap-x-3", vollbild && "sr-only")}>
          <h1 className="text-2xl font-semibold 2xl:text-3xl">Stammbaum von {kurzName(mitte)}</h1>
          {!vollbild && (
            <>
              <Button variant="outline" className="ml-auto border-input bg-card print:hidden" onClick={() => window.print()}>
                <Printer aria-hidden="true" />Drucken
              </Button>
              <Button asChild variant="outline" className="border-input print:hidden bg-card">
                <Link to={`/baum/alle?person=${mitteId}`}><Expand aria-hidden="true" />Ganzer Stammbaum</Link>
              </Button>
              <Richtungswahl beschriftung="max-xl:sr-only" />
              <div className="flex min-h-11 items-center gap-2 print:hidden">
                <Switch id="partner" checked={mitPartnern} onCheckedChange={setzeMitPartnern} />
                <Label htmlFor="partner" className="flex min-h-11 items-center text-base">Partner zeigen</Label>
              </div>
            </>
          )}
        </div>

        {!vollbild && <Legende seiten={seiten} bild={bild} baum={baum} />}
        <div
          ref={flaeche}
          role="group"
          aria-label="Stammbaum, mit der Maus oder dem Finger verschiebbar"
          className={cn(
            "druckflaeche relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden bg-baumflaeche active:cursor-grabbing",
            !vollbild && "rounded-xl border border-baumlinie/50",
          )}
          // Der Browser würde beim Weiterspringen mit der Tabulatortaste sonst selbst verschieben.
          onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
        >
          <div ref={ebene} className="druckebene absolute top-0 left-0 origin-top-left" style={druckmass(bild)}>
            <Linien bild={bild} />
            {bild.kaesten.map((k) => (
              <Kaestchen
                key={k.schluessel}
                kasten={k}
                ohneWohnort={vollbild}
                person={baum.personen[k.personId]!}
                seite={seiten.get(k.personId)}
                istMitte={!k.fehlt && k.personId === mitteId}
                gewaehlt={!k.fehlt && k.personId === gewaehltId}
                onKlick={() =>
                  k.fehlt
                    ? setzeNeu({ person: baum.personen[k.personId]!, art: k.fehlt })
                    : setzeGewaehltId(k.personId)
                }
                onFokus={() => zeige(k)}
              />
            ))}
            <Paare bild={bild} onFokus={zeige} />
            {gewaehlt && <Ergaenzen bild={bild} person={gewaehlt} richtung={richtung} mass={KASTEN} onNeu={setzeNeu} />}
          </div>
          {vollbild && <Legende seiten={seiten} bild={bild} baum={baum} className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 flex-col rounded-xl border border-input bg-card/90 px-3 py-2" />}
          {vollbild ? (
            <Randknoepfe vergroessere={vergroessere} passeEin={passeEin} mitPartnern={mitPartnern} onPartner={setzeMitPartnern} onZurueck={zurFamilie} />
          ) : (
            <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />
          )}
        </div>
      </div>

      {gewaehlt && (
        <Details
          person={gewaehlt}
          istMitte={gewaehlt.id === mitteId}
          onNeu={setzeNeu}
          frage={vollbild ? "?gross=1" : undefined}
          onZu={() => setzeGewaehltId(undefined)}
        />
      )}
      {neu && <PersonHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}
