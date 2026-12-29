# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.133.0** (2026-12-29), Datenformat `schemaVersion` 12.
- Zuletzt online: 0.133.0, Ohne Internet und Nebenansichten nach dem zweiten Audit (Pull Request 144).

## Angefangen
**0.134.0, Befunde aus dem Praxistest vom 29.12.** Branch `claude/project-thread-yl67g8`, Pull Request als Entwurf. Der
Verwalter hat Bauen und Testen freigegeben. Alles geht **einmal gesammelt** online, erst nachdem er Bilder gesehen hat.
1. „Bearbeiten“: falsche Frage „Änderungen speichern?“, Ausweg bei leerem Namen, Fokus auf „Vorname“ beim Hinzufügen.
2. „Mit wem hat A dieses Kind?“ mit „Jemand anderer“ (ohne Namen immer eine eigene Familie, neue Partnerschaft zu Beginn
   „nicht verheiratet“); Kind umhängen statt nur lösen, vom Kind und von den Eltern aus.
3. Dasselbe im Mitbau- und Familien-Link, „Nein“ bei „Verheiratet?“ kommt an.

Alle drei Schritte sind gebaut und getestet. Nächster Schritt: Bilder zeigen, Freigabe zum Onlinestellen abwarten. Vor dem Merge
„Stand“ auf 0.134.0 setzen und diesen Abschnitt leeren.

<!-- Vorlage: Branch und Pull Request · Ziel und was der Verwalter freigegeben hat · erledigt · nächster Schritt ·
     was noch rot oder ungeprüft ist -->

## Offen
- **Zweites Audit** vom 29.12. ist mit 0.131.0 bis 0.133.0 erledigt.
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
