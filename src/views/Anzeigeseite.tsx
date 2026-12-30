import { Elternwahl } from "@/components/Elternwahl";
import { Kasten } from "@/components/Kasten";
import { stelleAnzeigeEin, useAnzeige, type Farben, type Groesse } from "@/lib/anzeige";
import { cn } from "@/lib/utils";

const FARBEN: { wert: Farben; name: string; text: string }[] = [
  { wert: "hell", name: "Hell", text: "Die gewohnten Farben." },
  { wert: "warm", name: "Warm", text: "Wie altes Papier, angenehm am Abend." },
  { wert: "wald", name: "Wald", text: "Helles Grün und Holz." },
  { wert: "alpenblau", name: "Alpenblau", text: "Kühles Blau und Schneeweiß." },
  { wert: "weinrot", name: "Weinrot", text: "Creme und Bordeaux wie ein Familienalbum." },
  { wert: "lavendel", name: "Lavendel", text: "Zartes Violett und Grau." },
  { wert: "foto", name: "Altes Foto", text: "Sepia, auch für die Fotos im Baum. Die Fotos selbst ändern sich nicht." },
  { wert: "dunkel", name: "Dunkel", text: "Helle Schrift auf dunklem Grund." },
  { wert: "nacht", name: "Nacht", text: "Dunkelblau und Gold, sanfter als Dunkel." },
  { wert: "kontrast", name: "Hoher Kontrast", text: "Schwarz auf Weiß mit kräftigen Rändern." },
  { wert: "geraet", name: "Wie mein Gerät", text: "Hell oder Dunkel, wie bei Handy oder Computer eingestellt." },
];
const GROESSEN: { wert: Groesse; name: string; schrift: string }[] = [
  // Die Proben sind nie kleiner als die gerade eingestellte Schrift.
  { wert: "kompakt", name: "Kompakt", schrift: "text-[max(16px,min(1rem,18px))]" },
  { wert: "klein", name: "Klein", schrift: "text-[max(16.5px,min(1rem,18px))]" },
  { wert: "mittel", name: "Mittel", schrift: "text-[max(17px,min(1rem,18px))]" },
  { wert: "normal", name: "Normal", schrift: "text-[18px]" },
  { wert: "gross", name: "Groß", schrift: "text-[21.6px]" },
  { wert: "sehrgross", name: "Sehr groß", schrift: "text-[25.2px]" },
];

const karte =
  "flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border-2 border-input p-3 leading-snug has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring";
const punkt = "size-5 shrink-0 accent-primary";

/** Farben und Größe; gilt sofort und nur für dieses Gerät. */
export function Anzeigeseite() {
  const { farben, groesse } = useAnzeige();
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Anzeige</h1>
      <p className="mt-2 text-lg">Gilt sofort und nur auf diesem Gerät. Andere sehen den Stammbaum weiter so, wie sie es eingestellt haben.</p>
      <Kasten titel="Größe">
        <fieldset className="grid gap-2 grid-cols-2 gross:max-sm:grid-cols-1 lg:grid-cols-3">
          <legend className="sr-only">Größe</legend>
          {GROESSEN.map(({ wert, name, schrift }) => (
            <label key={wert} className={karte}>
              <input type="radio" name="groesse" className={punkt} checked={groesse === wert} onChange={() => stelleAnzeigeEin({ groesse: wert })} />
              <span className={cn("font-semibold", schrift)}>{name}</span>
            </label>
          ))}
        </fieldset>
        <p className="mt-3 text-muted-foreground">Je kleiner, desto mehr passt auf einmal auf den Schirm. Voreingestellt ist am Handy Kompakt, am Computer Mittel und am Tablet Normal.</p>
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
              {wert !== "geraet" && <Vorschau farben={wert} />}
            </label>
          ))}
        </fieldset>
      </Kasten>
      <Kasten titel="Stammbaum">
        <Elternwahl immer />
        <p className="mt-1 text-muted-foreground">Ein: gestrichelte Linien mit Bezeichnung, und hat jemand zwei Elternpaare, stehen beide im Baum. Aus: Dort steht nur das Elternpaar, das für den Baum gewählt ist. Auf der Seite der Person bleibt die Angabe immer sichtbar.</p>
      </Kasten>
    </div>
  );
}

/** Ein kleiner Stammbaum in den Farben des Profils: zwei Eltern, ein Kind, ein Knopf. */
function Vorschau({ farben }: { farben: Farben }) {
  return (
    <span aria-hidden="true" data-farben={farben} className="flex h-16 w-24 shrink-0 overflow-hidden rounded-md border-2 bg-baumflaeche">
      <span className="flex w-4 flex-col items-center gap-1 bg-leiste pt-1.5">
        <span className="h-1 w-2.5 rounded-full bg-primary" />
        <span className="h-1 w-2.5 rounded-full bg-foreground" />
        <span className="h-1 w-2.5 rounded-full bg-foreground" />
      </span>
      <span className="flex flex-1 flex-col items-center justify-center">
        <span className="flex gap-1.5">
          <span className="h-4 w-7 rounded-sm border-2 border-mann-rand bg-mann" />
          <span className="h-4 w-7 rounded-sm border-2 border-frau-rand bg-frau" />
        </span>
        <span className="h-2 w-0.5 bg-baumlinie" />
        <span className="h-4 w-9 rounded-sm bg-primary" />
      </span>
    </span>
  );
}
