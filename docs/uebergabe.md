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
Branch `claude/project-thread-8gjbr5`, Version 0.127.0, Entwurfs-Pull-Request offen.
- **Ziel:** Schritt 1 aus der Durchsicht vom 28.12.: Datenverlust, klare Fehler, Kontrast, Handy. Vom Verwalter am 29.12.
  freigegeben, auch zum Onlinestellen nach grüner Prüfung.
- **Reihenfolge:** Überschreiben bei Partnerschaften, „Abbrechen“ fragt nach, Kontrast und dunkle Farben, Handy, Einzelfehler.
- **Nicht hier:** Suche und Menü (Schritt 2), Leisten über dem Baum (Schritt 3), Texte und Teilen (Schritt 4) laufen getrennt.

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
