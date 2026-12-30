import type { Urheber } from "@/model/bearbeiten";
import { fuehreZusammen, type Streitfall, type Wahl } from "@/model/zusammenfuehren";
import type { Stammbaum } from "@/model/typen";
import { Abgemeldet, Unerreichbar, Unlesbar, type Ablage, type Geladen } from "@/speicher/ablage";
import type { Basisstand, Verbindung } from "@/speicher/browser";
import { Schreiber, type Speicherstand } from "@/speicher/schreiber";

/** „getrennt“: Es wird nur in diesem Browser gespeichert. */
export type Fernstand = "getrennt" | "verbindet" | Speicherstand;

export interface Kennzeichen {
  personen: number;
  /** Letzte Änderung. */
  zeit: string;
}

export const kennzeichen = (baum: Stammbaum): Kennzeichen => ({
  personen: Object.keys(baum.personen).length,
  zeit: baum.verlauf.at(-1)?.zeit ?? baum.meta.geaendert,
});

export interface Fernzustand {
  stand: Fernstand;
  /** Konto, mit dem der Stammbaum verbunden ist, auch wenn die Anmeldung gerade abgelaufen ist. */
  email?: string;
  fehler?: string;
  /** Es gibt Änderungen, die noch nicht in der Ferne liegen. */
  offen: boolean;
  /** Wie viele; fehlt, wenn es sich nicht sagen lässt, etwa nach „Rückgängig“. */
  anzahl?: number;
  /** Wann zuletzt alles in der Ferne lag. */
  gesichert?: string;
  /** Hier und in der Ferne verschieden geändert; der Nutzer entscheidet. */
  streit?: Streitfall[];
  /** Der gemeinsame Ausgangspunkt fehlt: Es kann nur eine der beiden Fassungen ganz gelten. */
  ganz?: true;
  /** Nur mit `ganz`: woran sich die andere Fassung erkennen lässt. */
  dort?: Kennzeichen;
  /** Wem der Stammbaum gehört, wenn hier nur mitgearbeitet wird. */
  geteiltVon?: string;
  /** Datei in der Ferne, sobald es sie gibt. */
  dateiId?: string;
}

export interface Fernablage extends Ablage {
  dateiId?: string;
}

/** Alles, was mit der Außenwelt zu tun hat; so lässt sich der Ablauf ohne Google prüfen. */
export interface Umgebung {
  meldeAn(email?: string): Promise<void>;
  angemeldet(): boolean;
  /** Der Nutzer hat sich eben selbst angemeldet, auch wenn die Seite dabei neu geladen wurde. */
  geradeAngemeldet?(): boolean;
  meldeAb(): void;
  email(): Promise<string>;
  ablage(dateiId?: string): Fernablage;
  merke(verbindung: Verbindung | undefined): Promise<void>;
  /** Zuletzt übereinstimmender Stand. */
  basis: { lade(): Promise<Basisstand | undefined>; speichere(wert: Basisstand | undefined): Promise<unknown> };
  /** Hebt eine Fassung auf, bevor die andere sie ersetzt. Scheitert das, wird nichts ersetzt. */
  sichere(ablage: Fernablage, baum: Stammbaum, woher: "hier" | "dort"): Promise<void>;
  /** Läuft einmal je Verbindung mit dem Stammbaum, der sicher in der Ferne liegt. */
  verbunden(ablage: Fernablage, baum: Stammbaum): void;
}

const VERZUG = 2000;
/** So lange steht eine Meldung, bei der nichts zu tun ist. */
const FLUECHTIG = 8000;

/** Fehler, dessen Text der Nutzer sieht. */
class Hinderung extends Error {}

/**
 * Hält den Stammbaum in diesem Browser und den in der Ferne im Gleichklang. Der Browser ist immer zuerst dran:
 * Was hier geändert wird, bleibt erhalten, auch ohne Internet oder Anmeldung.
 */
