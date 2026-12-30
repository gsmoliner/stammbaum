import { ArrowRight, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { blendeAus, hakeAb, useAnfangshilfe } from "@/lib/ersteschritte";
import { cn } from "@/lib/utils";
import { getaneSchritte } from "@/model/anfang";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";

interface Punkt {
  id: string;
  titel: string;
  text: string;
  ziel: string | (() => void);
}

const ZEILE = "flex min-h-11 w-full min-w-0 cursor-pointer flex-col justify-center rounded-md px-2 py-1 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring";

/** Startseite eines neuen Stammbaums: was als Nächstes dran wäre. Vieles hakt sich von selbst ab, alles geht auch von Hand. */
export function ErsteSchritte() {
  const { baum, drive } = useStand();
  const hilfe = useAnfangshilfe(baum);
  const navigiere = useNavigate();
  const [wahl, setzeWahl] = useState(false);
  if (!hilfe || hilfe.ausgeblendet || drive?.geteiltVon) return null;

  const ich = baum.personen[hilfe.ichId ?? ""] ?? baum.personen[startpersonId(baum) ?? ""];
  if (!ich) {
    return (
      <Rahmen titel="Erste Schritte">
        <p className="mt-1 text-lg">Beginne mit dir selbst. Von dort wächst der Stammbaum Schritt für Schritt.</p>
        <Button asChild size="lg" className="mt-3"><Link to="/anfang">Mit dir beginnen<ArrowRight aria-hidden="true" /></Link></Button>
      </Rahmen>
    );
  }

  const punkte: Punkt[] = [
    ...(drive ? [{ id: "google", titel: "In Google Drive sichern", text: "Damit nichts verloren geht und der Stammbaum auch am Handy da ist", ziel: "/einstellungen?bei=drive" }] : []),
    { id: "eltern", titel: "Eltern eintragen", text: "Ein Name genügt fürs Erste", ziel: "/anfang/eltern" },
    { id: "geschwister", titel: "Geschwister und Kinder", text: "Die engste Familie zuerst", ziel: ich.familienIds.length ? "/anfang/geschwister" : "/anfang/familie" },
    { id: "grosseltern", titel: "Großeltern eintragen", text: "„um 1935“ oder nur ein Jahr reicht", ziel: "/anfang/grosseltern" },
    { id: "foto", titel: "Erstes Foto hinzufügen", text: "Zum Beispiel eines von dir", ziel: `/person/${ich.id}?abschnitt=fotos` },
    { id: "dokument", titel: "Urkunde oder Sterbebild dazulegen", text: "Und die Daten daraus gleich eintragen", ziel: () => setzeWahl(true) },
    { id: "geschichte", titel: "Etwas erzählen", text: "Eine Erinnerung, ein paar Sätze", ziel: `/person/${ich.id}/bearbeiten?abschnitt=geschichte` },
    { id: "link", titel: "Familien-Link verschicken", text: "Verwandte sehen den Stammbaum ohne Anmeldung", ziel: "/teilen" },
  ];
  const getan = getaneSchritte(baum, ich);
  const vonSelbst = (id: string) => getan.has(id) || (id === "google" && !!drive?.email);
  const fertig = (id: string) => vonSelbst(id) || hilfe.abgehakt.includes(id);
  const anzahl = punkte.filter((p) => fertig(p.id)).length;

  return (
    <Rahmen titel="Erste Schritte" dazu={anzahl === punkte.length ? "Alles geschafft!" : `${anzahl} von ${punkte.length} geschafft`}>
      <ul className="mt-2 grid gap-x-6 md:grid-cols-2">
        {punkte.map(({ id, titel, text, ziel }) => {
          const inhalt = (
            <>
              <span className={cn("font-semibold", fertig(id) ? "text-muted-foreground line-through" : "text-primary")}>{titel}</span>
              {!fertig(id) && <span className="text-muted-foreground">{text}</span>}
            </>
          );
          return (
            <li key={id} className="flex items-center">
              <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                <input
                  type="checkbox"
                  aria-label={`${titel}: erledigt`}
                  checked={fertig(id)}
                  // Was im Stammbaum steht, ist getan.
                  disabled={vonSelbst(id)}
                  onChange={(e) => hakeAb(id, e.target.checked)}
                  className="size-6 accent-primary"
                />
              </label>
              {typeof ziel === "string" ? <Link to={ziel} className={ZEILE}>{inhalt}</Link> : <button type="button" onClick={ziel} className={ZEILE}>{inhalt}</button>}
            </li>
          );
        })}
      </ul>
      <SuchDialog
        titel="Zu wem gehört es?"
        neu
        hinweis="Danach wählst du die Datei oder fotografierst das Blatt."
        offen={wahl}
        onOffen={setzeWahl}
        onWahl={(p) => void navigiere(`/person/${p.id}?abschnitt=dokumente`)}
      />
    </Rahmen>
  );
}

function Rahmen({ titel, dazu, children }: { titel: string; dazu?: string; children: ReactNode }) {
  return (
    <section aria-labelledby="erste-schritte" className="mt-6 rounded-xl border-2 border-primary bg-card p-5 shadow-sm lg:mt-4 lg:p-4 kompakt:mt-4 kompakt:p-4">
      <div className="flex flex-wrap items-center gap-x-4">
        <h2 id="erste-schritte" className="text-2xl font-semibold">{titel}</h2>
        {dazu && <p className="text-muted-foreground">{dazu}</p>}
        <Button variant="ghost" className="ml-auto px-2" onClick={blendeAus}><X aria-hidden="true" />Ausblenden</Button>
      </div>
      {children}
    </section>
  );
}
