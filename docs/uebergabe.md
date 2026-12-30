# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.136.0** (2026-12-30), Datenformat `schemaVersion` 12.
- Zuletzt online: 0.136.0, Fenster im ganzen Stammbaum und Gesichtssuche ohne Hänger (Pull Request 147). Verschlechtert sich etwas, wird
  laut Verwalter nur diese Version zurückgenommen.

## Angefangen
**Branch `claude/project-thread-7032q1`, Version 0.137.0** · Drittes Audit, vom Verwalter am 30.12. freigegeben: drei Pakete einzeln bauen, dann
gemeinsam online stellen (der Merge nach grüner Prüfung ist damit erlaubt).
- **A Fehler:** niemand kann sein eigener Vorfahr werden (`src/model/kreise.ts`), Zeitgrenze für die Gesichtssuche, Zoomknopf im Kirchenbuchbild,
  „Jemand anderer“ in den Links, „Namen wiederherstellen“.
- **B Bedienung:** „Andere Eltern wählen …“ beim Umhängen, nur eine Frage beim „+ Kind“, Auswahl im ganzen Stammbaum schneller.
- **C Technik:** Gesichtssuche nicht mehr fest in „Ohne Internet“, `public/_headers` (Inhaltsregeln nur mitmeldend, nie `no-referrer`).
- Nächster Schritt: siehe Commits auf dem Branch, danach alle Prüfungen.

<!-- Vorlage: Branch und Pull Request · Ziel und was der Verwalter freigegeben hat · erledigt · nächster Schritt ·
     was noch rot oder ungeprüft ist -->

## Offen
- **Zweites Audit** vom 29.12. ist mit 0.131.0 bis 0.133.0 erledigt.
  Bewusst nicht: „Rückgängig“ nach dem Schließen des Hinweises, eigene Schalter fürs Poster, Suche nach Ort und Beruf.
- Die Neuerungen seit 0.104.0 sind nur mit Familie Muster geprüft, nicht am echten Bestand und nicht auf echten Handys.
- „Weniger Text in der App“ wartet auf mehr Aufzeichnungen der Bedienung. Nicht bauen, bevor der Verwalter es sagt.
- Eine andere Person im ganzen Stammbaum auswählen dauert vierfach gebremst noch rund 340 ms, vor allem Stilberechnung.
- Die Seite „Bearbeiten“ in Reiter teilen: vom Verwalter zurückgestellt.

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
