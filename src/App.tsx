import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router";
import { Rahmen } from "@/components/Rahmen";
import { Button } from "@/components/ui/button";
import type { Hinweis } from "@/gedcom/import";
import type { Stammbaum } from "@/model/typen";
import { Unlesbar } from "@/speicher/ablage";
import { browserAblage, pruefliste } from "@/speicher/browser";
import { Schreiber } from "@/speicher/schreiber";
import { useStand } from "@/stand/kontext";
import { StandAnbieter } from "@/stand/StandAnbieter";
import { Daten } from "@/views/Daten";
import { Einlesen } from "@/views/Einlesen";
import { Mehr } from "@/views/Mehr";
import { Personenkarte } from "@/views/Personenkarte";
import { Pruefliste } from "@/views/Pruefliste";
import { Startseite } from "@/views/Startseite";
import { Willkommen } from "@/views/Willkommen";
import muster from "../tests/fixtures/familie-muster.json";

// Formular und Zeichenbibliotheken erst laden, wenn sie gebraucht werden.
const Bearbeiten = lazy(async () => ({ default: (await import("@/views/Bearbeiten")).Bearbeiten }));
const Baumansicht = lazy(async () => ({ default: (await import("@/views/Baumansicht")).Baumansicht }));

const BEISPIEL = "beispiel";

export function App() {
  // Gilt nur für dieses Fenster und übersteht dort das Neuladen.
  const [beispiel, setzeBeispiel] = useState(() => sessionStorage.getItem(BEISPIEL) === "1");
  const navigiere = useNavigate();
  const wechsle = useCallback(() => {
    if (beispiel) sessionStorage.removeItem(BEISPIEL);
    else sessionStorage.setItem(BEISPIEL, "1");
    setzeBeispiel(!beispiel);
    void navigiere("/");
  }, [beispiel, navigiere]);

  return beispiel ? (
    <StandAnbieter key="beispiel" anfang={muster as unknown as Stammbaum} onWechsel={wechsle}>
      <Ansichten />
    </StandAnbieter>
  ) : (
    <Eigener onBeispiel={wechsle} />
  );
}

type Sitzung =
  | { art: "laedt" }
  | { art: "leer"; fehler?: string }
  | { art: "fehler"; unlesbar: boolean }
  | { art: "offen"; nummer: number; baum: Stammbaum; hinweise: Hinweis[]; schreiber: Schreiber };

let nummer = 0;

const oeffne = (baum: Stammbaum, version: string, hinweise: Hinweis[]): Sitzung => ({
  art: "offen",
  nummer: ++nummer,
  baum,
  hinweise,
  schreiber: new Schreiber(browserAblage, version),
});

async function ladeSitzung(): Promise<Sitzung> {
  try {
    const geladen = await browserAblage.lade();
    if (!geladen) return { art: "leer" };
    return oeffne(geladen.baum, geladen.version, await pruefliste.lade());
  } catch (e) {
    // Nie wie „leer“ behandeln: Sonst würde ein Neubeginn vorhandene Daten überschreiben.
    return { art: "fehler", unlesbar: e instanceof Unlesbar };
  }
}

/** Der eigene Stammbaum: laden, beim ersten Mal anlegen, dann anzeigen. */
function Eigener({ onBeispiel }: { onBeispiel: () => void }) {
  const [sitzung, setzeSitzung] = useState<Sitzung>({ art: "laedt" });
  const navigiere = useNavigate();
  const lade = useCallback(() => void ladeSitzung().then(setzeSitzung), []);
  useEffect(lade, [lade]);

  const beginne = async (baum: Stammbaum, hinweise: Hinweis[]) => {
    try {
      const version = await browserAblage.speichere(baum, undefined);
      await pruefliste.speichere(hinweise);
      // Bitte an den Browser, die Daten bei Platzmangel nicht von selbst zu löschen.
      void navigator.storage?.persist?.();
      setzeSitzung(oeffne(baum, version, hinweise));
      void navigiere("/");
    } catch {
      setzeSitzung({ art: "leer", fehler: "Das Speichern hat nicht geklappt. Bitte lade die Seite neu und versuche es noch einmal." });
    }
  };

  switch (sitzung.art) {
    case "laedt":
      return <Laedt />;
    case "leer":
      return <Willkommen onBeginn={(b, h) => void beginne(b, h)} onBeispiel={onBeispiel} fehler={sitzung.fehler} />;
    case "fehler":
      return (
        <Meldung titel="Der Stammbaum lässt sich nicht öffnen">
          <p>
            {sitzung.unlesbar
              ? "Er wurde mit einer neueren Fassung der App gespeichert. Bitte lade die Seite neu. Deine Daten bleiben unverändert."
              : "Der Speicher dieses Browsers ist gerade nicht erreichbar. Im privaten Fenster ist er oft gesperrt. Deine Daten bleiben unverändert."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => window.location.reload()}>Seite neu laden</Button>
            <Button variant="outline" onClick={onBeispiel}>Beispiel ansehen</Button>
          </div>
        </Meldung>
      );
    case "offen":
      return (
        <StandAnbieter
          key={sitzung.nummer}
          anfang={sitzung.baum}
          offen={sitzung.hinweise}
          schreiber={sitzung.schreiber}
          onWechsel={onBeispiel}
          onNeuLaden={lade}
        >
          <Ansichten />
        </StandAnbieter>
      );
  }
}

function Laedt() {
  return <p role="status" className="p-8 text-muted-foreground">Wird geladen …</p>;
}

function Meldung({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 text-lg sm:px-8">
      <h1 className="mb-3 text-3xl font-semibold">{titel}</h1>
      {children}
    </main>
  );
}

function Ansichten() {
  const { beispiel } = useStand();
  return (
    <Rahmen>
      <Suspense fallback={<Laedt />}>
        <Routes>
          <Route path="/" element={<Startseite />} />
          <Route path="/person/:id" element={<Personenkarte />} />
          <Route path="/person/:id/bearbeiten" element={<Bearbeiten />} />
          <Route path="/baum/:id?" element={<Baumansicht />} />
          <Route path="/mehr" element={<Mehr />} />
          <Route path="/daten" element={<Daten />} />
          <Route path="/pruefliste" element={<Pruefliste />} />
          {!beispiel && <Route path="/einlesen" element={<NeuEinlesen />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Rahmen>
  );
}

function NeuEinlesen() {
  const { baum, ersetze } = useStand();
  const navigiere = useNavigate();
  return (
    <Einlesen
      bisher={baum}
      onAbbrechen={() => void navigiere("/daten")}
      onFertig={(neu, hinweise) => {
        ersetze("Stammbaum eingelesen", neu, hinweise);
        void navigiere("/");
      }}
    />
  );
}
