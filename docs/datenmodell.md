# Datenmodell

## Ablage in Google Drive (Konto des Eigentümers)
```
Stammbaum/                      ← von der App angelegt; dieser Ordner wird für Bearbeiter freigegeben
├── stammbaum.json              ← alle Daten (eine Datei)
├── fotos-1.json … fotos-8.json ← alle Anzeigefassungen, gesammelt
├── familien-link.bin           ← verschlüsselter Auszug für Gäste, für alle mit Adresse lesbar
├── familien-link.json          ← Passwort, freigegebene Geschichten, Zeitpunkt; nur für den Eigentümer
│                                 dazu `lebende?: "name" | "daten" | "alles"` und `ausgenommen?: string[]` (Personen)
│                                 und `texte?: Record<Person, Text>`: die Geschichten in der freigegebenen Fassung
├── familien-link-<Person>.*    ← dasselbe je geteiltem Zweig, zusätzlich `zweig: { personId, vorfahren? }`
├── ergaenzungen.json           ← Bitten an Verwandte, private Schlüssel, Code des Briefkastens; nur für den Eigentümer
├── ergaenzung-….bin            ← abgeholte Antworten, verschlüsselt; bis 30 Tage nach dem Bearbeiten
├── funde.json                  ← Funde einer Recherche und was darüber entschieden ist; nur für den Eigentümer
├── fund-<recherche>~<id>.json  ← dazu je ein Bild aus dem Kirchenbuch mit Abschrift, erst beim Ansehen geladen
├── Fotos/                      ← Originale in voller Größe unter ihrem Dateinamen
├── Dokumente/                  ← Originale der Dokumente, ebenso
└── Sicherungen/
    ├── stammbaum-JJJJ-MM-TT-HHMM.json
    └── stammbaum-JJJJ-MM-TT-HHMM.ged   (mit `-hier` oder `-dort`: nicht gewählte Fassung nach einem Konflikt)
```
### Fotos
```ts
interface Sammlung { schemaVersion: 1; fotos: Record<string /* Medium.id */, { art: string; daten: string /* Base64 */ }>; }
```
- Anzeigefassung: JPEG, längste Seite höchstens 1600 px, ohne Kameradaten. Die App zeigt nur diese.
- Die acht Sammeldateien legt **nur der Eigentümer** an (Grund in `entscheidungen.md`). In welcher ein Foto liegt,
  errechnet `sammlungVon` aus der Kennung; die Zahl 8 und die Rechnung dürfen sich daher nicht ändern.
- Hochladen: Sammeldatei unmittelbar vorher lesen, ergänzen, schreiben. Fehlt ein Foto dort trotzdem, das ein Gerät
  noch hat, lädt dieses Gerät es wieder hoch.
- Originale tragen in `appProperties.medium` die Kennung des Mediums. Beim Löschen eines Fotos bleiben sie liegen.
- Im Browser liegen die Bilder in IndexedDB (`fotos`), das Original nur bis es in Drive ist.
- Dokumente liegen ebenso, Bilder davon größer (2400 px). PDF und Ton über 2 MB kommen nicht in die Sammeldateien:
  Ein Gerät holt sie erst beim Öffnen über `appProperties.medium`. Das kann nur, wer sie abgelegt hat (`drive.file`).
- Zu jedem Foto steht in `stammbaum.json` ein `Medium`; gibt es dazu kein Bild, ist nur der Name aus WinAhnen bekannt.

### Familien-Link
- `familien-link.bin`: Kennung `FAM1`, Salz (16 Bytes), Startwert (12), dann AES-GCM; Schlüssel aus dem Passwort per
  PBKDF2-SHA-256 mit 600.000 Runden (`src/lib/tresor.ts`). Darin ein Kopf als JSON (`schemaVersion`, Zeitpunkt,
  Stammbaum-Auszug, Liste der Fotos) und die Bilder hintereinander (`src/lib/paket.ts`).
- Der Auszug hat die Form von `Stammbaum`, Lebende tragen `lebt: true`. Was hinausdarf, steht in `src/model/auszug.ts`.
- Adresse: `#/f/<Datei-ID>`. Sie bleibt beim Aktualisieren gleich; nach dem Abschalten ist die Datei gelöscht.

