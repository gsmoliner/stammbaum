# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.140.1** (2027-01-02, nur Technik), Datenformat `schemaVersion` 12.
- Zuletzt online: 0.140.0, zwei Fenster, große Schrift, Fotovorschlag, Tod vor der Geburt (davor 0.139.1, Pflichtfragen). Tage im Bedienprotokoll vor 0.139.0 zählen Abbrüche beim Bearbeiten zu hoch.

## Angefangen
**Repository auf privat umstellen**, vom Verwalter am 2.1. freigegeben (Branch `claude/project-thread-j9hyux`).
1. Veröffentlichen über den Zweig `live` statt über Marke und GitHub Pages: in 0.140.1 gebaut.
2. Der Verwalter stellt nach dem Merge um: Cloudflare auf `live`, Budget bei GitHub, Repository auf privat
   (`docs/einrichtung.md`, 1).
3. Danach Kontrollversion 0.140.2: Marke `geprueft`, `scripts/warte-auf-pruefung.mjs` samt `prebuild` und den Umzug von der
   alten Adresse (`src/lib/umzug.ts`) entfernen. Geht sie online, ist alles umgestellt.

<!-- Vorlage: Branch und Pull Request · Ziel und was der Verwalter freigegeben hat · erledigt · nächster Schritt ·
     was noch rot oder ungeprüft ist -->

## Offen
- **Audits** vom 29.12. und 30.12. sind mit 0.131.0 bis 0.133.0 und 0.137.0 erledigt.
  Bewusst nicht: „Rückgängig“ nach dem Schließen des Hinweises, eigene Schalter fürs Poster, Suche nach Ort und Beruf.
- Die Neuerungen seit 0.104.0 sind nur mit Familie Muster geprüft, nicht am echten Bestand und nicht auf echten Handys.
- „Weniger Text in der App“ wartet auf mehr Aufzeichnungen der Bedienung. Nicht bauen, bevor der Verwalter es sagt.
- Eine andere Person im ganzen Stammbaum auswählen dauert vierfach gebremst noch rund 360 ms, die Farben folgen danach.
- **Regeln für Inhalte** (`public/_headers`) melden nur in der Konsole des Browsers. Vor dem Scharfstellen Anmeldung, Dateiauswahl, Karte
  und Familien-Link mit echtem Google-Konto öffnen und dort nachsehen.
- Die Seite „Bearbeiten“ in Reiter teilen: vom Verwalter zurückgestellt.

- Vom Verwalter am 30.12. abgelehnt: Entwurf für lange Texte am Handy, Hinweis auf die Prüfliste nach dem Einlesen.

## Fallen
- Neue Seiten auch mit „Sehr groß“ bei 360 px Breite ansehen; ein Test in `tests/e2e/ansichten.spec.ts` prüft die wichtigsten.
- Seiten mit Eingaben brauchen die Rückfrage beim Weggehen: `useVerlassensfrage` (`src/lib/verlassen-frage.tsx`), höchstens
  eine je Seite. Tests müssen dafür einen Link anklicken, eine geänderte Adresse löst sie nicht aus.
- Fenster zum Eintragen verwenden `FensterKnoepfe` innerhalb des `<form>`; „Abbrechen“ fragt dann wie Kreuz und Esc nach
  (`src/lib/fensterschutz.ts`).
- Neue Einstiege zum Eintragen immer über `PersonHinzufuegen`, die Fragen dazu stehen in `src/model/zusammengehoerig.ts`.
- Das Wort „Stammperson“ kommt in der Oberfläche nicht mehr vor.
- Solange Cloudflare noch `main` veröffentlicht: nicht zwei Merges kurz hintereinander, der ältere Stand geht sonst nicht online.
- Nach dem Merge dauert es wenige Minuten bis zur Hauptadresse, rund 10 bis 20, wenn noch einmal voll geprüft wird.

## Zuletzt von einem anderen Werkzeug geändert
Noch nichts. Hier kurz eintragen: Datum, Pull Request, was geändert wurde, was ungeprüft oder unsicher ist. Wer danach
übernimmt, sieht das zuerst durch und leert den Abschnitt.
