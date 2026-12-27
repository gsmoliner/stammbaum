import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Familientisch } from "@/components/Familientisch";
import { Schaubildkopf, Zahlwahl } from "@/components/Schaubildkopf";
import { Zeitregler } from "@/components/Zeitregler";
import { schaubildadresse } from "@/lib/schaubilder";
import { useSchmal } from "@/lib/schmal";
import { berechneKreis, deckeTafel, EINHEIT } from "@/model/familientisch";
import type { Person } from "@/model/typen";
import { verwandtschaft } from "@/model/verwandtschaft";
import { useBaumsicht } from "@/lib/baumsicht";
import { useGemerkt } from "@/stand/weg";

/** Millisekunden je Jahr beim Abspielen; das Umrücken der Stühle braucht 700. */
const TAKT = 1100;
/** Schmäler steht die Tafel hochkant. */
const QUER_AB = 860;

/** Wer in einem Jahr gelebt hat, an einer gemeinsamen Tafel. */
export function Familientafel({ person, jahr, onJahr }: { person: Person; jahr: number; onJahr: (jahr: number) => void }) {
  const baum = useBaumsicht();
  const schmal = useSchmal();
  const navigiere = useNavigate();
  const feld = useRef<HTMLDivElement>(null);
  const [breite, setzeBreite] = useState(0);
  useEffect(() => {
    const waechter = new ResizeObserver(([e]) => {
      // Gerechnet wird in rem, damit die Tafel mit der eingestellten Schriftgröße wächst.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / EINHEIT;
      setzeBreite(Math.floor(e!.contentRect.width / rem));
    });
    waechter.observe(feld.current!);
    return () => waechter.disconnect();
  }, []);
  const [plaetze, setzePlaetze] = useGemerkt("plaetze", schmal ? 16 : 24);
  const kreis = useMemo(() => berechneKreis(baum, person), [baum, person]);
  const { von, bis } = kreis.jahre;
  const gezeigt = Math.min(Math.max(jahr, von), bis);
  const tafel = useMemo(() => deckeTafel(baum, kreis, gezeigt, plaetze), [baum, kreis, gezeigt, plaetze]);
  const namen = useMemo(
    () => new Map(tafel.gaeste.map(({ person: p }) => [p.id, p.id === person.id ? "" : (verwandtschaft(baum, person, p)?.name ?? "")])),
    [baum, person, tafel],
  );
  const satz = [
    "Die nächsten Verwandten, die laut Stammbaum damals lebten, mit ihrem Alter.",
    tafel.ohnePlatz > 0 && (tafel.ohnePlatz === 1 ? "1 weitere Person hat keinen Platz mehr." : `${tafel.ohnePlatz} weitere haben keinen Platz mehr.`),
    tafel.ungewiss > 0 && `Bei ${tafel.ungewiss} ist nicht bekannt, ob sie noch lebten.`,
  ].filter(Boolean).join(" ");
  const waehle = (p: Person) => void navigiere(schaubildadresse(p.id, "tisch"));
  const zahl = { name: "Plätze", kurz: "Pl.", wahl: [8, 12, 16, 24, 32], wert: plaetze, onWert: setzePlaetze };
  return (
    <div className="flex flex-col gap-3 p-3 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:p-5 print:h-auto">
      <Schaubildkopf person={person} art="tisch" titel="Familientisch" zahl={zahl} />
      <div className="sticky top-0 z-10 -mx-1 bg-background px-1 py-1 print:hidden">
        <Zeitregler name="Jahr" von={von} bis={bis} wert={gezeigt} onWert={onJahr} takt={TAKT} />
      </div>
      {/* Am Computer rollt nur der Inhalt: Ein Rollbalken an der ganzen Seite verschöbe die Knöpfe darüber. */}
      <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto print:overflow-visible">
        <div ref={feld} className="shrink-0 druckflaeche relative overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche">
          {breite > 0 && <Familientisch tafel={tafel} jahr={gezeigt} mitte={person} breite={breite} hochkant={breite < QUER_AB} wie={(p) => namen.get(p.id) ?? ""} onWahl={waehle} />}
        </div>
        <div className="flex items-center gap-x-4 gap-y-2 max-sm:flex-wrap">
          <p className="mr-auto text-lg">{satz}</p>
          {schmal && <Zahlwahl {...zahl} />}
        </div>
        <p className="text-muted-foreground">
          Wer nebeneinander dieselbe Farbe unter dem Stuhl hat, gehört zu einer Familie. Kleine Stühle sind Kinder, ein gestrichelter Stuhl steht für jemanden, der in diesem Jahr gestorben ist.
        </p>
      </div>
    </div>
  );
}
