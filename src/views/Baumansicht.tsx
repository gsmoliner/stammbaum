import type { ZoomTransform } from "d3";
import { Printer } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { Anfangshinweis, Details, Elternschilder, Ergaenzen, Kaestchen, Klappknoepfe, KNOPFREIHE, Linien, Legende, Paare, Pfeile, WeitereVorfahren, Zoomknoepfe, Zoomleiste } from "@/components/Baumteile";
import { Baumkopf, Baumleiste, Baumsuche, BESCHRIFTUNG, LEISTENKNOPF, VOLLBILD } from "@/components/Baumkopf";
import { Elternwahl } from "@/components/Elternwahl";
import { VorschlagDialog } from "@/components/Lueckenvorschlag";
import { ImBaumHinzufuegen } from "@/components/ImBaumHinzufuegen";
import { NichtGefunden } from "@/components/NichtGefunden";
import type { Bezug } from "@/components/PersonHinzufuegen";
import { Partnerwahl } from "@/components/Partnerwahl";
import { Richtungswahl } from "@/components/Richtungswahl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useBaumform } from "@/lib/baumansicht";
import { PC } from "@/lib/baumrahmen";
import { useBaumsicht } from "@/lib/baumsicht";
import { letzterBaumreiter } from "@/lib/baumreiter";
import { useGleiten } from "@/lib/gleiten";
import { useUebereinander } from "@/lib/geraeteschalter";
import { hinweisErledigt } from "@/lib/hinweis";
import { druckmass, useAusschnitt } from "@/lib/ausschnitt";
import { useLueckenvorschlaege } from "@/lib/lueckenvorschlaege";
import { useRichtung } from "@/lib/richtung";
import { useFlach, useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { berechneBaum, KASTEN } from "@/model/baumlayout";
import type { Elternrolle } from "@/model/funde";
import { klappschluessel } from "@/model/geschwister";
import type { Richtung } from "@/model/richtung";
import { elternseiten } from "@/model/seiten";
import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel } from "@/stand/weg";
import { Familienansicht } from "@/views/Familienansicht";

export function Baumansicht() {
  const { id } = useParams();
  const { baum, gast, mitbauen } = useStand();
  const schmal = useSchmal();
  const richtung = useRichtung();
  const form = useBaumform();
  const gross = useSearchParams()[0].has("gross");
  const [mitten, setzeMitten] = useState<{ jetzt?: string; vorige?: string }>({});
  if (!Object.keys(baum.personen).length) return <Navigate to="/" replace />;
  if (!id && !gross && letzterBaumreiter() === "ganz") return <Navigate to="/baum/alle" replace />;
  const mitteId = id ?? startpersonId(baum) ?? "";
  if (!id && !gross && schmal && letzterBaumreiter() === "baum") return <Navigate to={`/baum/${mitteId}?gross=1`} replace />;
  if (mitten.jetzt !== mitteId) setzeMitten({ jetzt: mitteId, vorige: mitten.jetzt });
  const mitte = baum.personen[mitteId];
  if (!mitte) return <NichtGefunden />;
  // Wer noch nicht übernommen ist, hat beim Eigentümer keinen eigenen Stammbaum, nur einen Platz zum Durchsehen.
  const wartet = !gast && mitbauen?.eigene.get(mitteId);
  if (wartet) return <Navigate to={`/mitbau/${wartet}`} replace />;
  // key: Mit einer neuen Mitte beginnt die Ansicht frisch, samt Ausschnitt und Auswahl.
  if (!gross && (schmal || form === "familie")) return <Familienansicht key={mitteId} person={mitte} vorigeId={mitten.vorige} />;
  return <Baum key={`${mitteId} ${schmal} ${richtung}`} richtung={richtung} mitteId={mitteId} vollbild={schmal} />;
}

/** Bei wenig Höhe beginnt der Baum kleiner, damit er oben nicht abgeschnitten ist; darunter wären die Namen nicht mehr zu lesen. */
const FLACHER_BAUM = { startgroesse: 0.58, rand: 8, unten: 28 };

