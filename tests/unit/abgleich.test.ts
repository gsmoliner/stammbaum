import { beforeEach, expect, test, vi } from "vitest";
import { Abgleich, type Fernablage, type Umgebung } from "@/drive/abgleich";
import { AnmeldungFehlt } from "@/drive/anmeldung";
import type { Stammbaum } from "@/model/typen";
import { Abgemeldet, Konflikt } from "@/speicher/ablage";
import type { Basisstand, Verbindung } from "@/speicher/browser";
import { baum } from "./muster";

const fassung = (titel: string): Stammbaum => ({ ...baum, meta: { ...baum.meta, titel } });

/** Ferne im Arbeitsspeicher; `netz` und `angemeldet` lassen sich abschalten. */
class Ferne {
  inhalt: Stammbaum | undefined;
  datei = "d1";
  nummer = 0;
  netz = true;
  angemeldet = true;
  konto = "eins@example.org";
  gemerkt: Verbindung | undefined;
  basis: Basisstand | undefined;
  aufgehoben: string[] = [];
  begruesst = 0;

  schreibe(neu: Stammbaum) {
    this.inhalt = neu;
    return `r${++this.nummer}`;
  }

  umgebung(): Umgebung {
    const pruefe = () => {
      if (!this.netz) throw new TypeError("Failed to fetch");
      if (!this.angemeldet) throw new Abgemeldet();
    };
    return {
      meldeAn: async () => void (this.angemeldet = true),
      angemeldet: () => this.angemeldet,
      meldeAb: () => (this.angemeldet = false),
      email: async () => (pruefe(), this.konto),
      ablage: (dateiId): Fernablage => ({
        dateiId,
        lade: async function (this: Fernablage) {
          pruefe();
          if (!ferne.inhalt) return undefined;
          this.dateiId ??= ferne.datei;
          return { baum: JSON.parse(JSON.stringify(ferne.inhalt)) as Stammbaum, version: `r${ferne.nummer}` };
        },
        speichere: async function (this: Fernablage, neu: Stammbaum, version: string | undefined) {
          pruefe();
          if ((ferne.inhalt ? `r${ferne.nummer}` : undefined) !== version) throw new Konflikt();
          this.dateiId = ferne.datei;
          return ferne.schreibe(neu);
        },
      }),
      merke: async (v) => void (this.gemerkt = v),
      basis: { lade: async () => this.basis, speichere: async (b) => void (this.basis = b) },
      sichere: async (_, b, woher) => (pruefe(), void this.aufgehoben.push(`${woher}: ${b.meta.titel}`)),
      verbunden: () => this.begruesst++,
    };
  }
}

let ferne: Ferne;
beforeEach(() => {
  vi.useFakeTimers();
  ferne = new Ferne();
  return () => vi.useRealTimers();
});

/** Ein Browser mit dem Stammbaum `anfang`; ahmt nach, wie die Oberfläche mit dem Abgleich spricht. */
function browser(anfang: Stammbaum, verbindung?: Verbindung, version = "l1") {
  const abgleich = new Abgleich(ferne.umgebung(), { baum: anfang, version }, verbindung);
  const b = {
    abgleich,
    zeigt: anfang,
    nummer: 1,
    aendere(neu: Stammbaum) {
      b.zeigt = neu;
      abgleich.geaendert(neu);
      abgleich.lokalGesichert(neu, `l${++b.nummer}`);
    },
    neuGestartet: () => browser(b.zeigt, ferne.gemerkt && { ...ferne.gemerkt }, `l${b.nummer}`),
  };
  abgleich.beobachte(() => {}, (neu) => {
    b.zeigt = neu;
    abgleich.geaendert(neu);
    abgleich.lokalGesichert(neu, `l${++b.nummer}`);
  });
  return b;
}
const warte = () => vi.advanceTimersByTimeAsync(5000);
const titel = (b: Stammbaum | undefined) => b?.meta.titel;

