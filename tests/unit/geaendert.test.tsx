import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test } from "vitest";
import { GeaenderteWahl } from "@/components/Geschichtenwahl";
import { baum } from "./muster";

test("Alle neuen Fassungen auf einmal: Was erst zu lesen ist, bleibt ausgenommen und geht nur einzeln", () => {
  const personen = Object.values(baum.personen).slice(0, 3).map((p) => ({ ...p, notiz: "Neu erzählt." }));
  const [a, b, heikel] = personen.map((p) => p.id) as [string, string, string];
  let frei: ReadonlySet<string> = new Set();
  function Probe() {
    const [wert, setze] = useState(frei);
    frei = wert;
    return <GeaenderteWahl personen={personen} bisher={{}} vorsicht={new Map([[heikel, "nennt vielleicht jemanden"]])} frei={wert} onFrei={setze} />;
  }
  render(<Probe />);
  fireEvent.click(screen.getByRole("button", { name: "Alle neuen Fassungen freigeben" }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent("2 neue Fassungen freigeben?1 Geschichte mit „Bitte erst lesen“ bleibt ausgenommen.");
  expect(frei.size).toBe(0);
  fireEvent.click(screen.getByRole("button", { name: "Freigeben" }));
  expect([...frei]).toEqual([a, b]);
  expect(screen.getByRole("button", { name: "Alle neuen Fassungen freigeben" })).toBeDisabled();
  fireEvent.click(screen.getByText("Für Gäste freigeben").closest("button")!);
  expect(frei.has(heikel)).toBe(true);
  fireEvent.click(screen.getAllByText("Doch nicht freigeben")[0]!.closest("button")!);
  expect([...frei]).toEqual([b, heikel]);
});
