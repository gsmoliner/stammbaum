# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.137.0** (2026-12-30), Datenformat `schemaVersion` 12.
- Zuletzt online: 0.137.0, Befunde aus dem dritten Audit (Pull Request 148).

## Angefangen
**0.138.0 „Abläufe aus einem Guss“**, Branch `claude/project-thread-hrjb51`. Vom Verwalter am 30.12. freigegeben, samt gemeinsamem
Onlinestellen nach ganz grüner Prüfung. **Das Menü bleibt, wie es ist.**
- Regeln: einmal eintragen genügt · überall dieselben Knöpfe und Fragen · keine Suche endet im Nichts · man bleibt, wo man war ·
  „Lücken und Fehler“ findet, was schon fehlt. Der gewöhnliche Familien-Link bleibt bewusst einfacher.
- [ ] Paket 1: Fragen beim Hinzufügen (`PersonHinzufuegen`), „Zu wem gehört die neue Person?“, „Noch ein Kind“, Geschlecht als Knöpfe,
  „+ Ort“, „+ Geschwister“ in der Detail-Leiste, Kinder mit nur einem Elternteil unter „Lücken und Fehler“
- [ ] Paket 2: Suche mit Grund und „neu eintragen“, Rückweg nach dem Löschen, „Nächste Antwort“, „Speichern und schließen“,
  „Rückgängig“ beim Entfernen, „+ Wohnort“
- [ ] Paket 3: Foto am leeren Bildnis, Stifte im Lebenslauf, Detail-Leiste leuchtet kurz auf, „Ahnenbuch“ überall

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
