/** Aufbau von stammbaum.json, siehe docs/datenmodell.md. */
export interface Stammbaum {
  schemaVersion: 12;
  meta: { titel: string; stammpersonId?: string; erstellt: string; geaendert: string };
  personen: Record<string, Person>;
  familien: Record<string, Familie>;
  medien: Record<string, Medium>;
  orte: Record<string, Ort>;
  /** Was zu einem Hof eingetragen ist; Gäste sehen es nie. Geschätztes entsteht erst beim Anzeigen. */
  hoefe?: Record<string, Hof>;
  papierkorb: PapierkorbEintrag[];
  verlauf: VerlaufEintrag[];
  ignorierteHinweise: string[];
  /** Eigene Merkzettel unter „Lücken und Fehler“; Gäste sehen sie nie. */
  fragen?: Frage[];
}

export interface Frage {
  id: string;
  text: string;
  personId?: string;
  erledigt?: true;
}

export interface Basis {
  id: string;
  rev: number;
  geaendert: string;
  geaendertVon: string;
  gedcomId?: string;
}

export type Geschlecht = "m" | "w" | "u";

/** Wie ein Kind zu einem Elternteil gehört, wenn es nicht leiblich ist. */
export type Elternart = "adoptiv" | "stief" | "pflege" | "unbekannt";

export type NamensAnlass = "heirat" | "scheidung" | "adoption" | "amtlich" | "schreibweise";

/** Ein Nachname, den die Person nicht von Anfang an trug. */
export interface Namensaenderung {
  id: string;
  name: string;
  /** Fehlt, wenn er nicht bekannt ist. */
  anlass?: NamensAnlass;
  datum?: Datum;
}

/** Seite in einem Kirchenbuch im Internet, etwa bei Matricula. */
export interface Kirchenbucheintrag {
  id: string;
  link: string;
  /** Zum Beispiel „Taufe 1887, Musterdorf“. */
  titel?: string;
}

export interface Person extends Basis {
  vorname: string;
  nachname: string;
  /** Hofname ohne „vlg.“, so wie ihn die Familie schreibt. */
  vulgoname?: string;
  rufname?: string;
  /** Geburtsname, andere Schreibweisen – so wie eingegeben, z. B. „geb. Probst“. */
  weitereNamen?: string[];
  /** Spätere Nachnamen, siehe src/model/namen.ts. */
  namen?: Namensaenderung[];
  geschlecht: Geschlecht;
  titel?: string;
  beruf?: string;
  /** Jahre zum Beruf, frei geschrieben: „1880“, „um 1910“. */
  berufVon?: string;
  berufBis?: string;
  hobby?: string;
  ausbildung?: string;
  religion?: string;
  ereignisse: Ereignis[];
  notiz?: string;
  /** Nur für die Bearbeiter: steht nie in Links, im Buch oder in der Datei für andere Programme. */
  vertraulich?: string;
  /** Besitz und Vermögen, frei geschrieben. Wie `vertraulich` nur für die Bearbeiter. */
  vermoegen?: string;
  /** Gäste sehen diese Person nicht. */
  verborgen?: true;
  /** Gäste sehen die Links nur bei Verstorbenen. */
  kirchenbuch?: Kirchenbucheintrag[];
  medienIds: string[];
  hauptfotoId?: string;
  /** Urkunden, Briefe und Ähnliches; getrennt von den Fotos, damit sie nirgends versehentlich erscheinen. */
  dokumentIds?: string[];
  /** Die Eltern, bei denen die Person im Baum steht. */
  elternFamilieId?: string;
  /** Ein zweites Elternpaar, etwa die leiblichen Eltern neben den Adoptiveltern. Steht nicht in deren `kinderIds`. */
  weitereElternFamilieId?: string;
  /** Je Elternteil, Schlüssel ist dessen Kennung; ohne Eintrag leiblich. */
  elternArt?: Record<string, Elternart>;
  familienIds: string[];
  /** Nur im Auszug für den Familien-Link: Von Lebenden fehlen die Daten mit Absicht. */
  lebt?: true;
  /** Nur im Auszug: Von dieser lebenden Person zeigt der Link das Geburtsdatum, alles Weitere fehlt mit Absicht. */
  nurGeburt?: true;
  /** Nur im Auszug für einen Zweig: Die Eltern sind eingetragen, liegen aber außerhalb. */
  elternNichtHier?: true;
}

