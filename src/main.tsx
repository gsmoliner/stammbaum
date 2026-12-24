import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router";
import { App } from "@/App";
import "@/index.css";
import { richteAnzeigeEin } from "@/lib/anzeige";

richteAnzeigeEin();

// Daten-Router statt <HashRouter>: Nur damit lässt sich das Verlassen eines ungespeicherten Formulars aufhalten.
const router = createHashRouter([{ path: "*", element: <App /> }]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
