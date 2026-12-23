import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { App } from "@/App";

test("zeigt die Startseite, auch bei unbekannter Adresse", () => {
  render(
    <MemoryRouter initialEntries={["/gibt-es-nicht"]}>
      <App />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { level: 1, name: "Stammbaum" })).toBeInTheDocument();
});
