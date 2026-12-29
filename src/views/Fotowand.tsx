import { useMemo, useState, useSyncExternalStore } from "react";
import { Link } from "react-router";
import { FotoDialog } from "@/components/FotoDialog";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { fotowand, type Wandfoto } from "@/model/fotowand";
import { hofadresse } from "@/model/hoefe";
import { useFoto, useStand } from "@/stand/kontext";

const KACHEL = "block w-full cursor-pointer overflow-hidden rounded-lg border bg-card text-left shadow-sm outline-none hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring";

/** Alle Fotos auf einer Seite. Ein Klick zeigt das Bild groß, von dort geht es zu den Personen oder zum Hof. */
export function Fotowand() {
  const { baum, fotos, gast } = useStand();
  const [offen, setzeOffen] = useState<string>();
  const anzahlBilder = useSyncExternalStore(fotos.beobachte, () => fotos.alle().length);
  const alle = useMemo(() => fotowand(baum), [baum]);
  // Kommen Bilder erst nach dem Öffnen an, zählt ihre Zahl als Auslöser.
  const wand = useMemo(() => (anzahlBilder >= 0 ? alle.filter((f) => fotos.hat(f.medium.id)) : []), [alle, fotos, anzahlBilder]);
  const gewaehlt = wand.find((f) => f.medium.id === offen);
  const fehlen = alle.length - wand.length;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Fotowand</h1>
      <p className="mt-2 text-lg">
        {wand.length === 0 ? "Hier erscheinen alle Fotos der Familie. Noch ist keines da."
          : `${wand.length === 1 ? "1 Foto" : `${wand.length} Fotos`} · Tippe auf ein Bild, um mehr zu erfahren.`}
      </p>
      {wand.length > 0 && (
        <ul aria-label="Fotos" className="mt-6 grid grid-flow-dense grid-cols-2 items-start gap-3 sm:flex sm:flex-wrap sm:gap-4">
          {wand.map((f) => (
            <Kachel key={f.medium.id} foto={f} onWahl={() => setzeOffen(f.medium.id)} />
          ))}
          {/* Füllt die letzte Reihe, sonst zöge sich ein einzelnes Bild über die ganze Breite. */}
          <li aria-hidden="true" className="h-0 grow-[1000] max-sm:hidden" />
        </ul>
      )}
      {!gast && (fehlen > 0 || wand.length === 0) && (
        <div className="mt-6">
          {fehlen > 0 && <p className="mb-3">{fehlen === 1 ? "Bei 1 Foto fehlt noch das Bild." : `Bei ${fehlen} Fotos fehlt noch das Bild.`}</p>}
          <Button asChild variant="outline" className="border-input bg-card"><Link to="/fotos">Fotos hinzufügen</Link></Button>
        </div>
      )}
      {gewaehlt && (gewaehlt.personen.length || gewaehlt.hof ? <Auswahl foto={gewaehlt} onZu={() => setzeOffen(undefined)} /> : <FotoDialog medienId={gewaehlt.medium.id} onZu={() => setzeOffen(undefined)} />)}
    </div>
  );
}

function namen(personen: Wandfoto["personen"]): string {
  if (!personen.length) return "Noch niemandem zugeordnet";
  const [erste, zweite] = personen.map(kurzName);
  if (personen.length <= 2) return [erste, zweite].filter(Boolean).join(" und ");
  return `${erste}, ${zweite} und ${personen.length - 2} weitere`;
}

function Kachel({ foto: { medium, personen, hof }, onWahl }: { foto: Wandfoto; onWahl: () => void }) {
  const adresse = useFoto(medium.id);
  // Am Handy zwei Bilder nebeneinander, Querformate über die ganze Breite: Sonst wären Gruppen am Rand abgeschnitten.
  const [quer, setzeQuer] = useState(false);
  return (
    <li className={cn("min-w-0 sm:max-w-full sm:min-w-28 sm:grow", quer && "col-span-2")}>
      <button type="button" onClick={onWahl} className={KACHEL}>
      <img
        src={adresse}
        alt=""
        onLoad={(e) => setzeQuer(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 1.15)}
        className={cn("w-full bg-muted object-cover object-[50%_25%] sm:aspect-auto sm:h-60", quer ? "aspect-3/2" : "aspect-4/5")}
      />
      {/* Die Breite gibt das Bild vor, nicht der Text. */}
      <span className="block w-0 min-w-full px-3 py-2 leading-snug wrap-break-word">
        <span className="block font-serif font-semibold">{hof ? `Hof ${hof}` : namen(personen)}</span>
        {medium.titel && <span className="block text-muted-foreground">{medium.titel}</span>}
      </span>
      </button>
    </li>
  );
}

function Auswahl({ foto: { medium, personen, hof }, onZu }: { foto: Wandfoto; onZu: () => void }) {
  const adresse = useFoto(medium.id);
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="pr-10 wrap-break-word">{medium.titel ?? (hof ? `Hof ${hof}` : personen.length === 1 ? kurzName(personen[0]!) : "Zu wem möchtest du?")}</DialogTitle>
        <DialogDescription>{hof ? "Ein Foto vom Hof." : personen.length === 1 ? "1 Person ist auf diesem Foto." : `${personen.length} Personen sind auf diesem Foto.`}</DialogDescription>
        <img src={adresse} alt="" className="mx-auto max-h-[45dvh] rounded-lg object-contain" />
        {hof
          ? <Button asChild variant="outline"><Link to={hofadresse(hof)}>Zum Hof {hof}</Link></Button>
          : <ul className="-mx-2">{personen.map((p) => <li key={p.id}><PersonenZeile person={p} /></li>)}</ul>}
      </DialogContent>
    </Dialog>
  );
}
