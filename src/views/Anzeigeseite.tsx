import { Kasten } from "@/components/Kasten";
import { stelleAnzeigeEin, useAnzeige, type Farben, type Groesse } from "@/lib/anzeige";
import { cn } from "@/lib/utils";

const FARBEN: { wert: Farben; name: string; text: string }[] = [
  { wert: "hell", name: "Hell", text: "Die gewohnten Farben." },
  { wert: "warm", name: "Warm", text: "Wie altes Papier, angenehm am Abend." },
  { wert: "dunkel", name: "Dunkel", text: "Helle Schrift auf dunklem Grund." },
  { wert: "kontrast", name: "Hoher Kontrast", text: "Schwarz auf Weiß mit kräftigen Rändern." },
  { wert: "geraet", name: "Wie mein Gerät", text: "Richtet sich nach der Einstellung von Handy oder Computer." },
];
const GROESSEN: { wert: Groesse; name: string; schrift: string }[] = [
  { wert: "normal", name: "Normal", schrift: "text-[18px]" },
  { wert: "gross", name: "Groß", schrift: "text-[21.6px]" },
  { wert: "sehrgross", name: "Sehr groß", schrift: "text-[25.2px]" },
];

const karte =
  "flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border-2 p-3 leading-snug has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring";
const punkt = "size-5 shrink-0 accent-primary";

/** Farben und Größe; gilt sofort und nur für dieses Gerät. */
export function Anzeigeseite() {
  const { farben, groesse } = useAnzeige();
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14">
      <h1 className="text-4xl font-semibold">Anzeige</h1>
      <p className="mt-2 text-lg">Gilt sofort und nur auf diesem Gerät. Andere sehen den Stammbaum weiter so, wie sie es eingestellt haben.</p>
      <Kasten titel="Größe">
        <fieldset className="grid gap-2 sm:grid-cols-3">
          <legend className="sr-only">Größe</legend>
          {GROESSEN.map(({ wert, name, schrift }) => (
            <label key={wert} className={karte}>
              <input type="radio" name="groesse" className={punkt} checked={groesse === wert} onChange={() => stelleAnzeigeEin({ groesse: wert })} />
              <span className={cn("font-semibold", schrift)}>{name}</span>
            </label>
          ))}
        </fieldset>
      </Kasten>
      <Kasten titel="Farben">
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">Farben</legend>
          {FARBEN.map(({ wert, name, text }) => (
            <label key={wert} className={karte}>
              <input type="radio" name="farben" className={punkt} checked={farben === wert} onChange={() => stelleAnzeigeEin({ farben: wert })} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{name}</span>
                <span className="block">{text}</span>
              </span>
              {wert !== "geraet" && (
                <span aria-hidden="true" data-farben={wert} className="flex size-11 shrink-0 items-end justify-center gap-1 rounded-md border-2 bg-background p-1">
                  <span className="h-6 w-2.5 rounded-sm bg-primary" />
                  <span className="h-4 w-2.5 rounded-sm bg-foreground" />
                </span>
              )}
            </label>
          ))}
        </fieldset>
      </Kasten>
    </div>
  );
}
