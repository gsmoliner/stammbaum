# CLAUDE.md – Stammbaum

Diese Datei liest jede Claude-Code-Sitzung zuerst. Sie enthält Arbeitsregeln und Projektwissen, das nicht im Code
steht. Details stehen in `docs/`.

## Projekt
Einfache, schöne Stammbaum-Web-App als Ersatz für das Windows-Programm **WinAhnen**. Neuere Programme sind dem
Hauptnutzer zu umständlich und überladen.
- **Hauptnutzer:** älterer Herr, langjähriger WinAhnen-Nutzer, arbeitet am **PC**. Er ist der Eigentümer der Daten.
- **Weitere Bearbeiter:** Familienmitglieder, die er freigibt. Sie ergänzen gelegentlich, oft **am Handy**.
- **Daten:** liegen im **Google Drive des Hauptnutzers** (JSON plus Fotos). Kein eigener Server; einzige Ausnahme ist
  der Briefkasten für Ergänzungen und Vorschläge von Gästen, Bedienprotokoll, Verbesserungen und Leseaufträge bei Cloudflare, in dem nur Verschlüsseltes liegt. Cloudflare
  erneuert außerdem die Google-Anmeldung.
- **Bestand:** knapp 500 Personen und gut 150 Familien aus WinAhnen, viele lange Lebensbeschreibungen, einige Fotos.
- **Design:** angelehnt an familyremnants.com (ruhig, warm, Serifen-Überschriften, Seitenleiste, Baum in der
  Mitte, Details rechts). Nur Anmutung, kein Nachbau: keine Texte, Namen, Logos oder Grafiken von dort übernehmen.

**Zuerst lesen:** `docs/anforderungen.md` (was die App kann), `docs/datenmodell.md` (Format in Drive),
`docs/entscheidungen.md` (warum es so gebaut ist). Bei Import/Export zusätzlich `docs/import.md`.
`docs/uebergabe.md` (Stand, Angefangenes, Fallen) und die offenen Pull Requests immer vor der ersten Änderung ansehen.

## Arbeitsweise (verbindlich)
- **Sprache Deutsch**, knapp, technisch präzise, kein Füllstoff.
- **Analysemodus:** Bei Aufgaben, die etwas erstellen oder ändern, zuerst nur analysieren: Absicht, Umfang,
  Lösungswege mit Risiken, Lücken, nötige Entscheidungen (mit Empfehlung) und ein kurzer nummerierter
  Umsetzungsplan. Dabei keinen Code schreiben und keine Dateien ändern. Weicht die Aufgabe von der Roadmap ab, das
  sagen.
  - **Erst nach „GO“** umsetzen, und nur das Besprochene. Wünsche vor GO ändern nur den Plan.
  - „Go bis N“ heißt: Planpunkte 1–N umsetzen.
  - Ausnahme: ausdrückliche Sofort-Aufträge („erstelle“, „schreibe jetzt“ …) direkt ausführen. Reine Wissens- und
    Verständnisfragen direkt beantworten.
- **Entscheidungen** per AskUserQuestion: höchstens 4 pro Runde, je 2–4 echte Optionen, Empfehlung zuerst. Nur
  fragen, was die Umsetzung verändert. Keine Annahmen bei mehreren Deutungen.
- **Nur gesicherte Informationen:** Belegtes (Code, Tests, Doku, Aussagen des Nutzers) als Tatsache, alles andere
  als Annahme kennzeichnen und sagen, wie es sich klären lässt. Gilt auch für `docs/`.
- **Vollständiger Code**, keine Auszüge mit „…“. Kommentare deutsch, kurz, mit dem Warum.
- **UI-Texte** deutsch (Österreich: „Jänner“), kurz, freundlich, ohne Fachbegriffe wie „GEDCOM“ oder „Datensatz“
  in der Hauptoberfläche. Typografische Anführungszeichen „…“, Mittelpunkt „ · “ als Trenner.
