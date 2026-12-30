import { createContext, useContext, useSyncExternalStore } from "react";
import type { Fernzustand } from "@/drive/abgleich";
import type { Bearbeiter } from "@/drive/bearbeiter";
import type { Ergaenzungen, Anfrage, Entscheide, NeueAnfrage, OffeneAntwort, Vertrauter } from "@/drive/ergaenzungen";
import type { Familienlink, GeaenderteGeschichten, Linkangaben } from "@/drive/familienlink";
import type { Sicherung } from "@/drive/sicherung";
import type { Hinweis } from "@/gedcom/import";
import type { Mitbauangaben, Schlitz } from "@/lib/paket";
import type { Neuigkeit } from "@/model/beitrag";
import type { Urheber, Verwandtschaft } from "@/model/bearbeiten";
import type { Fundeintrag, Fundstand } from "@/model/funde";
import type { Auftrag, Leseauftrag } from "@/model/lesung";
import type { Person, Stammbaum } from "@/model/typen";
import type { Fotos } from "@/speicher/fotos";
import type { Speicherstand } from "@/speicher/schreiber";

export interface DriveZugang extends Fernzustand {
  verbinde: () => void;
  trenne: () => void;
  /** Vorhandene Sicherungen, neueste zuerst. */
  sicherungen: () => Promise<Sicherung[]>;
  sichereJetzt: () => Promise<void>;
  /** Sichert zuerst den jetzigen Stand und setzt dann den gesicherten ein. */
  stelleWiederHer: (sicherung: Sicherung) => Promise<void>;
  /** PDF oder Ton zu einem Dokument, das noch nicht in diesem Browser liegt. */
  holeDatei: (medienId: string) => Promise<Blob | undefined>;
  /** Wer mitarbeiten darf; nur für den Eigentümer. */
  bearbeiter: {
    lade: () => Promise<Bearbeiter[]>;
    /** Kennungen der gemeinsamen Dateien, für den Einladungslink. */
    dateien: () => Promise<string[]>;
    ladeEin: (email: string) => Promise<void>;
    ladeAus: (email: string) => Promise<void>;
  };
  familienlink: {
    /** Geschichten, die auf eine neue Freigabe warten, soweit schon nachgesehen. */
    geaenderte: GeaenderteGeschichten[];
    /** `undefined`, solange es keinen gibt. `kennung` wie bei `kennungVon`; ohne sie der Link für alles. */
    lade: (kennung?: string) => Promise<Familienlink | undefined>;
    /** Der Link für alles, die Links für einzelne Zweige und die Mitbau-Links. */
    alle: () => Promise<Familienlink[]>;
    speichere: (angaben: Linkangaben) => Promise<Familienlink>;
    schalteAb: (kennung?: string) => Promise<void>;
    /** Nur der Eigentümer der Daten darf teilen. */
    darf: () => Promise<boolean>;
  };
  ergaenzungen: {
    /** Antworten, die noch niemand angesehen hat, soweit schon abgeholt. */
    neue: number;
    /** Was über Mitbau-Links gekommen ist und noch wartet, je Person. */
    vertraute: Vertrauter[];
    /** `undefined`, wenn der Stammbaum jemand anderem gehört: Nur der Eigentümer verschickt Bitten. */
    lade: () => Promise<Ergaenzungen | undefined>;
    /** Prüft den Code beim Briefkasten und merkt ihn sich. */
    verbinde: (code: string) => Promise<Ergaenzungen>;
    bitte: (neu: NeueAnfrage) => Promise<Anfrage>;
    /** Holt neue Antworten aus dem Briefkasten nach Google Drive. */
    hole: () => Promise<Ergaenzungen>;
    oeffne: (geheim: string) => Promise<OffeneAntwort>;
    /** `neuigkeit`: was Gäste unter „Neu in der Familie“ davon sehen. */
    erledige: (geheim: string, neuigkeit?: Neuigkeit) => Promise<void>;
    entscheide: (mitbauId: string, was: Entscheide) => Promise<void>;
    legeNochmalVor: (brief: string) => Promise<Ergaenzungen>;
    entferneNeuigkeit: (brief: string) => Promise<Ergaenzungen>;
    zieheZurueck: (geheim: string) => Promise<Ergaenzungen>;
  };
  /** Funde aus einer Recherche, noch nicht im Stammbaum. */
  funde: {
    /** Soweit schon geladen, für die Vorschläge an den Lücken. */
    stand?: Fundstand;
    /** `undefined`, wenn der Stammbaum jemand anderem gehört. */
    lade: () => Promise<Fundstand | undefined>;
    aendere: (wandle: (stand: Fundstand) => Fundstand) => Promise<Fundstand>;
    /** Bilder mit Abschrift ablegen; vor den Funden, die darauf verweisen. */
    legeEintraege: (eintraege: Record<string, Fundeintrag>, onFortschritt: (fertig: number, von: number) => void) => Promise<void>;
    /** `undefined`, wenn das Bild nicht in Drive liegt. */
    eintrag: (schluessel: string) => Promise<Fundeintrag | undefined>;
  };
  /** Einträge aus Kirchenbüchern, die jemand vorliest. Zugang ist der Code des Briefkastens. */
  lesen: {
    /** Soweit schon nachgesehen, die ältesten zuerst. */
    auftraege: Leseauftrag[];
    /** `undefined`, solange der Briefkasten nicht verbunden ist. */
    lade: () => Promise<Leseauftrag[] | undefined>;
    gib: (auftrag: Auftrag, bild: Blob) => Promise<void>;
    bild: (id: string) => Promise<Blob>;
    entferne: (id: string) => Promise<void>;
  };
}

