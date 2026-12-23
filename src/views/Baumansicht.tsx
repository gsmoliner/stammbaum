import type { ZoomTransform } from "d3";
import { Expand } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { Details, Kaestchen, Linien, Scheidungszeichen, Zoomleiste } from "@/components/Baumteile";
import { NichtGefunden } from "@/components/NichtGefunden";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useGleiten } from "@/lib/gleiten";
import { useAusschnitt } from "@/lib/ausschnitt";
import { kurzName } from "@/model/abfragen";
import { berechneBaum } from "@/model/baumlayout";
import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel } from "@/stand/weg";

export function Baumansicht() {
  const { id } = useParams();
  const { baum } = useStand();
  if (!Object.keys(baum.personen).length) return <Navigate to="/" replace />;
  const mitteId = id ?? startpersonId(baum) ?? "";
  // key: Mit einer neuen Mitte beginnt die Ansicht frisch, samt Ausschnitt und Auswahl.
  return baum.personen[mitteId] ? <Baum key={mitteId} mitteId={mitteId} /> : <NichtGefunden />;
}

function Baum({ mitteId }: { mitteId: string }) {
  const { baum } = useStand();
  const mitte = baum.personen[mitteId]!;
  const [mitPartnern, setzeMitPartnern] = useGemerkt("partner", true);
  const gemerkt = useMerkzettel<ZoomTransform>("ausschnitt");
  const [gewaehltId, setzeGewaehltId] = useGemerkt<string | undefined>("gewaehlt", () =>
    window.matchMedia("(min-width: 1024px)").matches ? mitteId : undefined,
  );
  const [neu, setzeNeu] = useState<{ person: Person; art: "vater" | "mutter" }>();
  const bild = useMemo(() => berechneBaum(baum, mitteId, { mitPartnern }), [baum, mitteId, mitPartnern]);
  const { flaeche, ebene, passeEin, vergroessere, zeige } = useAusschnitt(bild, { gemerkt });
  useGleiten(bild, mitteId, flaeche, ebene);
  const gewaehlt = gewaehltId ? baum.personen[gewaehltId] : undefined;

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem-1px)] lg:flex-none lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 lg:p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <h1 className="text-xl font-semibold sm:text-3xl">Stammbaum von {kurzName(mitte)}</h1>
          {/* Hunderte Kästchen sind am Handy nicht zu überblicken; dort gibt es „Alle Personen“. */}
          <Button asChild variant="outline" className="ml-auto border-input bg-card max-lg:hidden">
            <Link to={`/baum/alle?person=${mitteId}`}><Expand aria-hidden="true" />Ganzer Stammbaum</Link>
          </Button>
          <div className="flex min-h-11 items-center gap-2">
            <Switch id="partner" checked={mitPartnern} onCheckedChange={setzeMitPartnern} />
            <Label htmlFor="partner" className="flex min-h-11 items-center text-base">Partner zeigen</Label>
          </div>
        </div>

        <div
          ref={flaeche}
          role="group"
          aria-label="Stammbaum, mit der Maus oder dem Finger verschiebbar"
          className="relative h-[calc(100dvh-18rem)] cursor-grab touch-none overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche active:cursor-grabbing lg:h-auto lg:min-h-0 lg:flex-1"
          // Der Browser würde beim Weiterspringen mit der Tabulatortaste sonst selbst verschieben.
          onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
        >
          <div ref={ebene} className="absolute top-0 left-0 origin-top-left">
            <Linien bild={bild} />
            {bild.kaesten.map((k) => (
              <Kaestchen
                key={k.schluessel}
                kasten={k}
                person={baum.personen[k.personId]!}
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
            <Scheidungszeichen bild={bild} />
          </div>
          <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />
        </div>
      </div>

      {gewaehlt && <Details person={gewaehlt} istMitte={gewaehlt.id === mitteId} onZu={() => setzeGewaehltId(undefined)} />}
      {neu && <PersonHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}
