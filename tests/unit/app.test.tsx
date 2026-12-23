import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test } from "vitest";
import { App } from "@/App";

test("zeigt die Startseite, auch bei unbekannter Adresse", () => {
  sessionStorage.setItem("beispiel", "1");
  const router = createMemoryRouter([{ path: "*", element: <App /> }], { initialEntries: ["/gibt-es-nicht"] });
  render(<RouterProvider router={router} />);
  expect(screen.getByRole("heading", { level: 1, name: "Familie Muster" })).toBeInTheDocument();
});

test("ohne erreichbaren Speicher wird kein leerer Stammbaum angeboten", async () => {
  sessionStorage.clear();
  // jsdom kennt kein IndexedDB und steht hier für einen gesperrten Browser-Speicher.
  const router = createMemoryRouter([{ path: "*", element: <App /> }]);
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole("heading", { name: "Der Stammbaum lässt sich nicht öffnen" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Leer beginnen" })).not.toBeInTheDocument();
});