export class Abgleich {
  private zustand: Pick<Fernzustand, "stand" | "email" | "fehler" | "streit" | "ganz" | "dort">;
  private gesichert: Verbindung["gesichert"];
  private aktuell: Stammbaum;
  private fern: Geladen | undefined;
  /** Wie `fern`, aber auch noch im Konflikt bekannt. */
  private basis: Geladen | undefined;
  private gemerkteBasis = "";
  private klaert = false;
  private ablage: Fernablage | undefined;
  private schreiber: Schreiber | undefined;
  private begruesst = false;
  private melde: (zustand: Fernzustand) => void = () => {};
  private uebernimm: (baum: Stammbaum) => void = () => {};

  constructor(
    private readonly umgebung: Umgebung,
    private lokal: Geladen,
    private verbindung: Verbindung | undefined,
  ) {
    this.aktuell = lokal.baum;
    this.zustand = { stand: "getrennt", email: verbindung?.email };
    this.gesichert = verbindung?.gesichert;
  }

  get jetzt(): Fernzustand {
    const offen = this.fern ? this.fern.baum !== this.aktuell : this.lokal.baum !== this.aktuell || this.verbindung?.lokal !== this.lokal.version;
    const { zeit, bis } = this.gesichert ?? {};
    const anzahl = offen && bis !== undefined ? this.aktuell.verlauf.filter((v) => v.zeit > bis).length : 0;
    const { dateiId, geteilt } = this.verbindung ?? {};
    const { von } = geteilt ?? {};
    return { ...this.zustand, offen, ...(von && { geteiltVon: von }), ...(dateiId && { dateiId }), ...(anzahl && { anzahl }), ...(zeit && { gesichert: zeit }) };
  }

  /** `uebernimm` tauscht den angezeigten Stammbaum gegen eine neuere Fassung aus der Ferne. */
  beobachte(melde: (zustand: Fernzustand) => void, uebernimm: (baum: Stammbaum) => void) {
    this.melde = melde;
    this.uebernimm = uebernimm;
  }

  geaendert(baum: Stammbaum) {
    if (baum === this.aktuell) return;
    this.aktuell = baum;
    this.schreiber?.speichere(baum);
    this.melde(this.jetzt);
  }

  lokalGesichert(baum: Stammbaum, version: string) {
    this.lokal = { baum, version };
    this.merke();
  }

  /**
   * Ein anderes Fenster hat in diesem Browser gespeichert, und dieses hier zeigt nun dessen Stand. `gemerkt` ist die
   * Verbindung dazu: Liegt genau dieser Stand schon in der Ferne, gilt das auch hier. Sonst lädt ihn hoch, wer zuerst
   * dazukommt; der andere merkt es an der Fassung und führt zusammen.
   */
  nimmLokal(lokal: Geladen, gemerkt: Verbindung | undefined) {
    this.lokal = lokal;
    this.aktuell = lokal.baum;
    // Läuft gerade ein Abgleich, rechnet er schon mit diesem Stand.
    if (this.zustand.stand === "verbindet" || this.klaert) return;
    const { ablage } = this;
    if (!ablage) {
      this.verbindung = gemerkt;
      this.gesichert = gemerkt?.gesichert;
      this.zustand = { ...this.zustand, email: gemerkt?.email };
    } else if (gemerkt && gemerkt.dateiId === ablage.dateiId && gemerkt.email === this.zustand.email && gemerkt.lokal === lokal.version) {
      this.schreiber?.beende();
      this.verbindung = gemerkt;
      this.gesichert = gemerkt.gesichert;
      this.fern = this.basis = { baum: lokal.baum, version: gemerkt.fern };
      this.neuerSchreiber(ablage, gemerkt.fern);
      return this.setze({ stand: "gespeichert" });
    } else {
      this.schreiber?.speichere(lokal.baum);
    }
    this.melde(this.jetzt);
  }