test("erstes Verbinden legt an, danach wird jede Änderung hochgeladen", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  expect(titel(ferne.inhalt)).toBe("a");
  for (const t of ["b", "c"]) b.aendere(fassung(t));
  expect(b.abgleich.jetzt.stand).toBe("speichert");
  await warte();
  expect(titel(ferne.inhalt)).toBe("c");
  expect(ferne.nummer).toBe(2);
  expect(b.abgleich.jetzt).toMatchObject({ stand: "gespeichert", email: "eins@example.org" });
  expect(b.abgleich.jetzt.offen).toBe(false);
  expect(ferne.gemerkt).toMatchObject({ email: "eins@example.org", dateiId: "d1", fern: "r2", lokal: "l3" });
  expect(ferne.begruesst).toBe(1);
});

test("neuere Fassung aus der Ferne wird übernommen, wenn hier nichts offen ist", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  ferne.schreibe(fassung("fremd"));
  const c = b.neuGestartet();
  await c.abgleich.verbinde();
  await warte();
  expect(titel(c.zeigt)).toBe("fremd");
  expect(ferne.nummer).toBe(2);
  expect(ferne.gemerkt).toMatchObject({ fern: "r2", lokal: "l2" });
});

test("ohne Verbindung geänderte Daten werden nachgereicht", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  const c = b.neuGestartet();
  c.aendere(fassung("unterwegs"));
  await c.abgleich.verbinde();
  await warte();
  expect(titel(ferne.inhalt)).toBe("unterwegs");
});

test("abgelaufene Anmeldung: Änderung bleibt und geht nach dem Verbinden hinaus", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  ferne.angemeldet = false;
  b.aendere(fassung("b"));
  await warte();
  expect(b.abgleich.jetzt.stand).toBe("abgemeldet");
  expect(b.abgleich.jetzt.offen).toBe(true);
  await b.abgleich.verbinde();
  await warte();
  expect(titel(ferne.inhalt)).toBe("b");
  expect(b.abgleich.jetzt.stand).toBe("gespeichert");
});

test("ohne Internet: Fehler, danach gelingt der neue Versuch", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  ferne.netz = false;
  b.aendere(fassung("b"));
  await warte();
  expect(b.abgleich.jetzt.stand).toBe("fehler");
  ferne.netz = true;
  b.abgleich.nochmal();
  await warte();
  expect(titel(ferne.inhalt)).toBe("b");
});

test("Zählt, was noch nicht in der Ferne liegt, auch nach dem Neustart", async () => {
  const mit = (...zeiten: string[]) => ({ ...fassung("a"), verlauf: zeiten.map((zeit) => ({ zeit, von: "x", text: "", personen: [] })) });
  const b = browser(mit("2026-01-01"));
  await b.abgleich.verbinde();
  await warte();
  const { gesichert } = b.abgleich.jetzt;
  expect(gesichert).toBeTruthy();
  ferne.netz = false;
  b.aendere(mit("2026-01-01", "2026-01-02"));
  b.aendere(mit("2026-01-01", "2026-01-02", "2026-01-03"));
  await warte();
  expect(b.abgleich.jetzt).toMatchObject({ stand: "fehler", offen: true, anzahl: 2, gesichert });
  expect(b.neuGestartet().abgleich.jetzt).toMatchObject({ stand: "getrennt", offen: true, anzahl: 2, gesichert });
  ferne.netz = true;
  b.abgleich.nochmal();
  await warte();
  expect(b.abgleich.jetzt).toMatchObject({ stand: "gespeichert", offen: false });
  expect(b.neuGestartet().abgleich.jetzt.offen).toBe(false);
});

