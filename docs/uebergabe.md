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
**Leisten im Stammbaum und in den Schaubildern entrümpeln** (Pull Request 140, Branch `claude/project-thread-kyiuj1`, Entwurf).
- **Freigabe des Verwalters vom 29.12.:** Bilder gesehen und „Ja, fertig machen und online“ gewählt. Der Merge ist damit nach
  ganz grüner Prüfung erlaubt. Die neun Schaubilder stehen nur im breiten Fenster nebeneinander, sonst hinter einem Knopf.
- **Fertig:** Menü „Ansicht“ (`src/components/Ansichtsmenue.tsx`) am PC und Handy, alle Knöpfe am PC beschriftet, Name im Kopf
  führt zur Personenseite, Suche in „Familie“, Leiste am PC über Bild und Details, Auswahl des Geburtstagskalenders unter
  „Wer kommt hinein“. Alle Tests sind umgestellt; Vitest, Lint und Bau grün.
- **Reihenfolge:** Zuerst geht Pull Request 138 online (0.127.0), dann 139, dieser hier und Schritt 4 einzeln nacheinander.
- **Nächster Schritt, erst wenn 138 online ist:** `main` hier zusammenführen. Konflikte sind in den Baumansichten zu
  erwarten. Von 138 gelten die Fehlerbehebungen (Startperson, Zurücksetzen, Legende, „Rückgängig“ im großen Baum), von hier der
  Aufbau der Leisten; das Einstellungsfenster in `Baumkopf.tsx` gibt es nicht mehr. Danach Version und Versionshistorie
  im README, `docs/anforderungen.md`, `docs/entscheidungen.md`, alle Prüfungen, Merge, live ansehen.
- **Ungeprüft:** nach der letzten Änderung (Abstand im Kopf am Handy) lief am PC nicht mehr jede Ansicht; die ganze Prüfung macht die CI.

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