  /**
   * Meldet bei Bedarf an und gleicht ab. `darfTauschen` wird nach der Anmeldung gefragt: Währenddessen kann ein
   * Formular geöffnet worden sein, dem man den Stammbaum nicht unter den Händen austauschen darf.
   */
  async verbinde(darfTauschen: () => boolean = () => true): Promise<void> {
    if (this.zustand.stand === "verbindet") return;
    this.setze({ stand: "verbindet" });
    const schonAngemeldet = this.umgebung.angemeldet() && !this.umgebung.geradeAngemeldet?.();
    try {
      if (!this.umgebung.angemeldet()) await this.umgebung.meldeAn(this.verbindung?.email);
      const email = await this.umgebung.email();
      if (this.verbindung && this.verbindung.email !== email) {
        this.umgebung.meldeAb();
        // Die Anmeldung stammt aus einem anderen Fenster dieses Geräts, hier hat niemand etwas falsch gemacht.
        if (schonAngemeldet) return this.setze({ stand: "getrennt" });
        throw new Hinderung(
          `Dieser Stammbaum gehört zum Konto ${this.verbindung.email}. Angemeldet hast du dich mit ${email}. Zum Wechseln trenne zuerst in den „Einstellungen“ die Verbindung.`,
        );
      }
      if (!darfTauschen()) return this.setze({ stand: "getrennt" });
      await this.gleicheAb(email, darfTauschen);
    } catch (e) {
      this.setze({ stand: "getrennt", fehler: this.fehlertext(e) });
      if ((e as { fluechtig?: boolean }).fluechtig) {
        const { zustand } = this;
        setTimeout(() => this.zustand === zustand && this.setze({ stand: "getrennt" }), FLUECHTIG);
      }
    }
  }

  private async gleicheAb(email: string, darfTauschen: () => boolean) {
    const ablage = this.umgebung.ablage(this.verbindung?.dateiId);
    const fern = await ablage.lade();
    if (fern && !this.verbindung) await this.knuepfeAn(ablage.dateiId, email);
    if (fern && !darfTauschen()) return this.setze({ stand: "getrennt" });
    this.ablage = ablage;
    this.begruesst = false;
    this.schreiber?.beende();

    const offen = this.lokal.baum !== this.aktuell || this.verbindung?.lokal !== this.lokal.version;
    const fernNeu = this.verbindung?.fern !== fern?.version;
    const gleich = !!fern && JSON.stringify(fern.baum) === JSON.stringify(this.aktuell);
    const konflikt = !!fern && !gleich && fernNeu && offen;
    // Eine ungeklärte fremde Fassung nicht als bekannt merken, sonst würde nach dem Neuladen nicht mehr gefragt.
    this.fern = konflikt ? undefined : fern;
    // Im Konflikt bleibt der Schreiber auf der alten Fassung: Er kann dann nichts überschreiben, bis entschieden ist.
    const schreiber = this.neuerSchreiber(ablage, konflikt ? this.verbindung?.fern : fern?.version);
    this.zustand = { ...this.zustand, email };

    if (konflikt) {
      this.setze({ stand: "konflikt" });
    } else if (fern && gleich) {
      this.bestaetige({ ...fern, baum: this.aktuell });
      this.setze({ stand: "gespeichert" });
      this.merke();
    } else if (fern && fernNeu) {
      this.tausche(fern);
    } else {
      schreiber.speichere(this.aktuell);
      schreiber.nochmal();
    }
  }

  /** Nach dem Trennen dieselbe Datei: Dort weitermachen, wo beide zuletzt übereinstimmten, statt neu zu beginnen. */
  private async knuepfeAn(dateiId: string | undefined, email: string) {
    const gemerkt = await this.umgebung.basis.lade().catch(() => undefined);
    if (!gemerkt?.zuvor || gemerkt.zuvor.dateiId !== dateiId) return;
    this.verbindung = { ...gemerkt.zuvor, email };
    this.gesichert = gemerkt.zuvor.gesichert;
  }

