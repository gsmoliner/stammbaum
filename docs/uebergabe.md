# Übergabe

Stand der Arbeit für den, der als Nächster weitermacht. Höchstens eine Seite: **überschreiben, nicht verlängern**.
Was dauerhaft gilt, gehört nach `docs/entscheidungen.md` oder `docs/anforderungen.md`. Keine echten Namen oder Daten.

**Wann erneuern:** zu Beginn jeder größeren Arbeit (mit Entwurfs-Pull-Request), nach jedem größeren Schritt samt Push
und mit jeder Version. Auf `main` steht unter „Angefangen“ immer „nichts“; Laufendes steht auf dem Branch des offenen
Pull Requests. Bei einem Konflikt hier gilt der Text von `main`, der eigene Abschnitt kommt neu dazu.

## Stand
- Version **0.129.0** (2026-12-29), Datenformat `schemaVersion` 12.
- Zuletzt: Menü „Ansicht“ über Stammbaum und Schaubildern (Pull Request 140, zum Onlinestellen freigegeben; ist er noch
  offen, fehlt nur: Prüfung grün, Entwurf aufheben, Squash-Merge). Davor Suche und Menü (0.128.0).

## Angefangen
Branch `claude/project-thread-hqrslr`, Entwurfs-Pull-Request offen: Schritt 4 der Durchsicht vom 28.12. (Texte, Teilen, ruhigeres
Bild). Vom Verwalter am 29.12. in allen fünf Punkten freigegeben. **Vor dem Onlinestellen sieht er Bilder** (PC und Handy, Familie
Muster) und sagt Ja; Version und Versionshistorie fehlen noch.
**Zuerst müssen PR 138 (Schritt 1) und PR 139 (Schritt 2) online sein**, danach `main` hereinholen: dieselben Dateien. PR 140 (Leisten im
Baum) ändert ebenfalls `Baumteile`, `Familienansicht` und `knoepfe.ts`. Zwei Pakete: Punkte 1, 2, 3, 5, dann Punkt 4.

1. **Briefkasten-Code** (`BriefkastenCode.tsx`), fertig. Unter dem Feld: „Den Code hat, wer die App für dich betreut. Es ist nicht das Passwort
   vom Familien-Link.“ Falsch: „Dieser Code passt nicht. Schau bitte, ob er vollständig ist, oder frag, wer die App betreut.“ Nicht eingerichtet:
   „Der Briefkasten ist noch nicht fertig eingerichtet. Bitte sag Bescheid, wer die App betreut.“ Technik zugeklappt unter „Für den Betreuer der App“.
2. **Wörter.** „Handschrift entziffern lassen“ statt „Eintrag vorlesen lassen“, fertig; „Vorlesen“ heißt nur noch die Sprachausgabe. Offen: „Ganze Karte“
   (`Baumteile`, `Familienansicht`), „Zur Karte“ (`Verwandtschaftsbild`), „Zur Person“ (`Hofseite`) werden überall „Personenseite“.
3. **Anklickbares sehen**, offen. `Personenkopf`: Stift bei Geboren, Gestorben, Heute am PC immer da, klein und gedämpft, mit der Maus kräftig; derselbe
   Stift bei den Ringen. `Verlauf`: Links zu Personen grün und unterstrichen.
4. **Teilen**, offen. Seite „Teilen und mitarbeiten“ im Menü statt „Familien-Link“, drei Wege: „Nur ansehen“ (Familien-Link, auch nur ein Zweig),
   „Etwas beitragen“ (um Ergänzung bitten oder Mitbau-Link), „Gemeinsam bearbeiten“ (mit eigenem Google-Konto; zieht aus den Einstellungen
   hierher). Dort stehen auch die schon erstellten Links, verschickte gelten weiter; Knöpfe auf der Personenseite bleiben. Überall
   `NachrichtTeilen`: WhatsApp, E-Mail, „Anders verschicken“, „Link kopieren“. Nachricht: „Hier ist unser Stammbaum zum Ansehen. Das Passwort sage
   ich dir extra.“, beim Mitbau-Link „zum Mitbauen“. Zu kurzes Passwort: Grund neben dem grauen Knopf nennen.
5. **Ruhigeres Bild.** Fehlerseite (`Fehlerseite.tsx`) fertig. Offen: Frauen auch als Partnerin (`Familienansicht`) und im leeren Feld „Mutter hinzufügen“
   rund, Zeichenerklärung nennt es; Zoom überall − , + , zurücksetzen; Titelgröße und Abstand oben auf Textseiten gleich; doppelte Kästen
   in `Ergaenzungen`, `Auswertung` (`Teil`) und `Hofseite` durch `components/Kasten.tsx` ersetzen (eigens freigegeben).

**Nächster Schritt:** Kästen zusammenlegen, dann nach PR 138 und 139 der Rest.
**Ungeprüft:** mit echten Daten, auf echten Geräten; Bilder gibt es noch keine.

<!-- Vorlage: Branch und Pull Request · Ziel und was der Verwalter freigegeben hat · erledigt · nächster Schritt ·
     was noch rot oder ungeprüft ist -->

## Offen
- Freigegeben und danach online zu stellen, mit `main` eingeführt: Pull Request 141 (Texte, Teilen). Den Stand beschreibt die Übergabeseite auf dem Branch.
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