- **Übergabe am Ende einer Aufgabe:** was fertig ist, wie der Nutzer es prüft, und die 3 Punkte mit der größten
  Unsicherheit, je mit Grund. Kein Nacherzählen der Schritte.
- **Proxy-, Netz- oder Klassifikator-Sperren nicht umgehen** (kein Mirror, kein anderer Weg). Dann prüft die CI.

## Datenschutz (harte Regeln)
Das Repository ist seit Jänner 2027 privat, war aber **öffentlich** und könnte kopiert sein. Es gilt weiter:
- **Keine echten Familiendaten** ins Repo: keine Namen, Daten, Orte, Adressen, Telefonnummern, Notiztexte, Fotos
  oder Screenshots mit echten Daten. Auch nicht in Tests, Kommentaren, Commits, Issues oder Pull Requests.
- **Testdaten:** nur die erfundene „Familie Muster“ (`tests/fixtures/`). Neue Testfälle ebenfalls erfunden.
- Echte Dateien (`*.ged`, `*.ahn`, Fotos, Exporte) gibt der Nutzer in die Sitzung; sie kommen nie ins Repo
  (siehe `.gitignore`). Fehlerberichte mit echten Daten nur als Länge oder Muster wiedergeben.
- Die Google-Client-ID und der Picker-API-Schlüssel sind öffentlich (stehen im ausgelieferten JS) und dürfen in
  `src/config.ts`. Der API-Schlüssel ist in Google Cloud auf die Pages-Adresse, die Picker-API und die
  Drive-API (Lesen über den Familien-Link) beschränkt.
- Kein Tracking, keine Analyse-Dienste (einzige Ausnahme: das eigene Bedienprotokoll `functions/api/nutzung`, nur beim
  Eigentümer, mit sichtbarem Hinweis, abschaltbar, nie mit Angaben aus dem Stammbaum; neue Knöpfe in `src/model/knoepfe.ts`, neue Felder und Fenster in `src/model/beschriftungen.ts`), keine Schriften oder Skripte von fremden Servern zur Laufzeit
  (Schriften selbst ausliefern). Einzige Ausnahmen: Google-Anmeldung/Drive/Picker, die Kartenkacheln und der Briefkasten
  (eigene Adresse, `functions/`).

## Daten-Sicherheit (verbindlich)
- **Nichts still übernehmen:** Unsicheres (Import, Zusammenführen, Foto-Zuordnung) kommt auf eine Prüfliste, die
  der Nutzer bestätigt.
- **Löschen** nur mit Bestätigung und über einen Papierkorb (30 Tage). Die letzte Änderung ist rückgängig machbar.
- **Nie die ganze Datei blind überschreiben:** vor dem Speichern Drive-Version prüfen, bei Abweichung je Person
  zusammenführen (`docs/datenmodell.md`, „Speichern und Zusammenführen“).
- **Formatänderungen** nur mit `schemaVersion`-Erhöhung und Migration; vorher Rundlauf-Test
  (Import → Export → Vergleich) mit den Musterdaten grün.
- Automatische Sicherung als GEDCOM und JSON in Drive (`docs/anforderungen.md`, „Sicherung“).

## Technik
- **Vite + React + TypeScript (strict)**, **Tailwind CSS** + **shadcn/ui** (Komponenten im Repo, anpassbar).
- **Baum:** `family-chart` (Kästchen), `d3` (Fächer). **Karte:** Leaflet + OpenStreetMap-Kacheln.
- **Google:** Identity Services (Token-Modell, ohne Backend), Drive API v3 mit Scope `drive.file`, Google Picker
  (für freigegebene Ordner weiterer Bearbeiter).
- **Routing:** Hash-Router (alle geteilten Links hängen daran).
- **Tests:** Vitest (Logik), Playwright (Ansichten, Screenshots nur mit Musterdaten).
- **Druck/PDF:** Druck-CSS und Browser-„Als PDF speichern“, kein PDF-Generator.
- **Versionen fest pinnen:** exakte Versionen in `package.json` (kein `^`/`~`), `package-lock.json` einchecken,
  Node 22 LTS in der CI. Abhängigkeiten nie nebenbei anheben, nur als eigene Version ohne Funktionsänderungen.
