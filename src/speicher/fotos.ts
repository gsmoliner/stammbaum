/** Ein Foto in diesem Browser. */
export interface Fotoeintrag {
  /** Kennung des Mediums im Stammbaum. */
  id: string;
  /** Anzeigefassung. */
  klein: Blob;
  /** Die Anzeigefassung liegt noch nicht in Google Drive. */
  offen: boolean;
  /** Bild in voller Größe; nur bis es in Google Drive liegt. */
  original?: {
    daten: Blob;
    name: string;
    /** Aus einer Sicherung: Vielleicht liegt es schon in Google Drive, dann nicht noch einmal hochladen. */
    pruefe?: boolean;
  };
}

export interface Fotolager {
  alle(): Promise<Fotoeintrag[]>;
  lege(eintraege: Fotoeintrag[]): Promise<void>;
}

const imArbeitsspeicher: Fotolager = { alle: async () => [], lege: async () => {} };

/** Bilder zu den Medien des Stammbaums. Welche Bilder zu wem gehören, steht nur im Stammbaum. */
export class Fotos {
  private eintraege = new Map<string, Fotoeintrag>();
  private adressen = new Map<string, string>();
  private zuhoerer = new Set<() => void>();
  private geoeffnet: Promise<void> | undefined;

  constructor(private readonly lager: Fotolager = imArbeitsspeicher) {}

  oeffne(): Promise<void> {
    this.geoeffnet ??= this.lager.alle().then((alle) => this.setze(alle));
    // Ohne Bilder bleibt die App benutzbar; beim nächsten Mal erneut versuchen.
    this.geoeffnet.catch(() => (this.geoeffnet = undefined));
    return this.geoeffnet;
  }

  /** Holt, was ein anderes Fenster inzwischen abgelegt oder schon nach Google Drive gebracht hat. */
  async schauNach(): Promise<void> {
    const neu = (await this.lager.alle()).flatMap((e) => {
      const da = this.eintraege.get(e.id);
      if (!da) return [e];
      return (da.offen || da.original) && !e.offen && !e.original ? [{ ...e, klein: da.klein }] : [];
    });
    if (neu.length) this.setze(neu);
  }

  readonly beobachte = (ruf: () => void) => {
    this.zuhoerer.add(ruf);
    return () => void this.zuhoerer.delete(ruf);
  };

  adresse(id: string | undefined): string | undefined {
    return id && this.adressen.get(id);
  }

  eintrag(id: string): Fotoeintrag | undefined {
    return this.eintraege.get(id);
  }

  hat(id: string): boolean {
    return this.eintraege.has(id);
  }

  alle(): Fotoeintrag[] {
    return [...this.eintraege.values()];
  }

  /** Bilder, von denen noch etwas nach Google Drive muss. */
  offene(): Fotoeintrag[] {
    return this.alle().filter((e) => e.offen || e.original);
  }

  readonly anzahlOffen = () => this.offene().length;

  /** Erst dauerhaft ablegen, dann anzeigen: Was man sieht, ist auch gespeichert. */
  async lege(eintraege: Fotoeintrag[]): Promise<void> {
    if (!eintraege.length) return;
    await this.lager.lege(eintraege);
    this.setze(eintraege);
  }

  private setze(eintraege: Fotoeintrag[]) {
    for (const e of eintraege) {
      if (this.eintraege.get(e.id)?.klein !== e.klein) {
        const alt = this.adressen.get(e.id);
        if (alt) URL.revokeObjectURL(alt);
        this.adressen.set(e.id, URL.createObjectURL(e.klein));
      }
      this.eintraege.set(e.id, e);
    }
    this.zuhoerer.forEach((ruf) => ruf());
  }
}
