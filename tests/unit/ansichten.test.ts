import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sucheOrt } from "@/lib/ortssuche";
import { berechneFaecher } from "@/model/faecher";
import { kartenorte, ortsschluessel, suchtext } from "@/model/orte";
import { zeitleiste } from "@/model/zeitleiste";
import { baum } from "./muster";

const p = (id: string) => baum.personen[id]!;

test("Fächer: Vater links, Mutter rechts, hinter Unbekannten nichts mehr", () => {
  const segmente = berechneFaecher(baum, p("p_peter"), 4);
  const auf = (g: number, n: number) => segmente.find((s) => s.generation === g && s.platz === n);
  expect(auf(1, 0)!.person!.id).toBe("p_friedrich");
  expect(auf(1, 1)!.person!.id).toBe("p_gertrude");
  expect(auf(2, 0)!.person!.geschlecht).toBe("m");
  expect(auf(2, 1)!.person!.geschlecht).toBe("w");
  for (const s of segmente.filter((x) => !x.person)) {
    expect(auf(s.generation + 1, s.platz * 2)).toBeUndefined();
  }
});

test("Zeitleiste: der Reihe nach, mit Alter, Familie nach Wunsch", () => {
  const nur = zeitleiste(baum, p("p_friedrich"), { kinder: false, geschwister: false });
  expect(nur[0]!.text).toBe("Geboren");
  expect(nur[0]!.alter).toBeUndefined();
  const mit = zeitleiste(baum, p("p_friedrich"), { kinder: true, geschwister: true });
  expect(mit.length).toBeGreaterThan(nur.length);
  expect(mit.find((z) => z.text === "Sohn Peter Muster geboren")!.alter).toMatch(/Jahre$/);
  const jahre = mit.flatMap((z) => z.ereignis.datum?.von?.j ?? []);
  expect(jahre).toEqual([...jahre].sort((a, b) => a - b));
  expect(new Set(mit.map((z) => z.schluessel)).size).toBe(mit.length);
});

test("Ortsnamen: keine Hausnummer, Abkürzungen ausgeschrieben, nichts doppelt", () => {
  expect(suchtext("Neustadt a.d. Probe 12, Musterland/Österreich")).toBe("Neustadt an der Probe, Musterland, Österreich");
  expect(suchtext("St. Beispiel i. Mustertal Nr. 7a")).toBe("St. Beispiel im Mustertal");
  expect(suchtext("Schweiz, Schweiz")).toBe("Schweiz");
  expect(ortsschluessel("Musterdorf 19")).toBe(ortsschluessel("musterdorf"));
});

test("Karte: gleiche Orte zusammen, Filter nach Zeit und Familie", () => {
  const alle = kartenorte(baum);
  const zahl = (o: typeof alle) => o.reduce((n, x) => n + x.eintraege.length, 0);
  expect(alle.length).toBeGreaterThan(1);
  const frueh = kartenorte(baum, { bis: 1899 });
  const spaet = kartenorte(baum, { von: 1900 });
  expect(zahl(frueh) + zahl(spaet)).toBeLessThanOrEqual(zahl(alle));
  expect(frueh.flatMap((o) => o.eintraege).every((e) => e.jahr! < 1900)).toBe(true);
  expect(zahl(kartenorte(baum, { personId: "p_ignaz" }))).toBeLessThan(zahl(alle));
});

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("Ortssuche: höchstens eine Anfrage je Sekunde, zweiter Versuch ohne Gemeinde", async () => {
  const zeiten: number[] = [];
  const fragen: string[] = [];
  vi.stubGlobal("fetch", (adresse: string) => {
    zeiten.push(Date.now());
    const q = new URL(adresse).searchParams.get("q")!;
    fragen.push(q);
    return Promise.resolve(Response.json(q.includes(" - ") ? [] : [{ lat: "46.5", lon: "13.8", display_name: "Musterdorf" }]));
  });
  const fund = sucheOrt("Musterdorf - Gemeinde, Land", undefined, new AbortController().signal);
  await vi.advanceTimersByTimeAsync(5000);
  expect(await fund).toEqual({ lat: 46.5, lon: 13.8, anzeige: "Musterdorf" });
  expect(fragen).toEqual(["Musterdorf - Gemeinde, Land", "Musterdorf, Land"]);
  expect(zeiten[1]! - zeiten[0]!).toBeGreaterThanOrEqual(1000);
});
