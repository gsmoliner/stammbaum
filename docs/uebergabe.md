# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.126.0** (2026-12-29), Datenformat `schemaVersion` 12.
- Zuletzt: „Hochzeit mit wem?“ als Suchfeld (`src/components/MitWemFeld.tsx`), davor die ganze App auf verlorene Eingaben
  und uneinheitliche Bedienung durchgesehen (0.120.0 bis 0.125.0).

## Angefangen
**Suche und Menü** (Schritt 2 der Durchsicht vom 28.12.), Branch `claude/project-thread-lino4b`, Pull Request 139 (Entwurf).
Vom Verwalter am 29.12. freigegeben, auch das Onlinestellen, sobald die Prüfung grün ist.
- **Fertig, als 0.128.0:** Suche („vlg.“, Jahreszahlen genau, Rufname im Treffer, Hinweis bei mehr als 12, Liste schwebt, Esc,
  Löschen-Knopf); „Alle Personen“ (Namen durch Hochzeit, Zusätze, beide Filter zugleich); Menü (Unterseiten markiert, doppelte
  Links weg, „Verbesserung vorschlagen“ unten, Sprünge in die Einstellungen). Tests dazu: `tests/e2e/suche-und-menue.spec.ts`.
- **Reihenfolge:** Zuerst geht Pull Request 138 online (Schritt 1, 0.127.0: Datenverlust, Kontrast, Knöpfe).
- **Nächster Schritt danach:** `main` in diesen Branch holen. Konflikte sind in `README.md`, dieser Seite, `Mehr.tsx`,
  `Einstellungen.tsx` und `Rahmen.tsx` zu erwarten; dort beide Änderungen behalten. Versionsnummer prüfen, hier unter „Stand“
  0.128.0 und unter „Angefangen“ „Nichts“ eintragen, Prüfung bei GitHub abwarten, Entwurf aufheben, Squash-Merge.
- **Offen:** Der Stand nach dem Zusammenführen ist noch zu prüfen. Schritt 3 (Leisten im Baum) ist Pull Request 140, Schritt 4
  beginnt nach diesem hier.

<!-- Vorlage: Branch und Pull Request · Ziel und was der Verwalter freigegeben hat · erledigt · nächster Schritt ·
     was noch rot oder ungeprüft ist -->

## Offen
- Die Neuerungen seit 0.104.0 sind nur mit Familie Muster geprüft, nicht am echten Bestand und nicht auf echten Handys.
- „Weniger Text in der App“ wartet auf mehr Aufzeichnungen der Bedienung. Nicht bauen, bevor der Verwalter es sagt.

## Fallen
- Seiten mit Eingaben brauchen die Rückfrage beim Weggehen: `useVerlassensfrage` (`src/lib/verlassen-frage.tsx`), höchstens
  eine je Seite. Tests müssen dafür einen Link anklicken, eine geänderte Adresse löst sie nicht aus.
- Fenster zum Eintragen verwenden `FensterKnoepfe` (`src/components/FensterKnoepfe.tsx`).
- Das Wort „Stammperson“ kommt in der Oberfläche nicht mehr vor.
- Nicht zwei Merges kurz hintereinander: Der ältere Stand geht dann nicht online.
- Nach dem Merge dauert es rund 5 bis 10 Minuten bis zur Hauptadresse.

## Zuletzt von einem anderen Werkzeug geändert
Noch nichts. Hier kurz eintragen: Datum, Pull Request, was geändert wurde, was ungeprüft oder unsicher ist. Wer danach
übernimmt, sieht das zuerst durch und leert den Abschnitt.