export interface Mitbauen {
  /** Der Stammbaum ohne die eigenen Vorschläge. */
  echt: Stammbaum;
  /** Vorgeschlagene Personen, noch nicht übernommen, und aus welchem Brief sie kommen. */
  eigene: ReadonlyMap<string, string>;
  /** Was in ihrem Kästchen steht. */
  marke: (eigenId: string) => string;
  /** Fenster zum Eintragen an einer Lücke; nur bei Gästen, der Eigentümer trägt selbst ein. */
  fuelle?: (luecke: Luecke) => void;
  /** Zeigt, was zu dieser Person geschickt wurde. */
  zeige: (eigenId: string) => void;
  /** Mitbau-Link: Auch an vorgeschlagenen Personen geht es weiter, sie lassen sich wählen wie alle anderen. */
  weiter?: true;
}

/** Was an einer Stelle fehlt. */
export interface Luecke {
  person: Person;
  art: Verwandtschaft | "geschwister" | "geburt" | "tod";
  familieId?: string;
}

/** Der Hinweis danach nennt den Papierkorb. */
export interface Geloescht {
  /** Seite, zu der „Rückgängig“ zurückführt, wenn man inzwischen woanders steht. */
  seite?: string;
}

export interface Stand {
  baum: Stammbaum;
  /** Text der letzten Änderung, solange sie sich rückgängig machen lässt. */
  letzteAenderung?: string;
  aendere: (text: string, wandle: (baum: Stammbaum, urheber: Urheber) => Stammbaum, geloescht?: Geloescht) => void;
  /** Gesetzt, wenn die letzte Änderung etwas gelöscht hat. */
  geloescht?: Geloescht;
  /** Tauscht den ganzen Stammbaum samt Prüfliste, etwa nach dem Einlesen. Ohne `hinweise` ist es derselbe in anderem Stand: Prüfliste und Verlauf bleiben. */
  ersetze: (text: string, baum: Stammbaum, hinweise?: Hinweis[]) => void;
  rueckgaengig: () => void;
  /** Nimmt den Hinweis auf die letzte Änderung weg; danach ist sie nicht mehr rückgängig zu machen. */
  schliesseAenderung: () => void;
  urheber: () => Urheber;
  /** Offene Punkte aus dem Einlesen. */
  hinweise: Hinweis[];
  hakeAb: (hinweis: Hinweis) => void;
  /** Zuletzt angesehene Personen, neueste zuerst. */
  zuletzt: string[];
  merkeAngesehen: (personId: string) => void;
  /** Erfundene Familie zum Ausprobieren; nichts davon wird gespeichert. */
  beispiel: boolean;
  /** Gesetzt, wenn jemand über den Familien-Link nur liest; `zeit` ist der Stand der Daten, `schlitz` nimmt Vorschläge an. */
  gast?: { zeit: string; schlitz?: Schlitz; neuigkeiten?: Neuigkeit[]; mitbau?: Mitbauangaben };
  /** Wo Vorgeschlagenes gestrichelt mit zu sehen ist: `baum` enthält es dort. */
  mitbauen?: Mitbauen;
  /** Zwischen Beispiel und eigenem Stammbaum wechseln. */
  wechsle: () => void;
  speicherstand: Speicherstand;
  speichereNochmal: () => void;
  fotos: Fotos;
  /** Google Drive; fehlt beim Beispiel. */
  drive?: DriveZugang;
}

/** Adresse des Bildes zu einem Medium, sobald es in diesem Browser liegt. */
export function useFoto(medienId: string | undefined): string | undefined {
  const fotos = useContext(StandKontext)?.fotos;
  return useSyncExternalStore(fotos?.beobachte ?? nichts, () => fotos?.adresse(medienId));
}

const nichts = () => () => {};

export const StandKontext = createContext<Stand | null>(null);

export function useStand(): Stand {
  const stand = useContext(StandKontext);
  if (!stand) throw new Error("StandAnbieter fehlt");
  return stand;
}
