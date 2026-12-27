import { useMemo } from "react";
import { useNavigate } from "react-router";
import { GleichesAlter, Zeichenerklaerung } from "@/components/GleichesAlter";
import { Schaubildkopf } from "@/components/Schaubildkopf";
import { Zeitregler } from "@/components/Zeitregler";
import { Button } from "@/components/ui/button";
import { schaubildadresse } from "@/lib/schaubilder";
import { useSchmal } from "@/lib/schmal";
import { alterHeute, altersatz, berechneGleichesAlter, HOECHSTES } from "@/model/gleichesalter";
import type { Person } from "@/model/typen";
import { useBaumsicht } from "@/lib/baumsicht";
import { useGemerkt } from "@/stand/weg";

/** Millisekunden je Lebensjahr beim Abspielen, langsam genug zum Mitlesen. */
const TAKT = 700;

/** Eine Person und ihre Vorfahren, alle im selben Alter. */
export function ImGleichenAlter({ person, alter, onAlter }: { person: Person; alter: number; onAlter: (alter: number) => void }) {
  const baum = useBaumsicht();
  const schmal = useSchmal();
  const navigiere = useNavigate();
  const [generationen, setzeGenerationen] = useGemerkt("generationen", schmal ? 2 : 3);
  const bild = useMemo(() => berechneGleichesAlter(baum, person, generationen), [baum, person, generationen]);
  const heute = alterHeute(bild);
  const waehle = (p: Person) => void navigiere(schaubildadresse(p.id, "alter"));
  const zahl = { name: "Generationen", kurz: "Gen.", wahl: [1, 2, 3, 4, 5], wert: generationen, onWert: setzeGenerationen };
  return (
    <div className="flex flex-col gap-3 p-3 max-lg:gap-2 max-lg:pt-2 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:p-5 flach:gap-2 flach:p-3 print:h-auto">
      <Schaubildkopf person={person} art="alter" titel="Vorfahren im gleichen Alter" zahl={zahl} />
      {/* Bleibt beim Rollen oben, sonst sähe man beim Schieben die unteren Karten nicht. */}
      <div className="sticky top-(--kopfzeile) lg:top-0 z-10 -mx-1 bg-background px-1 py-1 print:hidden">
        <Zeitregler name="Alter" von={0} bis={HOECHSTES} wert={alter} onWert={onAlter} takt={TAKT} einheit="Jahre" />
      </div>
      {/* Am Computer rollt nur der Inhalt: Ein Rollbalken an der ganzen Seite verschöbe die Knöpfe darüber. */}
      <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto print:overflow-visible">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="mr-auto text-lg">{altersatz(bild, alter)}</p>
          {heute !== undefined && heute <= HOECHSTES && (
            <Button variant="outline" className="border-input bg-card print:hidden" onClick={() => onAlter(heute)}>Alter heute: {heute}</Button>
          )}
        </div>
        <GleichesAlter bild={bild} alter={alter} onWahl={waehle} />
        <Zeichenerklaerung />
        {bild.ohneJahr > 0 && (
          <p className="text-muted-foreground">{bild.ohneJahr === 1 ? "1 Person fehlt" : `${bild.ohneJahr} Personen fehlen`} hier, weil das Geburtsjahr nicht bekannt ist.</p>
        )}
      </div>
    </div>
  );
}
