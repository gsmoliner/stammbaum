# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.132.0** (2026-12-29), Datenformat `schemaVersion` 12.
- Zuletzt online: 0.131.0, Fehler und Optik nach dem zweiten Audit (Pull Request 142).

## Angefangen
Branch `claude/project-thread-ydvdw0`, **0.132.0** Eintragen und Bearbeiten, zweiter Teil des Audits (siehe „Offen“). Umgesetzt, wartet auf die
Freigabe zum Onlinestellen. 0.133.0 ist gebaut und kommt danach als eigener Pull Request.

<!-- Vorlage: Branch und Pull Request · Ziel und was der Verwalter freigegeben hat · erledigt · nächster Schritt ·
     was noch rot oder ungeprüft ist -->

## Offen
- **Zweites Audit**, vom Verwalter am 29.12. für drei Versionen freigegeben, je ein eigener Pull Request, vor jedem Onlinestellen fragen.
  0.131.0 ist online. Es folgen:
  - **0.132.0** Eintragen: „Speichern“ grün und „Weiter“ umrandet, Punkt bei Abschnitten mit Ungespeichertem, Hinweis bei Tippfehlern im
     Datum, Warnung vor doppelten Personen, kein Geschlecht bei Vater und Mutter, „Verstorben“ im geführten Anfang bei allen,
     Taufe und Begräbnis entfernen, Hinweise verdecken keine Felder.
  - **0.133.0** Ohne Internet gelb statt rot, Texte bei Konflikten, Weltgeschichte in dunklen Farben, Fotowand, Karte am
     Handy, Gästeseite.
  Bewusst nicht: „Rückgängig“ nach dem Schließen des Hinweises, eigene Schalter fürs Poster, Suche nach Ort und Beruf.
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
