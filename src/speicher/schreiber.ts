import type { Stammbaum } from "@/model/typen";
import { Abgemeldet, Konflikt, type Ablage } from "@/speicher/ablage";

export type Speicherstand = "gespeichert" | "speichert" | "fehler" | "abgemeldet" | "konflikt";

/** Bringt Änderungen der Reihe nach in die Ablage. Kommen mehrere rasch hintereinander, zählt die letzte. */
export class Schreiber {
  private wartend: Stammbaum | undefined;
  private laeuft = false;
  private konflikt = false;
  private melde: (stand: Speicherstand) => void = () => {};
  private gesichert: (baum: Stammbaum, version: string) => void = () => {};
  private uhr: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly ablage: Ablage,
    private version: string | undefined,
    /** Wartezeit nach der letzten Änderung in Millisekunden, damit nicht jeder Handgriff einzeln hochgeladen wird. */
    private readonly verzug = 0,
  ) {}

  /** `melde` wird bei jeder Änderung des Speicherstands gerufen, `gesichert` nach jedem geglückten Speichern. */
  beobachte(melde: (stand: Speicherstand) => void, gesichert: (baum: Stammbaum, version: string) => void = () => {}) {
    this.melde = melde;
    this.gesichert = gesichert;
  }

  speichere(baum: Stammbaum) {
    this.wartend = baum;
    if (!this.verzug) return void this.arbeite();
    if (!this.konflikt) this.melde("speichert");
    clearTimeout(this.uhr);
    this.uhr = setTimeout(() => void this.arbeite(), this.verzug);
  }

  /** Ohne weitere Wartezeit speichern: nach einem Fehler oder wenn das Fenster in den Hintergrund geht. */
  nochmal() {
    clearTimeout(this.uhr);
    void this.arbeite();
  }

  /** Alles Eigene liegt in der Ablage, und es wartet keine Entscheidung. */
  get ruhig(): boolean {
    return !this.konflikt && !this.laeuft && !this.wartend;
  }

  get imKonflikt(): boolean {
    return this.konflikt;
  }

  /** Fassung der Ablage, soweit hier bekannt. */
  get fassung(): string | undefined {
    return this.version;
  }

  /** Was inzwischen in der Ablage steht, ist hier übernommen; von dort geht es weiter. */
  setzeFort(version: string) {
    clearTimeout(this.uhr);
    this.wartend = undefined;
    this.konflikt = false;
    this.version = version;
    this.melde("gespeichert");
  }

  /** Wird nicht mehr gebraucht; ein laufendes Speichern geht noch zu Ende. */
  beende() {
    clearTimeout(this.uhr);
    this.wartend = undefined;
    this.beobachte(() => {});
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
        this.gesichert(baum, this.version);
      } catch (e) {
        this.wartend ??= baum;
        this.konflikt = e instanceof Konflikt;
        stand = this.konflikt ? "konflikt" : e instanceof Abgemeldet ? "abgemeldet" : "fehler";
        break;
      }
    }
    this.laeuft = false;
    this.melde(stand);
  }
}