async function beideGeaendert() {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  const c = b.neuGestartet();
  ferne.schreibe(fassung("fremd"));
  c.aendere(fassung("meins"));
  await c.abgleich.verbinde();
  await warte();
  expect(c.abgleich.jetzt.stand).toBe("konflikt");
  // Auch weitere Änderungen dürfen nichts überschreiben, und nach dem Neustart wird wieder gefragt.
  c.aendere(fassung("meins 2"));
  await warte();
  expect(titel(ferne.inhalt)).toBe("fremd");
  const neu = c.neuGestartet();
  await neu.abgleich.verbinde();
  expect(neu.abgleich.jetzt.stand).toBe("konflikt");
  return c;
}

test("beide geändert: eigene Fassung behalten", async () => {
  const c = await beideGeaendert();
  await c.abgleich.behalteEigene();
  await warte();
  expect(titel(ferne.inhalt)).toBe("meins 2");
  expect(c.abgleich.jetzt.stand).toBe("gespeichert");
  expect(ferne.aufgehoben).toEqual(["dort: fremd"]);
});

test("beide geändert: andere Fassung laden, danach normal weiterarbeiten", async () => {
  const c = await beideGeaendert();
  await c.abgleich.nimmAndere();
  await warte();
  expect(ferne.aufgehoben).toEqual(["hier: meins 2"]);
  expect(titel(c.zeigt)).toBe("fremd");
  expect(titel(ferne.inhalt)).toBe("fremd");
  c.aendere(fassung("weiter"));
  await warte();
  expect(titel(ferne.inhalt)).toBe("weiter");
});

test("schon ein anderer Stammbaum in der Ferne: nachfragen", async () => {
  ferne.schreibe(fassung("alt"));
  const b = browser(fassung("neu"));
  await b.abgleich.verbinde();
  await warte();
  expect(b.abgleich.jetzt.stand).toBe("konflikt");
  expect(titel(ferne.inhalt)).toBe("alt");
});

const mitPersonen = (...namen: string[]): Stammbaum => ({
  ...fassung("a"),
  personen: { ...baum.personen, ...Object.fromEntries(namen.map((n) => [n, { ...baum.personen.p_ignaz!, id: n, vorname: n, familienIds: [], medienIds: [] }])) },
});
const wer = { von: "x", zeit: "2026-12-24T12:00:00.000Z" };

test("beide geändert: wird zusammengeführt, auch nach einem Neustart und während beide offen sind", async () => {
  const a = browser(mitPersonen());
  await a.abgleich.verbinde();
  await warte();
  const b = a.neuGestartet();
  b.aendere(mitPersonen("Anna"));
  ferne.schreibe(mitPersonen("Berta"));
  await b.abgleich.verbinde();
  await b.abgleich.klaere(wer, {}, () => false);
  expect(b.abgleich.jetzt.stand).toBe("konflikt");
  await b.abgleich.klaere(wer);
  await warte();
  expect(ferne.inhalt!.personen).toMatchObject({ Anna: {}, Berta: {} });
  expect(b.zeigt.personen).toMatchObject({ Anna: {}, Berta: {} });
  expect(b.abgleich.jetzt).toMatchObject({ stand: "gespeichert", offen: false });
  // Verbunden, und ein anderer speichert dazwischen.
  ferne.schreibe({ ...ferne.inhalt!, personen: { ...ferne.inhalt!.personen, Carl: { ...baum.personen.p_ignaz!, id: "Carl" } } });
  b.aendere({ ...b.zeigt, personen: { ...b.zeigt.personen, Dora: { ...baum.personen.p_ignaz!, id: "Dora" } } });
  await warte();
  await b.abgleich.klaere(wer);
  await warte();
  expect(ferne.inhalt!.personen).toMatchObject({ Anna: {}, Berta: {}, Carl: {}, Dora: {} });
});