  private neuerSchreiber(ablage: Fernablage, version: string | undefined): Schreiber {
    const schreiber = (this.schreiber = new Schreiber(ablage, version, VERZUG));
    schreiber.beobachte(
      (stand) => this.setze({ stand }),
      (baum, neu) => {
        this.bestaetige({ baum, version: neu });
        this.merke();
        this.melde(this.jetzt);
      },
    );
    return schreiber;
  }

  /**
   * Führt nach einem Konflikt beide Fassungen zusammen. Bleibt etwas zu entscheiden, steht es danach in `streit`;
   * mit den Antworten in `wahl` noch einmal rufen.
   */
  async klaere(wer: Urheber, wahl: Wahl = {}, darfTauschen: () => boolean = () => true) {
    const { ablage } = this;
    if (!ablage || this.klaert || this.zustand.stand !== "konflikt") return;
    this.klaert = true;
    try {
      const fern = await ablage.lade();
      if (!fern) throw new Unerreichbar();
      const bekannt = this.verbindung?.fern;
      const basis = this.basis?.version === bekannt ? this.basis : await this.umgebung.basis.lade().catch(() => undefined);
      if (!basis || basis.version !== bekannt) return this.setze({ stand: "konflikt", ganz: true, dort: kennzeichen(fern.baum) });
      if (!darfTauschen()) return;
      const { baum, streit } = fuehreZusammen(basis.baum, this.aktuell, fern.baum, wer, wahl);
      if (streit.length) return this.setze({ stand: "konflikt", streit });
      this.schreiber?.beende();
      this.neuerSchreiber(ablage, fern.version);
      this.fern = this.basis = fern;
      this.merke();
      this.setze({ stand: "speichert" });
      // Kommt über `geaendert` zurück und wird dann hochgeladen.
      this.uebernimm(baum);
    } catch (e) {
      // Bleibt im Konflikt, es ist also weiterhin nichts überschrieben; „Jetzt sichern“ versucht es wieder.
      this.setze({ stand: "konflikt", fehler: this.fehlertext(e) });
    } finally {
      this.klaert = false;
    }
  }

  /** Nach einem Konflikt: die Fassung aus der Ferne gilt. Die eigene wird vorher aufgehoben. */
  async nimmAndere() {
    const { ablage } = this;
    if (!ablage || !(await this.hebeAuf(ablage, "hier"))) return;
    try {
      const fern = await ablage.lade();
      this.setze({ stand: "getrennt" });
      if (!fern) return void this.verbinde();
      this.schreiber?.beende();
      this.schreiber = undefined;
      this.verbindung = { email: this.zustand.email!, dateiId: ablage.dateiId!, fern: fern.version, lokal: "", ...(this.verbindung?.geteilt && { geteilt: this.verbindung.geteilt }) };
      this.tausche(fern);
      await this.verbinde();
    } catch (e) {
      this.schreiber = undefined;
      this.setze({ stand: "getrennt", fehler: this.fehlertext(e) });
    }
  }

  /** Nach einem Konflikt: die eigene Fassung ersetzt die andere. Diese wird vorher aufgehoben. */
  async behalteEigene() {
    const { ablage } = this;
    if (!ablage || !(await this.hebeAuf(ablage, "dort"))) return;
    this.schreiber?.speichere(this.aktuell);
    await this.schreiber?.ersetzeAndereFassung();
  }

  private async hebeAuf(ablage: Fernablage, woher: "hier" | "dort"): Promise<boolean> {
    const { ganz, dort } = this.zustand;
    this.setze({ stand: "speichert" });
    try {
      const baum = woher === "hier" ? this.aktuell : (await ablage.lade())?.baum;
      if (baum) await this.umgebung.sichere(ablage, baum, woher);
      return true;
    } catch (e) {
      this.setze({ stand: "konflikt", ...(ganz && { ganz, dort }), fehler: this.fehlertext(e) });
      return false;
    }
  }

  nochmal() {
    this.schreiber?.nochmal();
  }

  /** Verwirft Wartendes, weil dieser Stand nicht mehr gilt. */
  beende() {
    this.schreiber?.beende();
    this.schreiber = undefined;
  }

