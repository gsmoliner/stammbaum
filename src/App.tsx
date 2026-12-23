import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Rahmen } from "@/components/Rahmen";
import type { Stammbaum } from "@/model/typen";
import { StandAnbieter } from "@/stand/StandAnbieter";
import { Mehr } from "@/views/Mehr";
import { Personenkarte } from "@/views/Personenkarte";
import { Startseite } from "@/views/Startseite";
// Bis zur Anbindung an Google Drive (Phase 2) läuft die App mit erfundenen Daten.
import muster from "../tests/fixtures/familie-muster.json";

// Formular und Zeichenbibliotheken erst laden, wenn sie gebraucht werden.
const Bearbeiten = lazy(async () => ({ default: (await import("@/views/Bearbeiten")).Bearbeiten }));
const Baumansicht = lazy(async () => ({ default: (await import("@/views/Baumansicht")).Baumansicht }));

export function App() {
  return (
    <StandAnbieter anfang={muster as unknown as Stammbaum}>
      <Rahmen>
        <Suspense fallback={<p role="status" className="p-8 text-muted-foreground">Wird geladen …</p>}>
          <Routes>
            <Route path="/" element={<Startseite />} />
            <Route path="/person/:id" element={<Personenkarte />} />
            <Route path="/person/:id/bearbeiten" element={<Bearbeiten />} />
            <Route path="/baum/:id?" element={<Baumansicht />} />
            <Route path="/mehr" element={<Mehr />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Rahmen>
    </StandAnbieter>
  );
}
