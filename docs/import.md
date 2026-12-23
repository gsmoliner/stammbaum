# Import aus WinAhnen

## Ausgangslage
Der Bestand stammt aus **WinAhnen 6.0**. Dessen GEDCOM-Export ist fehlerhaft und unvollständig. Er wurde
**einmalig außerhalb dieses Repos** bereinigt und mit Daten aus der WinAhnen-Projektdatei (`.ahn`) ergänzt.
Ergebnis ist eine GEDCOM-5.5.1-Datei (UTF-8), die der Nutzer über die Importfunktion der App einspielt. Die
Bereinigungsskripte enthalten echte Daten und gehören nicht ins Repo.

Die App muss daher **keine** WinAhnen-Rohdaten lesen, aber den bereinigten GEDCOM vollständig verstehen
(Abbildung in `datenmodell.md`).

## Fehler des WinAhnen-Exports (zur Einordnung, falls weitere Exporte kommen)
- Zeichensatz Windows-1252, Header `CHAR ANSI`, kein `GEDC`/`SUBM`; gemischte Zeilenenden (CR CR LF als
  Umbruch innerhalb von Feldern).
- Personen-Notizen („Zusatzdaten“) als `1 ADDR … 2 NOTE` statt `1 NOTE`; Notizen hinter `1 PHON`.
- Mehrzeilige Felder (Ausbildung, Beruf) ohne `CONT`; Zeilen, die mit einer Zahl beginnen, werden als
  Ebenennummer missverstanden und gehen in anderen Programmen verloren.
- Lange Notizen werden bei ca. 254 Zeichen mit `CONT` statt `CONC` umgebrochen, an der Bruchstelle geht oft
  ein Zeichen verloren.
- Alter und Zusätze („- 78 J“, „1.Wk“) im Vornamen, Rufname in Hochkommas im Vornamen, Schrägstriche und
  Leerzeichen im Nachnamen, ungültige Daten („1 1852“, „56“).
- **Fehlt im Export ganz:** Personen-Notizen (Lebensgeschichten), Taufpaten, Fotopfade, Geburts- und Sterbezeiten.

## Was der bereinigte GEDCOM enthält (Besonderheiten)
- `1 NOTE` mit langen Lebensgeschichten (teils > 2000 Zeichen, mit Absätzen).
- `1 RESI` mit `2 ADDR` (+ `3 CONT`), `2 PHON`, `2 NOTE` (meist Name + Anschrift als Freitext).
- `2 _RUFNAME` unter `NAME` (eigene Erweiterung).
- `3 TIME` unter `2 DATE` bei Geburt und Tod.
- `2 AGE` beim Tod nur, wenn Geburts- oder Todesdatum unvollständig ist.
- `2 CAUS` inkl. „Gefallen im 1./2. Weltkrieg“.
- `1 BAPM 2 NOTE Taufpaten: …` (mehrzeilig).
- `1 OBJE 2 FILE C:\…\Ahnenfotos\…\Name.jpg` mit `3 FORM`, `3 TITL`, `2 _PRIM Y` – **nur Pfade**, die Bilder
  kommen über den Foto-Import.
- `2 DATE (…)` für nicht deutbare Daten (Freitext, so übernehmen).
- Einzelne Personen ohne Familienverknüpfung (bewusst nicht gelöscht).

## Anforderungen an den GEDCOM-Import der App
1. Kodierung erkennen (UTF-8 mit/ohne BOM, sonst Windows-1252), Zeilenenden CRLF/LF/CR.
2. Unbekannte Tags **nicht verwerfen**: in einer Prüfliste anzeigen und als Notiz am Datensatz aufbewahren.
3. Vorschau vor dem Übernehmen: Anzahl Personen, Familien, Notizen, Fotoverknüpfungen, Auffälligkeiten.
4. Import in einen leeren Stammbaum (Standard) oder als Ergänzung (dann Dubletten-Vorschlag je Person,
   nichts automatisch zusammenführen). Das Ergänzen ist noch nicht gebaut.
5. Rundlauf-Test: Musterdaten importieren → exportieren → erneut importieren → inhaltlich gleich.

## Foto-Zuordnung
- Grundlage: `Medium.dateiname` aus den `OBJE`-Pfaden (letzter Pfadteil).
- Vergleich ohne Groß-/Kleinschreibung, mit und ohne Endung, Unicode-normalisiert (NFC).
- Mehrdeutig oder kein Treffer → Kontrollliste, nie automatisch.
- Erwarteter Umfang beim Ersteinspielen: rund 20 verknüpfte Fotos bei rund 12 Personen; weitere Fotos im Ordner
  ohne Verknüpfung können von Hand zugewiesen werden.

## WinAhnen-Projektdatei (.ahn) – Wissen für später
Nur nötig, falls je ein direkter Import gebaut wird. Durch Untersuchung **einer** Datei ermittelt, nicht
dokumentiert – als Annahme behandeln.
- Kopf `AHNX`, Version 6. Personen-Datensatz beginnt nach der Marke `40 95 EE 79`; danach Felder als
  `uint16 LE Länge` + Text (Windows-1252).
- Felder (Index): 0 Vorname · 1 Nachname · 2 Titel · 3 Religion · 4 Geschlecht (1/2) · 5 Rufname · 6 Beruf ·
  7 Ausbildung · 8, 63, 64 Fotopfade · 9 Geburtsdatum · 10 Geburtsort · 18 Geburtsnotiz · 19 Sterbedatum ·
  42 Personen-Notiz · 45–49 Adresse/Telefon · 51 Adress-Notiz · 68 GUID · 69 Änderungszeit · 80 Geburtszeit ·
  81 Taufpaten · 87 Sterbezeit.
- Direkt nach dem Datensatz folgen Partnerschafts-Blöcke (Marke + `01 00` + uint32), Feld 11 = Familien-Notiz.
- WinAhnen hängt beim Speichern neue Fassungen an, alte bleiben in der Datei. Gültig ist je GUID die Fassung
  mit der jüngsten Änderungszeit.