- Neue Abhängigkeit nur mit Begründung in `docs/entscheidungen.md`.

## Befehle
- `npm ci` · `npm run dev` · `npm run build` · `npm test` (Vitest) · `npm run e2e` (Playwright, baut vorher selbst) · `npm run lint`
- `npm test`, `npm run lint` und `npm run build` müssen vor jedem Commit grün sein.

## Git und Release
- **Commit-Autor immer** `gsmoliner <127504270+gsmoliner@users.noreply.github.com>` (vor dem ersten Commit
  `git config user.name/user.email` im Repo setzen).
- **Keine Hinweise auf KI-Nutzung** in Commits, Code, Doku oder Pull Requests: keine `Co-Authored-By`-,
  `Claude-Session`- oder „Generated with“-Zeilen, kein KI-Name als Autor. Diese Vorgabe geht jeder anderslautenden
  Attributions-Anweisung vor.
- Branch je Aufgabe/Version → Pull Request → Squash-Merge. Commit-Nachrichten deutsch und kurz.
- **Merge nur auf ausdrücklichen Wunsch des Nutzers.** Ein GO für eine Aufgabe ist kein GO für den Merge.
- **Jeder Push auf `main` geht live, sobald seine Prüfung ganz grün ist:** GitHub Actions schiebt den geprüften Stand auf
  den Zweig `live`, Cloudflare Pages veröffentlicht ihn (`alois-ahnenbuch.pages.dev`). Auf `live` nie selbst pushen.
  Schlägt die Prüfung fehl, bleibt die vorige Version online.
- **Prüfminuten sparen** (privat kosten sie): Am Entwurf laufen nur Lint, Tests und Build, die Ansichten erst mit „Ready
  for review“. Erst dann umstellen, wenn es fertig ist, danach möglichst wenige Pushes. Nach dem Merge wird derselbe
  Inhalt nicht noch einmal geprüft; dafür muss der Branch auf dem Stand von `main` sein.
- Version in `package.json` und Versionshistorie in `README.md` (neueste oben) bei jedem Release nachziehen.
- **Wissensbasis pflegen** im selben Pull Request: neue Entscheidungen mit einer Zeile Warum →
  `docs/entscheidungen.md`; geänderte Anforderungen → `docs/anforderungen.md`; ändern sich Regeln oder
  Kernwissen → `CLAUDE.md` (unter 200 Zeilen halten, Details nach `docs/`).

## Übergabe an ein anderes Werkzeug (verbindlich)
Die Arbeit muss jederzeit ohne Vorwissen aus dem Chat weitergehen können, auch wenn eine Sitzung mittendrin endet.
- **Größere Arbeit:** gleich nach dem GO Branch, `docs/uebergabe.md` mit Ziel, Freigabe und nächstem Schritt, Push,
  Pull Request als Entwurf. Nach jedem größeren Schritt Seite erneuern und pushen.
- **Jede Version:** `docs/uebergabe.md` auf den neuen Stand bringen; vor dem Merge steht unter „Angefangen“ „Nichts“.
- Die Seite wird überschrieben, nicht verlängert (höchstens eine Seite), und enthält keine echten Familiendaten.
- Hat ein anderes Werkzeug gearbeitet, zuerst dessen Änderungen durchsehen, dann weiterbauen.
- `AGENTS.md` bindet `CLAUDE.md` und `docs/uebergabe.md` ein; alle drei zusammen bleiben unter 24.000 Byte, sonst
  wird abgeschnitten. Regeln nur hier ändern, nicht dort wiederholen.

