import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router";
import { App } from "@/App";
import { uebernimmAnmeldung } from "@/drive/anmeldung";
import "@/index.css";
import { richteAnzeigeEin } from "@/lib/anzeige";
import { zaehleDoppelklickEinmal } from "@/lib/doppelklick";
import { Fehlerseite } from "@/views/Fehlerseite";

richteAnzeigeEin();
zaehleDoppelklickEinmal();
uebernimmAnmeldung();

// Cloudflare zeigt die App auch unter „/*“ und anderen falsch kopierten Namen; Ordner und der Teil nach „#“ bleiben.
const { pathname, search, hash } = window.location;
const ordner = pathname.replace(/[^/]+$/, "");
if (ordner !== pathname) window.history.replaceState(null, "", `${ordner}${search}${hash}`);

// Daten-Router statt <HashRouter>: Nur damit lässt sich das Verlassen eines ungespeicherten Formulars aufhalten.
const router = createHashRouter([{ path: "*", element: <App />, errorElement: <Fehlerseite /> }]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