/** `vollbild`: am Handy, dort liegt der Baum über der Oberfläche. */
function Baum({ mitteId, richtung, vollbild }: { mitteId: string; richtung: Richtung; vollbild: boolean }) {
  const { baum, gast, mitbauen } = useStand();
  const eigene = mitbauen?.eigene;
  const sicht = useBaumsicht();
  const flach = useFlach();
  const uebereinander = useUebereinander();
  const navigiere = useNavigate();
  const mitte = baum.personen[mitteId]!;
  const frage = vollbild ? "?gross=1" : "";
  const [partnerAn, setzePartnerAn] = useGemerkt("partner", true);
  // Der Schalter steht nur am PC.
  const mitPartnern = vollbild || partnerAn;
  const gemerkt = useMerkzettel<ZoomTransform>(`ausschnitt ${richtung}${uebereinander ? " übereinander" : ""}`);
  // Ausgewählt ist immer jemand; die Details dazu lassen sich schließen, ohne dass die Auswahl springt.
  const [gewaehltId, setzeGewaehltId] = useGemerkt("gewaehlt", mitteId);
  const [mitDetails, setzeMitDetails] = useGemerkt("details", !vollbild);
  const [neu, setzeNeu] = useState<Bezug>();
  const [pruefe, setzePruefe] = useState<Bezug & { art: Elternrolle }>();
  const vorschlaege = useLueckenvorschlaege();
  const mitVorschlag = useMemo(() => new Set(vorschlaege.keys()), [vorschlaege]);
  const [aufgeklappt, setzeAufgeklappt] = useGemerkt<readonly string[]>("aufgeklappt", []);
  const [klappen, setzeKlappen] = useGemerkt<readonly string[]>("klappen", []);
  const bild = useMemo(
    () => berechneBaum(sicht, mitteId, { mitPartnern, nurLesen: !!gast && !eigene, gast: !!gast, offene: eigene, richtung, uebereinander, aufgeklappt, geschwister: new Set(klappen), mitVorschlag }),
    [sicht, mitteId, mitPartnern, gast, eigene, richtung, uebereinander, aufgeklappt, klappen, mitVorschlag],
  );
  // Über den Rand hinaus Platz, denn „weitere Vorfahren“ steht noch vor dem äußersten Kästchen.
  const { flaeche, ebene, passeEin, vergroessere, zeige, zeigeUeberDetails } = useAusschnitt(bild, vollbild ? { gemerkt, startgroesse: 0.5, rand: 16, oben: 28, unten: KNOPFREIHE + 16 } : { gemerkt, ...(flach && FLACHER_BAUM) });
  // Nach dem Aufklappen rückt die Person in den Blick; muss vor `useGleiten` stehen, das vom neuen Ausschnitt ausgeht.
  const aufgeklappteId = useRef<string>(undefined);
  useLayoutEffect(() => {
    const id = aufgeklappteId.current;
    aufgeklappteId.current = undefined;
    const kasten = bild.kaesten.find((k) => k.personId === id && !k.fehlt);
    if (kasten) zeige(kasten);
  });
  useGleiten(bild, mitteId, flaeche, ebene, aufgeklappt.length + klappen.length);
  const mitPfeilen = bild.kaesten.filter((k) => k.personId !== mitteId);
  const hinzu = mitbauen?.fuelle ?? setzeNeu;
  const zuruecksetzen = () => {
    setzeAufgeklappt([]);
    setzeKlappen([]);
    passeEin();
  };
  const ausgewaehlt = baum.personen[gewaehltId] ?? mitte;
  const seiten = useMemo(() => elternseiten(sicht, ausgewaehlt.id), [sicht, ausgewaehlt.id]);
  const gewaehlt = mitDetails ? ausgewaehlt : undefined;

  // Hier sind nur die nächsten Verwandten zu sehen, darum rückt die gesuchte Person in die Mitte.
  const suche = (p: Person) => (p.id === mitteId ? zuruecksetzen() : void navigiere(`/baum/${p.id}${frage}`));

  return (
    <div className={vollbild ? VOLLBILD : PC.aussen}>
      <div className={cn("flex min-w-0 flex-1 flex-col", !vollbild && PC.spalte)}>
        {vollbild ? (
          <Baumkopf aktiv="baum" person={ausgewaehlt} titel={`Stammbaum von ${kurzName(mitte)}`} onSuche={suche}>
            <Partnerwahl />
            <Richtungswahl />
            <Elternwahl />
            <Legende person={ausgewaehlt} seiten={seiten} bild={bild} baum={baum} pfeile={mitPfeilen} />
          </Baumkopf>
        ) : (
          <Baumleiste
            aktiv="baum"
            person={ausgewaehlt}
            mitte={mitte}
            className={PC.leiste}
            erklaerung={<Legende person={ausgewaehlt} seiten={seiten} bild={bild} baum={baum} pfeile={mitPfeilen} />}
          >
            <Baumsuche ohne={[mitteId]} onWahl={suche} />
            <Partnerwahl leiste />
            <Richtungswahl leiste />
            <Elternwahl leiste />
            <Button variant="outline" className={LEISTENKNOPF} title="Drucken" onClick={() => window.print()}>
              <Printer aria-hidden="true" /><span className={BESCHRIFTUNG}>Drucken</span>
            </Button>
            <div className="flex min-h-11 schlank:min-h-9 items-center gap-2 print:hidden">
              <Switch id="partner" checked={mitPartnern} onCheckedChange={setzePartnerAn} />
              <Label htmlFor="partner" className="flex min-h-11 schlank:min-h-9 items-center text-base">Partner zeigen</Label>
            </div>
          </Baumleiste>
        )}

        <div className={vollbild ? "contents" : PC.bild}>
          <div className={vollbild ? "contents" : "flex min-h-0 flex-1 gap-2"}>
            {flach && <Zoomleiste daneben vergroessere={vergroessere} passeEin={zuruecksetzen} />}
            <div
              ref={flaeche}
              role="group"
              aria-label="Stammbaum, mit der Maus oder dem Finger verschiebbar"
              className={cn(
                "druckflaeche relative min-h-0 min-w-0 flex-1 cursor-grab touch-none overflow-hidden bg-baumflaeche active:cursor-grabbing",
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
                    offen={eigene?.has(k.personId) ? mitbauen!.marke(k.personId) : undefined}
                    seite={seiten.get(k.personId)}
                    gewaehlt={!k.fehlt && k.personId === ausgewaehlt.id}
                    vorschlag={k.fehlt && vorschlaege.get(k.personId)?.[k.fehlt]?.[0]}
                    onKlick={() => {
                      if (eigene?.has(k.personId) && !mitbauen!.weiter && !k.fehlt) return mitbauen!.zeige(k.personId);
                      if (k.fehlt) return (vorschlaege.get(k.personId)?.[k.fehlt] ? setzePruefe : hinzu)({ person: baum.personen[k.personId]!, art: k.fehlt });
                      setzeGewaehltId(k.personId);
                      setzeMitDetails(true);
                      hinweisErledigt();
                      if (vollbild) zeigeUeberDetails(k, KASTEN.hoehe);
                    }}
                    onFokus={() => zeige(k)}
                  />
                ))}
                <Elternschilder linien={bild.linien} />
                <Paare bild={bild} onFokus={zeige} />
                <Pfeile kaesten={mitPfeilen} frage={frage} onFokus={zeige} />
                <Klappknoepfe
                  kaesten={bild.kaesten}
                  onFokus={zeige}
                  onKlappe={(k, was) => {
                    const schluessel = klappschluessel(was, k.personId);
                    aufgeklappteId.current = k.personId;
                    setzeKlappen(klappen.includes(schluessel) ? klappen.filter((s) => s !== schluessel) : [...klappen, schluessel]);
                  }}
                />
                <WeitereVorfahren
                  bild={bild}
                  richtung={richtung}
                  onFokus={zeige}
                  onAufklappen={(k) => {
                    aufgeklappteId.current = k.personId;
                    setzeAufgeklappt([...aufgeklappt, k.personId]);
                  }}
                />
                {gewaehlt && <Ergaenzen bild={bild} person={gewaehlt} richtung={richtung} mass={KASTEN} onNeu={hinzu} />}
              </div>
              {!flach && <Anfangshinweis schmal={vollbild} />}
              {vollbild ? (
                <Zoomknoepfe vergroessere={vergroessere} passeEin={zuruecksetzen} />
              ) : !flach && (
                <Zoomleiste vergroessere={vergroessere} passeEin={zuruecksetzen} />
              )}
            </div>
          </div>
          {flach && <Anfangshinweis flach />}
        </div>
      </div>

      {gewaehlt && (
        <Details
          person={gewaehlt}
          istMitte={gewaehlt.id === mitteId}
          onNeu={hinzu}
          frage={frage}
          onZu={() => setzeMitDetails(false)}
        />
      )}
      {pruefe && <VorschlagDialog person={pruefe.person} rolle={pruefe.art} onZu={() => setzePruefe(undefined)} onSelbst={() => setzeNeu(pruefe)} />}
      {neu && <ImBaumHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}
