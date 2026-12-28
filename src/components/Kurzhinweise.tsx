import { Lightbulb, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { hinweiseGesehen, useKurzhinweise } from "@/lib/ersteschritte";
import { hinweisErledigt } from "@/lib/hinweis";
import { useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";

type Ansicht = "baum" | "familie" | "person";

/** Je Seite höchstens drei, damit man sie wirklich liest. */
const TEXTE: Record<Ansicht, { pc: string[]; handy: string[] }> = {
  baum: {
    pc: [
      "Klick auf eine Person: Rechts steht mehr über sie, und mit den „+“ rundherum trägst du Verwandte ein.",
      "Mit gedrückter Maustaste verschiebst du den Stammbaum, mit dem Mausrad wird er größer oder kleiner.",
      "Oben links stellst du ein, wie viel du siehst: „Familie“, „Verwandte“ oder „Alle“.",
    ],
    handy: [
      "Tipp auf eine Person: Unten steht mehr über sie, und mit den „+“ rundherum trägst du Verwandte ein.",
      "Mit einem Finger verschiebst du den Stammbaum, mit zwei Fingern wird er größer oder kleiner.",
    ],
  },
  familie: {
    pc: ["Klick auf jemanden, und er oder sie rückt in die Mitte.", "Über die gestrichelten Felder trägst du Fehlende ein.", "Oben links stellst du ein, wie viel du siehst: „Familie“, „Verwandte“ oder „Alle“."],
    handy: ["Tipp auf jemanden, und er oder sie rückt in die Mitte.", "Über die gestrichelten Felder trägst du Fehlende ein.", "Oben stellst du ein, wie viel du siehst: „Familie“, „Verwandte“ oder „Alle“."],
  },
  person: {
    pc: [
      "„Bearbeiten“ oben rechts: Dort trägst du Daten, Orte, spätere Namen und die Lebensgeschichte ein.",
      "Fotos und Dokumente legst du direkt auf dieser Seite dazu.",
      "Vertippt? „Rückgängig“ steht nach jeder Änderung oben, und Gelöschtes liegt 30 Tage im Papierkorb.",
    ],
    handy: [
      "„Bearbeiten“: Dort trägst du Daten, Orte, spätere Namen und die Lebensgeschichte ein.",
      "Fotos und Dokumente legst du weiter unten auf dieser Seite dazu.",
      "Vertippt? „Rückgängig“ steht nach jeder Änderung oben, und Gelöschtes liegt 30 Tage im Papierkorb.",
    ],
  },
};

/** Beim ersten Öffnen einer Seite in einem neuen Stammbaum, einer nach dem anderen. */
export function Kurzhinweise({ ansicht, einzeilig, className }: { ansicht: Ansicht; einzeilig?: boolean; className?: string }) {
  const ort = ansicht === "person" ? "person" : "baum";
  const zeigen = useKurzhinweise(ort);
  const schmal = useSchmal();
  const [stelle, setzeStelle] = useState(0);
  if (!zeigen) return null;
  const texte = TEXTE[ansicht][schmal ? "handy" : "pc"];
  const letzter = stelle >= texte.length - 1;
  const schliesse = () => {
    hinweiseGesehen(ort);
    // Der Hinweis im Baum sagt dasselbe wie der erste hier.
    if (ansicht !== "person") hinweisErledigt();
  };
  const knopf = <Button variant={letzter ? "default" : "outline"} className={cn(einzeilig && "schlank:h-9")} onClick={() => (letzter ? schliesse() : setzeStelle(stelle + 1))}>{letzter ? "Verstanden" : "Nächster Hinweis"}</Button>;
  if (einzeilig) {
    return (
      <section aria-label="Kurzer Hinweis" data-dicht="" className={cn("flex items-center gap-3 rounded-xl border-2 border-primary bg-card py-1 pr-1 pl-3 print:hidden", className)}>
        <Lightbulb aria-hidden="true" className="size-6 shrink-0 text-primary" />
        <p aria-live="polite" className="min-w-0 flex-1 leading-snug">{texte[stelle]}</p>
        <span className="shrink-0 text-muted-foreground">{stelle + 1} von {texte.length}</span>
        {knopf}
        <Button variant="ghost" size="icon" className="shrink-0 schlank:h-9" aria-label="Hinweise schließen" onClick={schliesse}><X aria-hidden="true" /></Button>
      </section>
    );
  }
  return (
    <section aria-label="Kurzer Hinweis" className={cn("rounded-xl border-2 border-primary bg-card p-3 pl-4 shadow-md print:hidden", className)}>
      <div className="flex items-start gap-3">
        <Lightbulb aria-hidden="true" className="mt-2.5 size-6 shrink-0 text-primary" />
        <p aria-live="polite" className="min-w-0 flex-1 self-center leading-snug">{texte[stelle]}</p>
        <Button variant="ghost" size="icon" className="shrink-0" aria-label="Hinweise schließen" onClick={schliesse}><X aria-hidden="true" /></Button>
      </div>
      <div className="mt-1 flex items-center justify-between gap-3 pl-9">
        <span className="text-muted-foreground">{stelle + 1} von {texte.length}</span>
        {knopf}
      </div>
    </section>
  );
}