  /**
   * Vergisst Konto und Datei. Der Stammbaum bleibt in diesem Browser und in der Ferne unverändert. Der letzte gemeinsame
   * Stand bleibt aufgehoben: Nur damit lässt sich beim neuen Verbinden zusammenführen, was inzwischen geändert wurde.
   */
  async trenne() {
    const { verbindung: zuvor, basis: bekannt } = this;
    this.schreiber?.beende();
    this.schreiber = this.ablage = this.fern = this.basis = this.verbindung = this.gesichert = undefined;
    this.umgebung.meldeAb();
    this.zustand = { stand: "getrennt" };
    this.melde(this.jetzt);
    this.gemerkteBasis = "";
    // Zuerst aufheben, dann vergessen: Wird das Fenster dazwischen geschlossen, ist das Gerät einfach noch verbunden.
    if (zuvor) {
      const basis = bekannt ?? (await this.umgebung.basis.lade().catch(() => undefined));
      await this.umgebung.basis.speichere(basis && { baum: basis.baum, version: basis.version, zuvor }).catch(() => {});
    }
    await this.umgebung.merke(undefined);
  }

  private tausche(fern: Geladen) {
    this.bestaetige(fern);
    this.aktuell = fern.baum;
    this.setze({ stand: "gespeichert" });
    this.uebernimm(fern.baum);
  }

  /** Diese Fassung liegt nachweislich in der Ferne. */
  private bestaetige(fern: Geladen) {
    this.fern = this.basis = fern;
    this.gesichert = { zeit: new Date().toISOString(), bis: fern.baum.verlauf.at(-1)?.zeit ?? "" };
  }

  private merke() {
    if (!this.fern || !this.ablage?.dateiId || !this.zustand.email) return;
    this.verbindung = {
      email: this.zustand.email,
      dateiId: this.ablage.dateiId,
      fern: this.fern.version,
      lokal: this.fern.baum === this.lokal.baum ? this.lokal.version : "",
      ...(this.gesichert && { gesichert: this.gesichert }),
      ...(this.verbindung?.geteilt && { geteilt: this.verbindung.geteilt }),
    };
    // Geht das schief, wird schlimmstenfalls beim nächsten Verbinden einmal zu viel nachgefragt.
    this.umgebung.merke(this.verbindung).catch(() => {});
    if (this.gemerkteBasis !== this.fern.version) {
      const { version } = this.fern;
      this.gemerkteBasis = version;
      this.umgebung.basis.speichere(this.fern).catch(() => (this.gemerkteBasis = ""));
    }
    if (!this.begruesst) {
      this.begruesst = true;
      this.umgebung.verbunden(this.ablage, this.fern.baum);
    }
  }

  private fehlertext(e: unknown): string {
    if (e instanceof Unerreichbar && this.verbindung?.geteilt) return "Der Stammbaum ist für dich nicht mehr freigegeben. Bitte frag in der Familie nach. Deine Änderungen von hier bleiben auf diesem Gerät.";
    return fehlertext(e);
  }

  private setze(neu: Omit<Abgleich["zustand"], "email">) {
    this.zustand = { email: this.zustand.email, ...neu };
    this.melde(this.jetzt);
  }
}

function fehlertext(e: unknown): string {
  if (e instanceof Hinderung || (e instanceof Error && e.name === "AnmeldungFehlt")) return e.message;
  if (e instanceof Unlesbar) return "Die Datei in Google Drive kann diese Fassung der App nicht lesen. Es wurde nichts verändert.";
  if (e instanceof Unerreichbar) {
    return "Der Stammbaum liegt nicht mehr in Google Drive. Schau dort im Papierkorb nach und hole ihn zurück, oder trenne in den „Einstellungen“ die Verbindung.";
  }
  if (e instanceof Abgemeldet) return "Die Anmeldung ist abgelaufen. Bitte verbinde dich noch einmal.";
  return "Google Drive ist gerade nicht erreichbar. Deine Änderungen sind in diesem Browser gespeichert.";
}