test("dieselbe Angabe verschieden geändert: fragen, bis dahin nichts schreiben", async () => {
  const mitBeruf = (beruf: string) => ({ ...baum, personen: { ...baum.personen, p_ignaz: { ...baum.personen.p_ignaz!, beruf } } });
  const a = browser(mitBeruf("Bauer"));
  await a.abgleich.verbinde();
  await warte();
  ferne.schreibe(mitBeruf("Wirt"));
  a.aendere(mitBeruf("Müller"));
  await warte();
  await a.abgleich.klaere(wer);
  expect(a.abgleich.jetzt).toMatchObject({ stand: "konflikt", streit: [{ was: "Beruf", hier: "Müller", dort: "Wirt" }] });
  expect(ferne.inhalt!.personen.p_ignaz!.beruf).toBe("Wirt");
  // Ohne Netz bleibt der Konflikt bestehen.
  ferne.netz = false;
  await a.abgleich.klaere(wer, { "personen/p_ignaz/beruf": "hier" });
  expect(a.abgleich.jetzt).toMatchObject({ stand: "konflikt" });
  expect(a.abgleich.jetzt.fehler).toBeTruthy();
  ferne.netz = true;
  await a.abgleich.klaere(wer, { "personen/p_ignaz/beruf": "hier" });
  await warte();
  expect(ferne.inhalt!.personen.p_ignaz!.beruf).toBe("Müller");
});

test("ohne gemeinsamen Ausgangspunkt gilt eine Fassung ganz", async () => {
  ferne.schreibe(fassung("alt"));
  const b = browser(fassung("neu"));
  await b.abgleich.verbinde();
  await b.abgleich.klaere(wer);
  expect(b.abgleich.jetzt).toMatchObject({ stand: "konflikt", ganz: true, dort: { personen: Object.keys(fassung("alt").personen).length } });
  // Lässt sich die andere nicht aufheben, wird auch nichts ersetzt.
  ferne.netz = false;
  await b.abgleich.behalteEigene();
  expect(b.abgleich.jetzt).toMatchObject({ stand: "konflikt", ganz: true });
  expect(b.abgleich.jetzt.fehler).toBeTruthy();
  await b.abgleich.nimmAndere();
  ferne.netz = true;
  await warte();
  expect(titel(b.zeigt)).toBe("neu");
  expect(titel(ferne.inhalt)).toBe("alt");
});

const mitNotiz = (b: Stammbaum, id: string, notiz: string): Stammbaum => ({ ...b, personen: { ...b.personen, [id]: { ...b.personen[id]!, notiz } } });
const notizen = (b: Stammbaum) => ["p_johann", "p_ignaz"].map((id) => b.personen[id]!.notiz);

test.each([false, true])("getrennt und neu verbunden: beide Änderungen bleiben (dazwischen neu gestartet: %s)", async (neustart) => {
  const a = browser(mitNotiz(mitNotiz(baum, "p_johann", "alt"), "p_ignaz", "alt"));
  await a.abgleich.verbinde();
  await warte();
  ferne.schreibe(mitNotiz(ferne.inhalt!, "p_johann", "vom anderen Gerät"));
  await a.abgleich.trenne();
  const b = neustart ? a.neuGestartet() : a;
  b.aendere(mitNotiz(b.zeigt, "p_ignaz", "von hier"));
  await b.abgleich.verbinde();
  await b.abgleich.klaere(wer);
  await warte();
  expect(b.abgleich.jetzt).toMatchObject({ stand: "gespeichert", offen: false });
  expect(notizen(ferne.inhalt!)).toEqual(["vom anderen Gerät", "von hier"]);
  expect(notizen(b.zeigt)).toEqual(["vom anderen Gerät", "von hier"]);
});

test("getrennt und neu verbunden ohne eigene Änderung: keine Frage, neuer Stand", async () => {
  const b = browser(baum);
  await b.abgleich.verbinde();
  await warte();
  ferne.schreibe(mitNotiz(ferne.inhalt!, "p_johann", "vom anderen Gerät"));
  await b.abgleich.trenne();
  await b.abgleich.verbinde();
  await warte();
  expect(b.abgleich.jetzt.stand).toBe("gespeichert");
  expect(notizen(b.zeigt)[0]).toBe("vom anderen Gerät");
});