### Ergänzungen
- Adresse: `#/e/<Geheimnis>` (16 Zufallsbytes). Per HKDF folgen daraus die Kennung im Briefkasten und der Schlüssel für
  das Formular (`src/lib/umschlag.ts`). Der Teil nach `#` geht nie an einen Server.
- Das Formular enthält einen öffentlichen Schlüssel (ECDH, P-256). Damit verschlüsselt der Browser die Antwort; öffnen
  kann sie nur der private Schlüssel in `ergaenzungen.json`.
- Briefkasten (`functions/api/briefkasten/[[weg]].ts`, Cloudflare KV): `bitte:<Kennung>` und `antwort:<Kennung>`, beide
  verfallen nach 30 Tagen. Schreiben ohne Code geht nur zu einer offenen Bitte, höchstens 20 Mal und 8 MB.
- **Vorschläge aus dem Familien-Link:** Je Link ein Schlitz `familie:<Kennung>` (ein Jahr, die App des Eigentümers verlängert
  ihn monatlich), darin je Vorschlag `brief:<Kennung>:<Brief>` (30 Tage, höchstens 3 MB) und je Tag ein Zähler
  `zahl:<Kennung>:<Datum>` (höchstens 50 und zusammen 25 MB). Kennung und öffentlicher Schlüssel stehen verschlüsselt in `familien-link.bin`
  (`schlitz`), die Kennung auch in `familien-link.json`; `vorschlaege: false` dort heißt abgeschaltet.
  - `ergaenzungen.json` führt dazu `postfaecher` mit den privaten Schlüsseln. Abgeholte Briefe stehen unter `anfragen` mit
    `vorschlag: { von?, postfach }`; `geheim` ist dort die Kennung des Briefs. Die Antwort trägt zusätzlich `personId`, `von`
    und `quelle`. Alles freiwillige Felder, daher bleibt es bei `schemaVersion` 1.
  - `neuigkeiten` in `ergaenzungen.json`: übernommene Beiträge für „Neu in der Familie“ (`brief`, `zeit`, `von`, `personId`, `was`), die
    letzten 30. Der Link enthält sie ohne `brief`, dazu `erledigt` (Kennungen entschiedener Briefe). `beitraege` in `familien-link.json`
    merkt, welchen Stand davon der Link kennt; weicht er ab, wird der Link erneuert.
  - Beim Gast: `beitraege-<Datei-ID>` im `localStorage`, ohne „Auf diesem Gerät merken“ im `sessionStorage`; „Verlassen“ löscht es.
  - `elternNichtHier` an einer Person (nur im Auszug): Die Eltern sind eingetragen, liegen aber außerhalb des Zweigs.
  - `familieId` bei einer fehlenden Person: in welcher Partnerschaft das Kind angetippt wurde. Kommt von außen und reiht nur die Vorschläge.
  - **Mitbau-Link:** `mitbau-link-<id>.json/.bin`, aufgebaut wie der Familien-Link, dazu `mitbau: { id, name }`. Eigener Dateianfang, weil eine
    ältere Fassung der App ihn sonst für den Link für alles hielte. Der Schlitz trägt bei Cloudflare die Metadaten `vertraut` (Brief bis 8 MB, 200 Briefe
    und 60 MB je Tag); setzen kann sie nur, wer den Code hat. Der Code steht weder im Link noch im Paket.
  - Briefe bauen aufeinander auf (`laufe` in `src/model/mitbau.ts`): Eine neue Person heißt überall `p_<Brief>_<Angabe>`, eine neue Familie `f_…`,
    ein Foto `m_…`, auch nach dem Übernehmen. `gleich` im Postfach ordnet Vorgeschlagene, die es schon gab, der vorhandenen Person zu.
  - An der Anfrage: `vorschlag.mitbau`, `entschieden` (je Angabe `ja` oder `nein`), `zurueckgenommen`. Ein Brief mit `zurueck` nimmt einen früheren zurück.
  - `nurGeburt` an einer Person (nur im Auszug): Von dieser Lebenden zeigt der Link das Geburtsdatum, sonst nichts.
  - Nach dem Abschalten nimmt der Schlitz nichts mehr an; die App leert ihn noch einen Tag lang.
