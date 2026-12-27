import { ExternalLink, ScanText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Feldliste, Lesefoto } from "@/components/Lesefoto";
import { Vorlesen } from "@/components/Vorlesen";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Fundeintrag } from "@/model/funde";
import { useStand } from "@/stand/kontext";

interface Props {
  schluessel: string;
  /** Der Quelle, zu der das Bild gehört. */
  titel: string;
  link?: string;
}

/** Vorschau eines Eintrags im Kirchenbuch; ein Tipp öffnet ihn groß mit Abschrift. Geladen wird erst, wenn die Stelle in Sicht kommt. */
export function Kirchenbuchbild({ schluessel, titel, link }: Props) {
  const { drive } = useStand();
  // `drive` ist bei jeder Änderung am Stammbaum ein neues Objekt; geladen wird trotzdem nur einmal.
  const [zugang] = useState(drive?.funde);
  const rahmen = useRef<HTMLDivElement>(null);
  const [inSicht, setzeInSicht] = useState(false);
  const [versuch, setzeVersuch] = useState(0);
  const [eintrag, setzeEintrag] = useState<Fundeintrag>();
  const [lage, setzeLage] = useState<"laedt" | "fehlt" | "fehler">("laedt");

  useEffect(() => {
    const waechter = new IntersectionObserver(([e]) => e?.isIntersecting && setzeInSicht(true), { rootMargin: "300px" });
    waechter.observe(rahmen.current!);
    return () => waechter.disconnect();
  }, []);
  useEffect(() => {
    if (!inSicht || !zugang) return;
    let vorbei = false;
    zugang.eintrag(schluessel).then(
      (da) => { if (!vorbei) { setzeEintrag(da); setzeLage("fehlt"); } },
      () => { if (!vorbei) setzeLage("fehler"); },
    );
    return () => void (vorbei = true);
  }, [inSicht, zugang, schluessel, versuch]);

  return (
    <div ref={rahmen} className="mt-1 mb-2">
      {eintrag ? (
        <Dialog>
          <DialogTrigger className="group block w-full cursor-pointer overflow-hidden rounded-lg border-2 border-input bg-card text-left outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring" aria-label={`Eintrag mit Abschrift ansehen: ${titel}`}>
            <img src={eintrag.bild} alt="" className="h-40 w-full object-cover object-left-top" />
            <span className="flex min-h-11 items-center gap-2 border-t px-3 py-2 font-medium text-primary group-hover:bg-accent"><ScanText aria-hidden="true" className="size-5 shrink-0" />Eintrag mit Abschrift ansehen</span>
          </DialogTrigger>
          <Eintragsfenster eintrag={eintrag} titel={titel} link={link} />
        </Dialog>
      ) : lage === "laedt" ? (
        <p className="flex h-[calc(10rem+2.75rem)] items-center justify-center rounded-lg border-2 border-dashed text-muted-foreground">Bild wird geladen …</p>
      ) : (
        <div className="rounded-lg border-2 border-dashed p-3">
          <p>{lage === "fehler" ? "Das Bild dazu ist gerade nicht erreichbar." : "Das Bild dazu liegt nicht mehr in Google Drive. Lies die Datei mit den Funden noch einmal ein, dann ist es wieder da."}</p>
          {lage === "fehler" && <Button variant="outline" className="mt-2" onClick={() => { setzeLage("laedt"); setzeVersuch(versuch + 1); }}>Noch einmal versuchen</Button>}
        </div>
      )}
    </div>
  );
}

function Eintragsfenster({ eintrag: { bild, widerspruch, lesung }, titel, link }: { eintrag: Fundeintrag } & Pick<Props, "titel" | "link">) {
  const [auswahl, setzeAuswahl] = useState<number>();
  const waehle = (stelle: number | undefined) => setzeAuswahl((alt) => (alt === stelle ? undefined : stelle));
  const felder = lesung.felder ?? [];
  const unsicher = [lesung.text, ...felder.map((f) => f.text)].some((t) => t?.includes("[?]"));
  return (
    <DialogContent className="content-start sm:max-w-6xl max-sm:p-4">
      <div className="min-w-0">
        <DialogTitle className="wrap-break-word">{lesung.titel ?? titel}</DialogTitle>
        <DialogDescription className="mt-1">Eintrag im Kirchenbuch mit Abschrift</DialogDescription>
        {widerspruch && (
          <div className="mt-4 rounded-lg border-2 border-destructive px-4 py-3 text-lg">
            <p className="font-semibold text-destructive">Das weicht ab</p>
            <p className="wrap-break-word">{widerspruch}</p>
          </div>
        )}
        <div className="mt-2 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
          <Lesefoto adresse={bild} felder={felder} auswahl={auswahl} onAuswahl={waehle} className="sticky -top-6 z-10 min-w-0 rounded-b-lg bg-background pt-2 pb-2 max-sm:-top-4 [@media(height<40rem)]:max-lg:static" />
          {/* Mit der Tastatur Angesprungenes darf nicht unter dem stehenden Foto landen. */}
          <div className="min-w-0 lg:pt-2 max-lg:[&_button]:scroll-mt-[calc(35dvh+5rem)]">
            <h3 className="font-serif text-2xl font-semibold">In heutigem Deutsch</h3>
            <div className="mt-2 font-serif text-xl leading-relaxed whitespace-pre-line wrap-break-word">
              <Vorlesen text={lesung.text!} />
              <p>{lesung.text}</p>
            </div>
            {lesung.hinweis && <p className="mt-4 rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2 whitespace-pre-line">{lesung.hinweis}</p>}
            {felder.length > 0 && (
              <>
                <h3 className="mt-6 font-serif text-2xl font-semibold">Was wo steht</h3>
                <p className="mt-1">Tippe auf eine Zeile, dann zeigt das Bild die Stelle.{unsicher && " Bei [?] ist die Schrift nicht sicher zu lesen."}</p>
                <Feldliste felder={felder} auswahl={auswahl} onAuswahl={waehle} />
              </>
            )}
            {link && (
              <a href={link} target="_blank" rel="noreferrer" aria-label="Im Kirchenbuch ansehen, neues Fenster" className="mt-4 inline-flex min-h-11 items-center gap-2 font-medium text-primary underline underline-offset-4">
                <ExternalLink aria-hidden="true" className="size-5 shrink-0" />Im Kirchenbuch ansehen
              </a>
            )}
          </div>
        </div>
      </div>
    </DialogContent>
  );
}
