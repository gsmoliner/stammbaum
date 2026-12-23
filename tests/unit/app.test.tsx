import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test } from "vitest";
import { App } from "@/App";

test("zeigt die Startseite, auch bei unbekannter Adresse", () => {
  const router = createMemoryRouter([{ path: "*", element: <App /> }], { initialEntries: ["/gibt-es-nicht"] });
  render(<RouterProvider router={router} />);
  expect(screen.getByRole("heading", { level: 1, name: "Familie Muster" })).toBeInTheDocument();
});