- Abholen: erst in Drive ablegen, dann im Briefkasten löschen. Damit gilt auch der Link nicht mehr.
- Eine Scheidung steht in der Antwort bei der Ehe: `geschieden: true`, dazu freiwillig `scheidungsdatum`, `scheidungsort` und `familieId`. Ohne Datum und
  Ort der Hochzeit ist nur die Scheidung gemeint. „Verstorben“ ist das Feld `verstorben` mit dem Wert `ja`, bei fehlenden Verwandten `verstorben: true`.
  Eine ältere Fassung der App übergeht diese Angaben; `schemaVersion` der Antwort bleibt 1.
- Namen nach der Heirat stehen in der Antwort als `nameDanach` und `partnerDanach`; `=` heißt „Wie bisher“. Beide Felder
  und `nameDanach` im Formular sind freiwillig, daher bleibt es bei `schemaVersion` 1 und alte Links gelten weiter.
- Antworten kommen von außen: `liesAntwort` übernimmt nur bekannte Felder, Bilder werden neu gezeichnet.

### Funde
- `funde.json`: `Fundstand` in `src/model/funde.ts` (`schemaVersion` 1) mit `bekannte`, `funde`, `entscheidungen` (je Fund `uebernommen`,
  `spaeter` oder `verworfen`, dazu `personId`) und `zuordnung` (von Hand gewählte Person). Kennungen heißen `<recherche>:<id>`.
- Steht ein Fund als übernommen da, die Person aber nicht im Stammbaum, ist er nach „Rückgängig“ wieder offen; liegt sie im Papierkorb, gilt er
  als verworfen. Bei einem Fund, der nur Links zum Kirchenbuch bringt, gilt dasselbe, wenn keiner davon mehr bei der Person steht (`kirchenbuch`, `vertraulich`).
- Eingelesen wird eine JSON-Datei, Beispiel `tests/fixtures/funde-muster.json`: `format: "ahnenbuch-funde"`, `schemaVersion: 1`, `recherche`,
  `stand`, `bekannte` (Personen im Stammbaum, nur zum Wiederfinden) und `funde`. Jeder Fund ist eine Person: entweder neu mit `zu` und
  `rolle` (Bezug ist ein Bekannter oder ein anderer Fund) oder eine Ergänzung mit `person`. Dazu `angaben`, `heirat`, `sicherheit`,
  `passt`, `abweichend`, `anmerkung`, `quellen`; `nurHinweis` für einen bloßen Link.
- **Bilder mit Abschrift** (freiwillig): `eintraege` in der Datei, höchstens 400, je Schlüssel `{ bild, widerspruch?, lesung }` mit `bild` als `data:`-Adresse
  (JPEG, PNG oder WebP, höchstens 3 Millionen Zeichen) und `lesung` wie bei den Leseaufträgen (`liesLesung`); die Abschrift steht in `felder`, heutiges
  Deutsch in `text`. Eine Quelle verweist mit `eintrag` darauf, mehrere dürfen dasselbe Bild meinen. `textZu` (freiwillig) sagt,
  von wem der Text handelt: `fund` oder `bezug` (`zu`); ohne kommt er in keine Lebensgeschichte. In Drive liegt jedes in
  `fund-<recherche>~<id>.json`; `appProperties.pruefsumme` (SHA-256) erspart das neue Hochladen. Zuerst die Bilder, dann `funde.json`. Eine ältere App übergeht beides.
- „Abweichung“ in der Übersicht wird berechnet (`weichtAb`): Datum oder Ort einer Ergänzung widerspricht dem Stammbaum, oder es gibt einen
  Hinweis mit Anmerkung. Gibt es zur Person selbst nichts oder nur Links, zählt bei den Eltern der Wortlaut „im Stammbaum steht …“ oder „im Stammbaum der <Datum>“ in `abweichend`.
- Eine spätere Datei mit derselben `recherche` ersetzt die frühere, Entscheidungen bleiben. `liesFunde` übernimmt nur Bekanntes und nennt,
  was es auslässt.

