# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.127.0** (2026-12-29), Datenformat `schemaVersion` 12.
- Zuletzt: Eingaben gehen bei „Abbrechen“ und bei Partnerschaften nicht mehr verloren, Knöpfe und dunkle Farben sind besser
  zu sehen; davor „Hochzeit mit wem?“ als Suchfeld (0.126.0).

## Angefangen
Pull Request 138, Branch `claude/project-thread-8gjbr5`, Version 0.127.0 (noch Entwurf).
- **Ziel:** Schritt 1 aus der Durchsicht vom 28.12.: Datenverlust, klare Fehler, Kontrast, Handy. Vom Verwalter am 29.12.
  freigegeben, auch zum Onlinestellen nach ganz grüner Prüfung.
- **Reihenfolge:** 138 geht zuerst online. Erst danach 139 (Suche und Menü), 140 (Leisten im Baum) und Schritt 4 (Texte,
  Teilen): Sie ändern dieselben Dateien und führen vorher `main` bei sich ein. Dazwischen je warten, bis die Adresse neu ist.
- **Erledigt:** alle Punkte im Code, Tests dazu in `tests/e2e/durchsicht.spec.ts`, `partnerschaft`, `lebensdaten` und `weg`.
  `npm test`, `npm run lint`, `npm run build` grün. Ansichten am Handy grün.
- **Noch rot (PC):** drei Tests in `ansichten.spec.ts` („Partner übereinander“, „Eltern überall ergänzen“, „Im Baum suchen“)
  und einer in `durchsicht.spec.ts` („Zurück zu …“). Vermutlich gilt dort noch altes Verhalten: Im ganzen Stammbaum ist die Person jetzt von Anfang an
  ausgewählt, mit offenen Details. Test nur anpassen, wenn das Verhalten so gewollt ist.
- **Nächster Schritt:** diese vier klären, Bilder in Hell, Dunkel und Nacht ansehen, hier „Nichts“ eintragen, Prüfung bei
  GitHub abwarten, mergen, nach 5 bis 10 Minuten die Hauptadresse ansehen.

<!-- Vorlage: Branch und Pull Request · Ziel und was der Verwalter freigegeben hat · erledigt · nächster Schritt ·
     was noch rot oder ungeprüft ist -->

## Offen
- Die Neuerungen seit 0.104.0 sind nur mit Familie Muster geprüft, nicht am echten Bestand und nicht auf echten Handys.
- „Weniger Text in der App“ wartet auf mehr Aufzeichnungen der Bedienung. Nicht bauen, bevor der Verwalter es sagt.

## Fallen
- Seiten mit Eingaben brauchen die Rückfrage beim Weggehen: `useVerlassensfrage` (`src/lib/verlassen-frage.tsx`), höchstens
  eine je Seite. Tests müssen dafür einen Link anklicken, eine geänderte Adresse löst sie nicht aus.
- Fenster zum Eintragen verwenden `FensterKnoepfe` innerhalb des `<form>`; „Abbrechen“ fragt dann wie Kreuz und Esc nach
  (`src/lib/fensterschutz.ts`).
- Das Wort „Stammperson“ kommt in der Oberfläche nicht mehr vor.
- Nicht zwei Merges kurz hintereinander: Der ältere Stand geht dann nicht online.
- Nach dem Merge dauert es rund 5 bis 10 Minuten bis zur Hauptadresse.

## Zuletzt von einem anderen Werkzeug geändert
Noch nichts. Hier kurz eintragen: Datum, Pull Request, was geändert wurde, was ungeprüft oder unsicher ist. Wer danach
übernimmt, sieht das zuerst durch und leert den Abschnitt.