export interface Hof extends Basis {
  /** Zugleich der Vulgoname der Leute vom Hof; darüber finden beide zusammen. */
  name: string;
  lage?: string;
  /** Hube, Keusche … */
  art?: string;
  besitz?: string;
  notiz?: string;
  medienIds: string[];
  besitzer: Besitzer[];
  /** Personen, die trotz Vulgonamen nicht als Besitzer vorgeschlagen werden. */
  keineBesitzer?: string[];
}

/** Wer den Hof von wann bis wann hatte. */
export interface Besitzer {
  id: string;
  personId?: string;
  /** Für Leute, die nicht im Stammbaum stehen; sonst der Name zur Zeit der Eingabe, falls die Person gelöscht wird. */
  name: string;
  von?: Datum;
  bis?: Datum;
  /** „an den Sohn“, „gekauft“ … */
  wie?: string;
  quelle?: string;
  vermutet?: true;
}

export interface Familie extends Basis {
  partner1Id?: string;
  partner2Id?: string;
  kinderIds: string[];
  ereignisse: Ereignis[];
  /** Ausdrücklich nicht verheiratet; fehlt, solange es niemand gesagt hat. Eine eingetragene Heirat geht vor. */
  unverheiratet?: true;
  notiz?: string;
}

export type EreignisArt =
  | "geburt"
  | "taufe"
  | "firmung"
  | "tod"
  | "begraebnis"
  | "wohnort"
  | "heirat"
  | "scheidung"
  | "sonstiges";

export interface Ereignis {
  id: string;
  art: EreignisArt;
  datum?: Datum;
  zeit?: string;
  ort?: string;
  adresse?: string;
  telefon?: string;
  ursache?: string;
  alter?: string;
  paten?: string;
  notiz?: string;
}

export interface Tag {
  j: number;
  m?: number;
  t?: number;
}

export interface Datum {
  /** Originaleingabe, wird immer behalten. */
  text: string;
  art: "genau" | "um" | "vor" | "nach" | "zwischen" | "freitext";
  von?: Tag;
  bis?: Tag;
}

export interface Medium extends Basis {
  dateiname: string;
  altPfad?: string;
  titel?: string;
  datum?: Datum;
  /** Nur bei Dokumenten; fehlt bei Fotos. */
  dokument?: Dokument;
}

export interface Dokument {
  art: "urkunde" | "brief" | "sterbebild" | "ton" | "anderes";
  /** Bilder liegen wie Fotos in den Sammeldateien, alles andere als eigene Datei im Ordner „Dokumente“. */
  format: "bild" | "pdf" | "ton";
  /** Größe der Originaldatei in Bytes. */
  groesse: number;
  /** Gäste dürfen es sehen. */
  frei?: true;
}

export interface Ort {
  name: string;
  lat?: number;
  lon?: number;
  quelle: "nominatim" | "hand";
}

export interface PapierkorbEintrag {
  geloescht: string;
  von: string;
  art: "person" | "familie" | "medium" | "hof";
  daten: unknown;
  /** Was bei Kindern über diese Eltern stand; kommt beim Wiederherstellen zurück. */
  eltern?: Record<string, Pick<Person, "elternFamilieId" | "weitereElternFamilieId" | "elternArt">>;
}

/**
 * Werte vor einer Änderung. Je Datensatz nur die geänderten Felder; null heißt, dass es das Feld oder den ganzen
 * Datensatz nicht gab.
 */
export interface Rueckweg {
  meta?: { titel?: string; stammpersonId?: string | null };
  personen?: Record<string, Record<string, unknown> | null>;
  familien?: Record<string, Record<string, unknown> | null>;
  medien?: Record<string, Record<string, unknown> | null>;
  hoefe?: Record<string, Record<string, unknown> | null>;
}

export interface VerlaufEintrag {
  zeit: string;
  von: string;
  text: string;
  /** Was sich geändert hat, für die Anzeige. */
  details?: string[];
  /** Betroffene Personen. */
  personen: string[];
  /** Gelöschte Fotos; ihre Bilder dürfen aus den Sammeldateien verschwinden. */
  geloescht?: string[];
  /** Fehlt bei älteren Einträgen, damit die Datei klein bleibt. */
  zurueck?: Rueckweg;
}