### Bedienprotokoll und Vorschläge
- `functions/api/nutzung/[[weg]].ts` benutzt Speicher und Code des Briefkastens: `nutzung:<Gerät>:<Datum>:<Stammbaum>` (ein Eintrag je
  Gerät, Tag und Stammbaum, wird immer ganz ersetzt) und `vorschlag:<Kennung>:<Stammbaum>`. AES-GCM, Schlüssel per HKDF aus `BRIEFKASTEN_CODE`;
  Verfall nach 30 Tagen. Nach einem Wechsel des Codes ist Älteres nicht mehr lesbar.
- Der Inhalt eines Tages ist mit gzip verkleinert (etwa ein Fünftel), beim Schließen des Fensters unter 60 KB unverkleinert. `GET /api/nutzung` nennt nur, welche
  Tage es gibt, dazu die Vorschläge; `GET /api/nutzung/tag/<Gerät>/<Datum>/<Stammbaum>` liefert einen Tag. Ausgepackt wird in der App.
- Schreiben und Löschen eines Geräts nur mit einem gültigen Google-Zugang dieser App (`tokeninfo`, `aud`), Lesen nur mit Code.
- `<Stammbaum>` sind 16 Byte der SHA-256-Prüfsumme aus der Drive-Kennung der Datei: auf jedem Gerät dieselbe, nirgends abgelegt, nicht
  zurückrechenbar. Er fehlt bei Fassungen vor der Trennung und solange noch kein Stammbaum angelegt ist. Der Dienst ergänzt ihn beim Lesen,
  wenn das Gerät nur bei einem einzigen vorkommt (`ordneZu`, `src/model/aufzeichnung.ts`); alles andere zeigt die Auswertung als „Früher“.
- `DELETE /api/nutzung/stammbaum/<Stammbaum>` (nur mit Code) löscht nur dessen Einträge und merkt den Zeitpunkt in
  `nutzung-geleert:<Stammbaum>` und `nutzung-geleert:<Gerät>`; `nutzung-mehrere:<Gerät>` hält fest, dass das Gerät bei mehreren war.
- `DELETE /api/nutzung` (nur mit Code) löscht alle `nutzung:` und `vorschlag:` und merkt in `nutzung-geleert` den Zeitpunkt (30 Tage).
  Geräte schicken immer den ganzen Tag; was davon älter ist, lässt der Dienst weg. Verkleinertes kürzt er nicht: Beginnt es
  (Kopf `X-Ab`) vor dem Löschen, antwortet er mit 409 und `X-Geleert`, und das Gerät kürzt selbst.
- Gesendet wird alle 5 Minuten, wenn es Neues gibt, und beim Verlassen, höchstens alle 2 Minuten. Je Tag höchstens 16.000 Einträge; ab 12.000
  entfallen Mausbewegung, Sicht und Tippen ins Leere.
- Aufbau: `Tagesprotokoll` und `Vorschlag` in `src/model/nutzung.ts`. Im Browser: `localStorage` `nutzung` (ein/aus, zufällige
  Gerätekennung), `nutzung-tage` (noch nicht Abgeschicktes, heutiger Tag; Schlüssel `Datum/Stammbaum`), `nutzung-neu` (die letzten bis zu 100 Einträge), `nutzung-vorschlaege` (wartende
  Vorschläge), `nutzung-namen` (wie der Verwalter die Stammbäume nennt, wird nie übertragen).

### Leseaufträge
- `functions/api/lesen/[[weg]].ts`, im Speicher des Briefkastens: `lesen-bild:<Kennung>` (JPEG, längste Seite 2400 px),
  `lesen-auftrag:<Kennung>` und `lesen-antwort:<Kennung>`. AES-GCM, eigener Schlüssel per HKDF aus `BRIEFKASTEN_CODE`; Verfall nach 30 Tagen.
  `lesen-zahl:<Datum>` zählt die Antworten eines Tages (Wien). Höchstens 20 Aufträge zugleich, 5 Antworten am Tag.
- Zwei Zugänge: Der Eigentümer (`X-Code`, Code des Briefkastens) legt an, holt und löscht. Der Vorleser (`Authorization: Bearer`,
  `LESE_CODE`) sieht nur offene Aufträge samt Bild und legt Antworten ab; an Briefkasten und Bedienprotokoll kommt er nicht.
  Sind beide Codes gleich, bleibt der Dienst gesperrt. `X-Lesen-Fehlt` nennt, was in der Einrichtung fehlt.