test("nach dem Trennen liegt dort eine andere Datei: nicht mischen, sondern fragen", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  await b.abgleich.trenne();
  ferne.datei = "d2";
  ferne.schreibe(fassung("ganz anderer"));
  await b.abgleich.verbinde();
  await b.abgleich.klaere(wer);
  expect(b.abgleich.jetzt).toMatchObject({ stand: "konflikt", ganz: true });
  expect(titel(ferne.inhalt)).toBe("ganz anderer");
});

test("falsches Konto wird abgewiesen, nach dem Trennen erlaubt", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  const c = b.neuGestartet();
  ferne.konto = "zwei@example.org";
  ferne.angemeldet = false;
  await c.abgleich.verbinde();
  expect(c.abgleich.jetzt).toMatchObject({ stand: "getrennt", email: "eins@example.org" });
  expect(c.abgleich.jetzt.fehler).toContain("zwei@example.org");
  await c.abgleich.trenne();
  expect(ferne.gemerkt).toBeUndefined();
  await c.abgleich.verbinde();
  await warte();
  expect(c.abgleich.jetzt).toMatchObject({ stand: "gespeichert", email: "zwei@example.org" });
});

test("offenes Formular: nach der Anmeldung wird nichts ausgetauscht", async () => {
  ferne.schreibe(fassung("fremd"));
  const b = browser(fassung("a"));
  await b.abgleich.verbinde(() => false);
  expect(b.abgleich.jetzt.stand).toBe("getrennt");
  expect(titel(b.zeigt)).toBe("a");
});

test("Anmeldung eines anderen Kontos aus einem anderen Fenster gilt hier nicht, ohne Fehlermeldung", async () => {
  const b = browser(fassung("Muster"));
  await b.abgleich.verbinde();
  await vi.runAllTimersAsync();
  ferne.konto = "zwei@example.org";
  const c = b.neuGestartet();
  await c.abgleich.verbinde();
  expect(c.abgleich.jetzt).toMatchObject({ stand: "getrennt", email: "eins@example.org" });
  expect(c.abgleich.jetzt.fehler).toBeUndefined();
  expect(ferne.angemeldet).toBe(false);
});

test("„Anmeldung abgebrochen“ verschwindet von selbst, anderes bleibt stehen", async () => {
  const mit = (fluechtig: boolean) => {
    const umgebung = { ...ferne.umgebung(), angemeldet: () => false, meldeAn: () => Promise.reject(new AnmeldungFehlt("Hinweis", fluechtig)) };
    return new Abgleich(umgebung, { baum, version: "l1" }, undefined);
  };
  for (const fluechtig of [true, false]) {
    const abgleich = mit(fluechtig);
    await abgleich.verbinde();
    expect(abgleich.jetzt.fehler).toBe("Hinweis");
    await vi.runAllTimersAsync();
    expect(abgleich.jetzt.fehler).toBe(fluechtig ? undefined : "Hinweis");
  }
});

test("ein anderes Fenster hat schon hochgeladen: dieses übernimmt den Stand, ohne noch einmal zu schreiben", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  const fern = ferne.schreibe(fassung("anderes Fenster"));
  b.abgleich.nimmLokal({ baum: fassung("anderes Fenster"), version: "l9" }, { ...ferne.gemerkt!, fern, lokal: "l9" });
  await warte();
  expect(ferne.nummer).toBe(2);
  expect(b.abgleich.jetzt).toMatchObject({ stand: "gespeichert", offen: false });
  b.nummer = 9;
  b.aendere(fassung("weiter"));
  await warte();
  expect(titel(ferne.inhalt)).toBe("weiter");
});

test("ein anderes Fenster hat nur im Browser gespeichert: dieses lädt den Stand hoch", async () => {
  const b = browser(fassung("a"));
  await b.abgleich.verbinde();
  await warte();
  b.abgleich.nimmLokal({ baum: fassung("anderes Fenster"), version: "l9" }, ferne.gemerkt);
  await warte();
  expect(titel(ferne.inhalt)).toBe("anderes Fenster");
});
