import type { Stammbaum } from "@/model/typen";
import { Konflikt, type Ablage } from "@/speicher/ablage";

export type Speicherstand = "gespeichert" | "speichert" | "fehler" | "konflikt";

/** Bringt Änderungen der Reihe nach in die Ablage. Kommen mehrere rasch hintereinander, zählt die letzte. */
export class Schreiber {
  private wartend: Stammbaum | undefined;
  private laeuft = false;
  private konflikt = false;
  private melde: (stand: Speicherstand) => void = () => {};

  constructor(
    private readonly ablage: Ablage,
    private version: string | undefined,
  ) {}

  /** `melde` wird bei jeder Änderung des Speicherstands gerufen. */
  beobachte(melde: (stand: Speicherstand) => void) {
    this.melde = melde;
  }

  speichere(baum: Stammbaum) {
    this.wartend = baum;
    void this.arbeite();
  }

  /** Nach einem Fehler erneut versuchen. */
  nochmal() {
    void this.arbeite();
  }

  /** Nur auf ausdrücklichen Wunsch: die inzwischen gespeicherte Fassung durch die eigene ersetzen. */
  async ersetzeAndereFassung() {
    try {
      this.version = (await this.ablage.lade())?.version;
      this.konflikt = false;
    } catch {
      this.melde("fehler");
      return;
    }
    await this.arbeite();
  }

  private async arbeite() {
    // Nach einem Konflikt entscheidet der Nutzer; bis dahin wird nichts geschrieben.
    if (this.konflikt) return this.melde("konflikt");
    if (this.laeuft || !this.wartend) return;
    this.laeuft = true;
    this.melde("speichert");
    let stand: Speicherstand = "gespeichert";
    while (this.wartend) {
      const baum: Stammbaum = this.wartend;
      this.wartend = undefined;
      try {
        this.version = await this.ablage.speichere(baum, this.version);
      } catch (e) {
        this.wartend ??= baum;
        this.konflikt = e instanceof Konflikt;
        stand = this.konflikt ? "konflikt" : "fehler";
        break;
      }
    }
    this.laeuft = false;
    this.melde(stand);
  }
}