- Vorleser: `GET /offen` (204, wenn nichts zu tun ist), `GET /bild/<Kennung>`, `PUT /antwort/<Kennung>` (400 mit `fehler`, wenn etwas nicht passt).
- Aufbau: `Auftrag` und `Lesung` in `src/model/lesung.ts`; `liesLesung` prüft im Dienst und nimmt nur Bekanntes an. Im Auftrag stehen
  Name, Lebensdaten, Eltern und Partner der Person, aber niemand, der noch leben könnte.
- `Lesung.felder`: nummerierte Stellen im Foto, je mit Rechtecken `[links, oben, rechts, unten]` in Tausendsteln der Bildbreite und -höhe;
  `zu` nennt die Angaben, die dort stehen (wie bei `unsicher`; „taufe“ gilt für alle Angaben zur Taufe).
- „Fertig“ zeichnet daraus ein Bild (`src/lib/lesebild.ts`) und legt es als Dokument `m_lesung_<Kennung>` zur Person. An dieser Vorsilbe
  erkennt die App, dass Gäste es nicht sehen dürfen (`hindernisFuerGaeste`).
- `src/model/lesungspunkte.ts` macht daraus einzelne Punkte, mit denselben Bausteinen wie bei den Funden. „Stimmt“ steht danach im
  Stammbaum; „Stimmt nicht“ merkt sich nur das Gerät (`localStorage` `lesung-nein:<Kennung>`).

Die App merkt sich Konto, Datei-ID und zuletzt abgeglichene Fassung lokal (IndexedDB). Fehlen sie, sucht sie per
`files.list` nach der Datei `stammbaum.json` (bei `drive.file` nur sichtbar, wenn von der App angelegt oder per
Picker gewählt).

### Gemeinsam bearbeiten
- Adresse: `#/gemeinsam/<Datei-ID>.<Datei-ID>…`, zuerst `stammbaum.json`, dann `fotos-1.json` bis `fotos-8.json`.
- Der geteilte Stammbaum liegt im Browser in der eigenen Datenbank `stammbaum-geteilt`; `localStorage.bestand` sagt,
  welcher offen ist. `verbindung.geteilt` hält den Namen des Eigentümers und die Kennungen der Sammeldateien, weil ein
  Bearbeiter den Ordner nicht sieht.