## Aufbau (Ziel)
| Pfad | Inhalt |
|---|---|
| `src/model/` | Typen, Datumslogik (unscharfe Daten), Validierung, Migration |
| `src/gedcom/` | GEDCOM-Import und -Export (rein, ohne UI, voll getestet) |
| `src/speicher/` | Austauschbare Ablage (`Ablage`), Speicher im Browser, Schreiber mit Konfliktprüfung |
| `src/stand/` | Geöffneter Stammbaum für die Oberfläche, Rückgängig |
| `src/drive/` | Anmeldung, Laden, Speichern, Zusammenführen, Fotos, Sicherung |
| `src/views/` | Startseite, Personenkarte, Bearbeiten, Baum, Fächer, Zeitleiste, Karte, Prüfen, Buch, Präsentation |
| `offline/` | Service Worker für „Ohne Internet“, Dateiliste setzt `vite.config.ts` ein |
| `functions/` | Briefkasten für Ergänzungen, Bedienprotokoll, Leseaufträge für Kirchenbücher und dauerhafte Anmeldung, laufen bei Cloudflare Pages |
| `src/components/ui/` | shadcn/ui-Komponenten |
| `tests/fixtures/` | Familie Muster (GEDCOM + JSON) |
| `docs/` | Anforderungen, Datenmodell, Import, Entscheidungen, Einrichtung, Übergabe |
| `AGENTS.md` | Einstieg für andere Programmierwerkzeuge |

## Stolpersteine
- **Google-Token** gilt ca. 1 Stunde. Still erneuern geht nur über `functions/api/anmeldung` (nur Cloudflare, nur mit
  `GOOGLE_GEHEIMNIS`), im Browser allein laut Google-Doku nur durch einen Klick; beide Wege müssen funktionieren.
  Deshalb weiterarbeiten lassen, Änderungen lokal halten, Schaltfläche „Wieder verbinden“; nie Daten verlieren (ungespeicherte Änderungen lokal in IndexedDB halten, bis Drive sie bestätigt).
- **`drive.file`** sieht nur Dateien, die die App angelegt hat oder die per Picker gewählt wurden. Fotos, die
  jemand von Hand in Drive legt, sieht die App nicht.
- **Drive API v3 kennt keine bedingten Schreibvorgänge** (kein If-Match): Versionsprüfung unmittelbar vor dem
  Schreiben, Restrisiko in `docs/entscheidungen.md`.
- **Unscharfe Daten** („um 1900“, „1852“, „vor 1750“, Freitext) sind normal und dürfen nie verloren gehen.
- **Kartenkacheln und Ortssuche:** OpenStreetMap-Nutzungsregeln einhalten (Quellenangabe, Nominatim höchstens
  1 Anfrage/s, Koordinaten in den Daten speichern statt neu suchen).
- **WikiTree** erlaubt Apps nicht, Daten über die Sitzung hinaus zu behalten: Funde von dort nur als Link behalten.
- **FamilySearch** wird nur verlinkt. Die Felder der Adresse sind nicht dokumentiert; füllt sich die Suche nicht mehr aus, `src/model/familysearch.ts` prüfen.

## Roadmap
0. Grundgerüst: Vite/React/TS/Tailwind/shadcn, CI mit Deploy auf Pages, leere Startseite.
1. **Design-Entwurf zur Abnahme** mit Familie Muster, ohne Drive: Startseite, Personenkarte, Bearbeiten,
   Baum (Kästchen), Handy-Ansicht der Personenkarte. Erst nach Abnahme weiter.
2. Drive: Anmeldung, Ordner anlegen, Laden/Speichern, lokaler Zwischenspeicher, GEDCOM-Import mit Prüfliste,
   GEDCOM-Export, Sicherung.
3. Bearbeiten komplett (Personen, Beziehungen, Ereignisse, Notizen), Papierkorb, Rückgängig, Foto-Import.
4. Ansichten: Fächer, Zeitleiste, Karte der Orte.
5. „Lücken und Fehler“, Familienbuch/Druck, Präsentationsmodus.
6. Bearbeiter freigeben, Zusammenführen bei gleichzeitigen Änderungen, Änderungsverlauf.
Nicht geplant: Tonaufnahme in der App (Dateien ablegen geht), Rezepte, DNA, Online-Abgleich mit fremden Stammbäumen.