## stammbaum.json
```ts
interface Stammbaum {
  schemaVersion: 12;                        // 2 seit 0.17.0: Verlauf · 3 seit 0.18.0: Dokumente · 4 seit 0.24.0: Vertrauliches · 5 seit 0.30.0: Namen · 6 seit 0.46.0: offene Fragen · 7 seit 0.61.0: Kirchenbuch · 8 seit 0.71.0: Vulgoname · 9 seit 0.73.0: Höfe · 10 seit 0.86.0: Hobby · 11 seit 0.87.0: Art der Elternschaft · 12 seit 0.108.0: Nicht verheiratet
  meta: { titel: string; stammpersonId?: string; erstellt: string; geaendert: string };
  personen: Record<string, Person>;
  familien: Record<string, Familie>;
  medien: Record<string, Medium>;
  orte: Record<string, Ort>;               // `ortsschluessel` (klein, ohne Hausnummer) → Koordinaten
  papierkorb: PapierkorbEintrag[];          // 30 Tage
  verlauf: VerlaufEintrag[];                // Änderungsverlauf, gekürzt auf die letzten 2000
  ignorierteHinweise: string[];             // „Passt so“ bei Lücken und Fehlern: Art, Personen und beanstandete Werte
  hoefe?: Record<string, Hof>;              // nur Eingetragenes; Geschätztes entsteht beim Anzeigen (`src/model/hoefe.ts`). Nie für Gäste, nicht im GEDCOM
  fragen?: Frage[];                         // eigener Merkzettel; nie im Familien-Link, nicht im GEDCOM, nicht im Verlauf
}

interface Hof extends Basis {                // gehört über `name` zu `Person.vulgoname`
  name: string; lage?: string; art?: string; besitz?: string; notiz?: string;
  medienIds: string[];
  besitzer: Besitzer[];
  keineBesitzer?: string[];                 // Personen, die nicht mehr vorgeschlagen werden
}
// `name` gilt, wenn die Person nicht im Stammbaum steht. Ohne `vermutet`: bestätigt.
interface Besitzer { id: string; personId?: string; name: string; von?: Datum; bis?: Datum; wie?: string; quelle?: string; vermutet?: true }

interface Frage { id: string; text: string; personId?: string; erledigt?: true }

interface Basis {                           // jeder Datensatz
  id: string;                               // stabil, z. B. "p_8f3k2…" (nie wiederverwenden)
  rev: number;                              // +1 je Änderung
  geaendert: string;                        // ISO-Zeit
  geaendertVon: string;                     // E-Mail des Bearbeiters; ohne Anmeldung "lokal", beim Einlesen "import"
  gedcomId?: string;                        // Herkunft beim Import, z. B. "@I123@"
}

interface Person extends Basis {
  vorname: string; nachname: string;
  vulgoname?: string;                           // Hofname ohne „vlg.“ (`src/model/vulgo.ts`)
  rufname?: string; weitereNamen?: string[];   // frei: „geb. …“
  // Spätere Nachnamen der Reihe nach (`src/model/namen.ts`); `nachname` bleibt der Name im Baum. Ohne anlass: nicht bekannt.
  namen?: { id: string; name: string; anlass?: "heirat" | "scheidung" | "adoption" | "amtlich" | "schreibweise"; datum?: Datum }[];
  geschlecht: "m" | "w" | "u";
  titel?: string; beruf?: string; berufVon?: string; berufBis?: string; hobby?: string; ausbildung?: string; religion?: string;
  ereignisse: Ereignis[];                       // Geburt, Taufe, Firmung, Tod, Begräbnis, Wohnort …
  notiz?: string;                               // Lebensgeschichte (mehrzeilig, beliebig lang)
  vertraulich?: string;                         // nur für Bearbeiter: nie in Links, Buch oder Datei für andere Programme
  vermoegen?: string;                           // nie in Links oder Datei für andere Programme
  verborgen?: true;                             // Gäste sehen die Person nicht (`src/model/verborgen.ts`)
  kirchenbuch?: { id: string; link: string; titel?: string }[];  // Seiten im Internet (`src/model/kirchenbuch.ts`); Gäste nur bei Verstorbenen
  medienIds: string[]; hauptfotoId?: string;
  dokumentIds?: string[];                       // getrennt, damit Dokumente nirgends als Foto erscheinen
  elternFamilieId?: string;                     // Familie, in der die Person Kind ist; diese Eltern stehen im Baum
  weitereElternFamilieId?: string;              // zweites Elternpaar. Dort steht das Kind nicht in `kinderIds`
  elternArt?: Record<string, "adoptiv" | "stief" | "pflege" | "unbekannt">; // je Elternteil; ohne Eintrag leiblich
  familienIds: string[];                        // Familien, in denen die Person Partner ist
}

interface Familie extends Basis {
  partner1Id?: string; partner2Id?: string;
  kinderIds: string[];                          // Reihenfolge = Geburtsreihenfolge
  ereignisse: Ereignis[];                       // Heirat, Scheidung
  unverheiratet?: true;                         // ausdrücklich nicht verheiratet; fehlt = nichts gesagt, eine Heirat geht vor
  notiz?: string;
}

interface Ereignis {
  id: string;
  art: "geburt" | "taufe" | "firmung" | "tod" | "begraebnis" | "wohnort" | "heirat" | "scheidung" | "sonstiges";
  datum?: Datum; zeit?: string;                 // "HH:MM"
  ort?: string; adresse?: string; telefon?: string;
  ursache?: string;                             // Todesursache
  alter?: string;                               // gespeichertes Alter, wenn nicht berechenbar ("83y")
  paten?: string;                               // Taufe
  notiz?: string;
}

interface Datum {                               // unscharfe Daten verlustfrei
  text: string;                                 // Originaleingabe, wird immer behalten
  art: "genau" | "um" | "vor" | "nach" | "zwischen" | "freitext";
  von?: { j: number; m?: number; t?: number };
  bis?: { j: number; m?: number; t?: number };  // nur bei "zwischen"
}

interface Medium extends Basis {
  dateiname: string;                            // Originalname, Grundlage der Foto-Zuordnung
  altPfad?: string;                             // Pfad aus WinAhnen (C:\…\Ahnenfotos\…)
  titel?: string; datum?: Datum;
  dokument?: {                                  // fehlt bei Fotos
    art: "urkunde" | "brief" | "sterbebild" | "ton" | "anderes"; format: "bild" | "pdf" | "ton";
    groesse: number; frei?: true;               // frei: Gäste dürfen es sehen
  };
}

// Von Hand ohne lat/lon: „Das ist kein Ort“. Gleiche lat/lon: Namen für denselben Ort.
interface Ort { name: string; lat?: number; lon?: number; quelle: "nominatim" | "hand"; }
// daten: bei „person“ { person, familien } mit den Familien vor dem Löschen, bei „familie“ die gelöste Familie,
// bei „medium“ { medium, personen } mit Stelle und Hauptfoto je Person.
interface PapierkorbEintrag { geloescht: string; von: string; art: "person" | "familie" | "medium" | "hof"; daten: unknown; }
interface VerlaufEintrag {
  zeit: string; von: string; text: string;      // „Maria Muster geändert“
  details?: string[];                           // „Beruf: Tischlerin → Lehrerin“
  personen: string[];                           // betroffene Personen
  geloescht?: string[];                         // gelöschte Fotos
  zurueck?: Rueckweg;                           // fehlt bei älteren (zusammen höchstens 400.000 Zeichen)
}
// Je Datensatz nur die geänderten Felder mit dem Wert davor; null: das Feld oder den Datensatz gab es nicht.
interface Rueckweg {
  meta?: { titel?: string; stammpersonId?: string | null };
  personen?: Record<string, object | null>; familien?: Record<string, object | null>; medien?: Record<string, object | null>;
  hoefe?: Record<string, object | null>;
}
```
Sortierung und Anzeige leiten sich ab (Alter, Generationen, Geschwister); nichts Abgeleitetes speichern.

## Speichern und Zusammenführen
Ziel: Änderungen mehrerer Bearbeiter dürfen sich nicht gegenseitig überschreiben.

Umgesetzt in `src/drive/abgleich.ts` und `src/model/zusammenfuehren.ts`. Als Version dient `headRevisionId` statt
`version`, weil sie sich nur mit dem Inhalt ändert.

1. Den zuletzt übereinstimmenden Stand hebt die App als **Basis** auf (IndexedDB, `basis`: Inhalt und Drive-Version).
   Nach „Verbindung trennen“ bleibt sie samt der früheren Verbindung (`zuvor`) liegen und gilt wieder, wenn dieselbe Datei
   verbunden wird.
2. Lokale Änderungen landen sofort in IndexedDB (Warteschlange), Speichern in Drive ca. 2 s nach der letzten
   Änderung bzw. beim Verlassen.
3. Vor dem Schreiben die Version in Drive abfragen.
   - Gleich wie Basis → hochladen, neue Version als Basis merken.
   - Abweichend → Drive-Stand laden und **dreiseitig zusammenführen** (Basis, hier, Drive), je Angabe und je Ereignis:
     nur einer hat geändert → diese Fassung; Listen (Kinder, Fotos …) → was dazukam und wegfiel, von beiden; dieselbe
     Angabe verschieden, oder gelöscht und zugleich geändert → der Nutzer wählt. Bis dahin wird nichts geschrieben.
   - Im Verlauf steht dafür ein Eintrag mit den Änderungen von diesem Gerät. Er führt zum Stand aus Drive zurück.
   - Nicht, solange ein Formular offen ist. Fehlt die Basis, gilt nach Rückfrage eine der beiden Fassungen ganz, die
     andere wird vorher gesichert. Gelingt das nicht, wird nichts ersetzt.
   - Danach erneut Versionsprüfung und hochladen.
4. Restrisiko: Drive kennt kein bedingtes Schreiben, zwischen Prüfung und Upload bleibt ein Fenster von etwa
   einer Sekunde. Bei wenigen Bearbeitern vertretbar (siehe `entscheidungen.md`).
5. Offline: Warteschlange bleibt erhalten, beim nächsten Online-Gehen läuft Schritt 3.

## Migration
- `schemaVersion` steigt bei jeder inkompatiblen Änderung. Migrationen in `src/model/migration.ts`,
  je Version eine Funktion, getestet mit Musterdaten.
- Auf 8: Aus „Muster vlg. Hofbauer“ im Nachnamen wird `vulgoname`. Was geändert wurde, steht als ein Eintrag im Verlauf (Zeit aus den
  Daten, damit jedes Gerät dasselbe errechnet); daraus entsteht die Liste unter `#/vulgonamen`.
- Auf 9: ändert keine Angaben, Höfe entstehen erst, wenn jemand etwas einträgt.
- Vor einer Migration legt die App automatisch eine Sicherung an.

## Abbildung GEDCOM ↔ Modell (Kurzfassung)
| GEDCOM | Modell |
|---|---|
| `INDI` / `NAME Vorname /Nachname/`, `GIVN`, `SURN` | `Person.vorname`, `nachname` |
| `NAME … 2 _RUFNAME` | `rufname` |
| `NAME … 2 _VULGO`, dazu ein weiteres `NAME vlg. …` für andere Programme | `vulgoname` |
| `NAME Vorname /Nachname vlg. Hof/` (WinAhnen) | `nachname` und `vulgoname`, als eigener Eintrag im Verlauf |
| weiteres `NAME`, `TYPE`, `SURN`, `_ANLASS`, `_DATE` | `namen[]`; ohne `_ANLASS` (fremde Dateien) wie bisher `weitereNamen` |
| `SEX M/F` | `geschlecht` |
| `RESN confidential` | `verborgen` |
| `_VERTRAULICH` (nur in Sicherungen) | `vertraulich` |
| `_BERUF_VON`, `_BERUF_BIS` | `berufVon`, `berufBis` |
| `_HOBBY` | `hobby` |
| `_UNVERHEIRATET Y` (bei `FAM`) | `unverheiratet` |
| `OCCU` mit einer Zeile „Hobby - …“ (WinAhnen) | `beruf` und `hobby`, als eigener Eintrag im Verlauf |
| `_VERMOEGEN` (nur in Sicherungen) | `vermoegen` |
| `_KIRCHENBUCH` mit `TITL` | `kirchenbuch[]` |
| `TITL`, `OCCU`, `EDUC`, `RELI` | `titel`, `beruf`, `ausbildung`, `religion` (mehrzeilig über `CONT`) |
| `BIRT`/`BAPM`/`CONF`/`DEAT`/`BURI`/`RESI` mit `DATE`, `PLAC`, `NOTE` | `ereignisse[]` |
| `DATE … 3 TIME HH:MM` | `Ereignis.zeit` |
| `DEAT 2 CAUS`, `2 AGE` | `ursache`, `alter` |
| `BAPM 2 NOTE Taufpaten: …` | `Ereignis.paten` (Präfix entfernen) |
| `RESI 2 ADDR`(+`CONT`), `2 PHON`, `2 NOTE` | `art: "wohnort"`, `adresse`, `telefon`, `notiz` |
| `1 NOTE` (+`CONT`/`CONC`) | `Person.notiz` |
| `OBJE 2 FILE <Pfad>`, `3 TITL`, `2 _PRIM Y` | `Medium` mit `altPfad`, `dateiname`; `_PRIM` → `hauptfotoId` |
| `FAM HUSB/WIFE/CHIL`, `MARR`, `DIV`, `NOTE` | `Familie` |
| `FAMC 2 PEDI adopted/foster/birth`, `CHIL 2 _FREL`/`_MREL` | `elternArt`; `_FREL`/`_MREL` je Elternteil gehen vor. Unbekanntes kommt auf die Prüfliste |
| zweites `FAMC` | `weitereElternFamilieId`; ohne nähere Angabe mit Hinweis auf der Prüfliste |
| `DATE (…)` | `Datum.art = "freitext"` |
| `DATE … 3 _TEXT` | `Datum.text` (Originaleingabe, nur wenn sie vom genormten Datum abweicht) |
| `ADOP`, `EMIG`, `GRAD` u. ä. | `art: "sonstiges"`, Bezeichnung in `notiz` |
| alles Übrige | an die Notiz angehängt und auf der Prüfliste |
Export erzeugt GEDCOM 5.5.1, UTF-8, CRLF; Zeilen > 200 Zeichen per `CONC` umbrechen.
