# Entscheidungen

Je Entscheidung eine Zeile Warum. Vor dem Ändern eines hier genannten Verhaltens lesen.

| Datum | Entscheidung | Warum |
|---|---|---|
| 2026-12-23 | Eigene App statt Family Remnants | Gratisversion dort max. 250 Personen und 20 MB, Bestand ist fast doppelt so groß; Plus kostet 199 $/Jahr; Ein-Personen-Projekt mit unklarer Zukunft. |
| 2026-12-23 | Web-App statt PC-Programm | Läuft ohne Installation am PC und am Handy der Bearbeiter, Updates ohne Zutun des Nutzers. |
| 2026-12-23 | Daten im Google Drive des Eigentümers | Kostenlos, gehört dem Nutzer, dauerhaft, Versionsverlauf eingebaut, kein eigener Server. Supabase (pausiert gratis nach Inaktivität) und Firebase (Speicher nur mit Bezahltarif) verworfen. |
| 2026-12-23 | Keine Google-Apps-Script-App | Spürbar träge (jeder Klick über Google-Server), kein Offline, eingeschränkte Gestaltung. |
| 2026-12-23 | Scope `drive.file` statt `drive` | App sieht nur eigene bzw. per Picker gewählte Dateien; nicht-sensibler Scope, keine Google-Prüfung nötig (laut Google-Doku, bei der Einrichtung bestätigen). |
| 2026-12-23 | Eine JSON-Datei statt Datei je Person | ~500 Personen sind klein (< 2 MB); eine Datei lädt schnell und ist einfach zu sichern. Zusammenführen je Datensatz in der App. |
| 2026-12-23 | Versionsprüfung + dreiseitiges Zusammenführen | Drive API v3 kennt kein bedingtes Schreiben; bei wenigen Bearbeitern bleibt ein kleines, vertretbares Restrisiko. |
| 2026-12-23 | Vite + React + TypeScript + Tailwind + shadcn/ui | Robust (Typprüfung), große Auswahl an Bibliotheken, die Zielanmutung entspricht diesem Baukasten. |
| 2026-12-23 | Öffentliches Repo + GitHub Pages | Gratis-Hosting; zulässig, weil nur Code im Repo liegt (Datenschutzregeln in CLAUDE.md). |
| 2026-12-23 | Hash-Router | GitHub Pages leitet unbekannte Pfade nicht auf `index.html` um. |
| 2026-12-23 | Druck per CSS statt PDF-Bibliothek | Browser-„Als PDF speichern“ ist robust und braucht keine Abhängigkeit. |
| 2026-12-23 | Leaflet + OpenStreetMap | Gratis, kein Google-Maps-Schlüssel und keine Kosten. |
| 2026-12-23 | Keine Sprachaufnahmen, keine Rezepte | Vom Nutzer gestrichen; hält die App schlank. |
| 2026-12-23 | Alter aus WinAhnen-Vornamen nur als `AGE`, wo nicht berechenbar | Bei vollständigen Daten rechnet die App selbst; WinAhnen-Angaben weichen oft um 1 Jahr ab. |
| 2026-12-23 | Sicherung beim App-Start statt zeitgesteuert | Ohne Server gibt es keinen Zeitplan; wöchentlich beim ersten Öffnen reicht bei regelmäßiger Nutzung. |
| 2026-12-23 | TypeScript 6.0 statt 7.1 | `typescript-eslint` 8.77 unterstützt nur Versionen unter 6.1; anheben, sobald es nachzieht. |
| 2026-12-23 | Schriften Source Serif 4 und Source Sans 3 (`@fontsource-variable`) | Gut lesbar, freie Lizenz (OFL), werden mit der App ausgeliefert statt von fremden Servern geladen. |
| 2026-12-23 | `cn` statt `clsx` + `tailwind-merge` | Offizielles Paket von shadcn, von dessen Komponenten vorausgesetzt; ersetzt beide. |
| 2026-12-23 | Playwright 1.63 mit `@axe-core/playwright`, auch in der CI | Prüft den gebauten Stand samt Kontrast und Beschriftungen, bevor er live geht. `playwright-core` ist per `overrides` auf dieselbe Version festgelegt, sonst passen die Typen nicht zusammen. |
| 2026-12-23 | Grundschrift 112,5 % statt fester 18 px | Ergibt 18 px und respektiert trotzdem eine im Browser vergrößerte Schrift. |
| 2026-12-23 | `family-chart` rechnet nur das Layout, gezeichnet wird selbst (React, `d3` zum Verschieben und Zoomen) | Schriftgröße, Tastaturbedienung und Farben bleiben steuerbar; bei zwei Partnern stellt die App die Person in die Mitte, sonst verliefe eine Paarlinie hinter dem ersten Partner. |
| 2026-12-23 | Details im Baum nur zum Lesen, Bearbeiten als eigenes Formular | Verhindert versehentliche Änderungen; Verlassen mit ungespeicherten Änderungen fragt nach. |
| 2026-12-23 | Helles Creme für die App, kräftigeres Creme für die Baumfläche; Farben als CSS-Variablen | Der Baum hebt sich ab; „Dunkel“ kommt später als zweiter Farbsatz ohne Umbau dazu. |
| 2026-12-23 | Suche selbst geschrieben, Trefferliste mit `cmdk` (shadcn „Command“) | Alte Schreibweisen und Tippfehler brauchen eigene Regeln; `cmdk` liefert Tastatur- und Vorlese-Bedienung. |
| 2026-12-23 | Hash-Router als Daten-Router (`createHashRouter`) | Nur so lässt sich das Verlassen eines ungespeicherten Formulars aufhalten. |
| 2026-12-23 | Speicherort hinter einer Schnittstelle (`src/speicher/ablage.ts`) | Google Drive bleibt die Wahl, ein späterer Wechsel soll die Oberfläche aber nicht berühren. |
| 2026-12-23 | Jedes Speichern nennt die erwartete Version; bei Abweichung wird nachgefragt statt überschrieben | Gilt schon für zwei Fenster im selben Browser und später genauso für Drive. |
| 2026-12-23 | Läuft die Google-Anmeldung ab, wird weitergearbeitet und per Klick „Wieder verbinden“ gespeichert | Google erneuert die Anmeldung im Browser nur nach einem Klick. |
| 2026-12-23 | Prüfliste liegt im Browser, nicht in `stammbaum.json` | Sie ist eine Arbeitsnotiz zum Einlesen; das Datenformat bleibt unverändert. Unbekannte Angaben stehen zusätzlich in der Notiz der Person. |
| 2026-12-23 | Einlesen ersetzt den Stammbaum; Ergänzen eines bestehenden ist noch nicht gebaut | Der Bestand wird einmal eingespielt; Ergänzen braucht einen Dubletten-Abgleich. |
| 2026-12-23 | Export schreibt die Originaleingabe eines Datums als `_TEXT` unter `DATE` | Nur so übersteht z. B. „14.3.1868“ den Rundlauf wörtlich; andere Programme übergehen das Feld. |
| 2026-12-23 | Drive-Fassung wird an `headRevisionId` erkannt, nicht an `version` | `version` steigt laut Google auch bei unsichtbaren Änderungen und Freigaben; es würde grundlos nachgefragt. |
| 2026-12-24 | Poster über Druck-CSS mit eigenem Papiermaß (`@page`), nicht mit einem PDF-Programm | Bleibt bei der Regel „kein PDF-Generator“ und druckt auch direkt. Preis: Im Druckfenster muss „Tatsächliche Größe“ gewählt sein, deshalb die Linie zum Nachmessen im Plan. |
| 2026-12-24 | Beide Anordnungen rechnen in „quer“ und „tief“, erst am Ende wird daraus eine der vier Richtungen (`src/model/richtung.ts`) | Ein Rechenweg statt vier; Linien und Zeichen stimmen in jeder Richtung von selbst. |
| 2026-12-24 | „Keine Heirat eingetragen“ statt „nicht verheiratet“, umstellbar mit einem Klick | Im Bestand fehlt der Eintrag bei etlichen Paaren vielleicht nur. Die App behauptet nichts und ändert von selbst nichts. |
| 2026-12-24 | Der Ort im Kästchen wird aus der Adresse nur für die Anzeige gelesen (`src/model/wohnort.ts`) | WinAhnen führt Straße, Ort und Land in einem Feld. Die Daten bleiben, wie sie sind; eine ungewöhnliche Schreibweise zeigt schlimmstenfalls zu viel oder keinen Ort. |
| 2026-12-24 | Gäste sehen bei Lebenden ohne sichtbare Heirat eine neutrale Linie | Der Auszug lässt Heiraten Lebender weg. „Keine Heirat“ wäre dort oft falsch. |
| 2026-12-24 | Anmeldung gilt je Gerät, höchstens eine Stunde; ein Fenster übernimmt sie nur beim Öffnen | Nur im Fenster gemerkt, war sie nach jedem Schließen der App weg, das störte den Hauptnutzer. Mittendrin übernommen, könnte ein zweites Konto am selben Gerät dazwischengeraten. Preis: Wer in dieser Stunde an das Gerät kommt, kommt in den Stammbaum. |
| 2026-12-23 | Google wird erst im eigenen Stammbaum geladen, nicht im Beispiel | Vorab nötig, weil Browser das Anmeldefenster sonst blockieren können; das Beispiel bleibt ohne fremde Server. |
| 2026-12-23 | Sicherungen tragen die Uhrzeit im Namen; überzählige kommen in den Drive-Papierkorb | „Jetzt sichern“ ersetzt so keine Sicherung vom selben Tag, und ein Irrtum bleibt 30 Tage umkehrbar. |
| 2026-12-23 | Hochladen als eine Anfrage (`multipart`) | Reicht laut Google bis 5 MB; der Bestand liegt weit darunter. |
| 2026-12-23 | Fehlt die bekannte Datei in Drive, meldet die App das, statt eine neue anzulegen | Sonst entstünde nach versehentlichem Löschen oder entzogener Freigabe unbemerkt ein zweiter Stammbaum. |
| 2026-12-23 | Bearbeiter wählen die Dateien einzeln aus, nicht den Ordner | Test mit zwei echten Konten: Ein gewählter Ordner schaltet die Dateien des Eigentümers darin nicht frei. Einzeln gewählte Dateien kann der Bearbeiter lesen und speichern, und der Eigentümer sieht die Änderung. |
| 2026-12-23 | Alles Gemeinsame muss in Dateien liegen, die der Eigentümer angelegt hat | Derselbe Test: Dateien, die ein Bearbeiter im freigegebenen Ordner anlegt, sieht die App beim Eigentümer nicht. |
| 2026-12-23 | Fotos liegen verkleinert in wenigen gemeinsamen Dateien des Eigentümers (Umsetzung in Phase 3) | Vom Nutzer gewählt. Jeder wählt sie einmal aus und sieht danach alle Fotos. Verworfen: Einzeldateien (jedes neue Foto müsste jeder freischalten) und Zugriff auf ganz Drive (unnötig weit, Warnung bei der Anmeldung). Preis: Ein neues Foto lädt eine ganze Fotodatei neu hoch. |
| 2026-12-23 | „Ganzer Stammbaum“ mit eigener Berechnung (`src/model/gesamtlayout.ts`), ohne neue Bibliothek | family-chart zeichnet nur Vorfahren und Nachkommen einer Person. Gewünscht war der ganze Bestand auf einem Bild. |
| 2026-12-23 | Fächer, Zeitleiste, Karte, „Lücken und Fehler“ und Familienbuch folgen direkt auf Phase 3 | Vom Nutzer gewünscht („gleich alles rein“). |
| 2026-12-23 | Der Papierkorb wird bei der nächsten Änderung geleert, nicht beim Öffnen | Bloßes Ansehen soll nie etwas speichern, sonst entstünden Konflikte zwischen Geräten. |
| 2026-12-23 | Leiste „Zurück zu …“, Spur der letzten fünf Personen und „Zur Stammperson“ über jeder Seite; am Handy ohne Spur | Vom Nutzer gewünscht: Beim Durchklicken soll man zurückfinden. „Zurück“ überspringt Formulare und gelöschte Personen. |
| 2026-12-23 | Baumausschnitt, Auswahl, Suchtext und Filter gelten je Eintrag im Browser-Verlauf | Beim Zurückgehen steht alles wie vorher, beim neuen Öffnen beginnt die Ansicht frisch. |
| 2026-12-23 | Acht Sammeldateien für Fotos, die Zuordnung ergibt sich aus der Kennung | Ein neues Foto lädt nur ein Achtel neu hoch, und kein Gerät muss sich merken, was wo liegt. |
| 2026-12-23 | Originale zusätzlich als gewöhnliche Dateien im Ordner „Fotos“; die App löscht sie nie | Vom Nutzer gewählt. In Google Drive ohne die App ansehbar und nutzbar. |
| 2026-12-23 | Die App zieht zu Cloudflare Pages um; `CF_PAGES` beim Bauen setzt den Basispfad auf „/“ | Vom Nutzer gewünscht: kürzere Adresse ohne Benutzernamen. Bis zum Umzug laufen beide Adressen, die alte leitet erst danach weiter. |
| 2026-12-23 | Unter 1024 px Breite eigene Familienansicht statt verkleinertem Baum; der große Baum liegt unter `?gross=1` | Vom Nutzer gewünscht: Am Handy waren Kästchen abgeschnitten. Als eigene Adresse führt „Zurück“ richtig hinaus. |
| 2026-12-23 | Vorlesen nur mit Stimmen, die auf dem Gerät liegen; sonst fehlt der Knopf | Netzstimmen der Browser schicken den Text an fremde Server. Lebensgeschichten sollen die Familie nicht verlassen. |
| 2026-12-23 | Neue Abhängigkeit `leaflet` (dazu `@types/leaflet`) für die Karte der Orte | Bereits in Phase 0 gewählt; klein, ohne eigene Server. |
| 2026-12-23 | Ortssuche bei Nominatim nur auf Klick, höchstens eine Anfrage je Sekunde, gesendet wird nur der Ortsname ohne Hausnummer; Funde kommen vor der Übernahme auf eine Prüfliste | [Nutzungsregeln](https://operations.osmfoundation.org/policies/nominatim/) und Datenschutz. Mit Häkchen je Ort, weil es viele Ortsnamen mehrfach gibt. |
| 2026-12-23 | „Lücken und Fehler“ meldet Widersprüche nur, wenn sie auch bei unscharfen Daten sicher sind („um“ mit fünf Jahren Spielraum) | Sonst übersieht man echte Fehler zwischen lauter Fehlalarmen. |
| 2026-12-23 | „Passt so“ merkt sich die beanstandeten Angaben mit (`ignorierteHinweise`) | Ändert jemand die Daten, wird neu geprüft. |
| 2026-12-23 | Familienbuch ohne Adressen und Telefonnummern | Ein Buch wird weitergegeben. |
| 2026-12-23 | Kinder von Halbgeschwistern heißen „Cousins“, nicht „Halbcousins“; der Satz darunter nennt die Halbgeschwister | Üblicher Sprachgebrauch, und nichts geht verloren. |
| 2026-12-23 | Ab sieben Generationen „Vorfahr“ mit Zahl statt vieler „Ur“ | „Urururururururgroßvater“ kann niemand lesen. |
| 2026-12-23 | Familien-Link: verschlüsselte Datei in Drive, für alle mit Adresse lesbar, geöffnet mit Passwort (PBKDF2 mit 600.000 Runden, AES-GCM, im Browser eingebaut) | Kein Server, kein Google-Konto für Gäste. Google und wer nur die Adresse kennt, sehen nichts Lesbares. |
| 2026-12-23 | Der Auszug zählt auf, was hinausdarf (`src/model/auszug.ts`), statt Privates zu streichen | Neue Felder bleiben von selbst privat. |
| 2026-12-23 | Von Lebenden nur Name, ein Foto, Verwandtschaft; von Verstorbenen keine Todesursache, Telefonnummer und Notiz zu Ereignissen; Heirat nur, wenn beide verstorben sind | Schutz der Lebenden und Vorgabe „keine Krankheiten“; Notizen lassen sich nicht automatisch prüfen. |
| 2026-12-23 | Abschalten löscht die Datei endgültig, nicht in den Papierkorb | Im Papierkorb bliebe sie laut Drive für Freigegebene weiter erreichbar. |
| 2026-12-23 | Neue Abhängigkeit `qrcode-generator` | QR-Code ohne fremden Dienst; klein, ohne weitere Abhängigkeiten. |
| 2026-12-23 | Ergänzungen über einen Briefkasten bei Cloudflare (Pages Function und KV), statt per Antwort-Nachricht | Entscheidung des Verwalters: Antworten kommen ohne Umweg an, auch mit Fotos. Einzige Ausnahme von „kein eigener Server“. |
| 2026-12-23 | Im Briefkasten liegt nur Verschlüsseltes, höchstens 30 Tage; Antworten sind asymmetrisch verschlüsselt | Weder Cloudflare noch jemand mit dem Link kann eine Antwort lesen. |
| 2026-12-23 | Zugang des Eigentümers über einen Code, der als geheime Einstellung bei Cloudflare liegt | Ohne ihn könnte jeder den Speicher füllen; eine Google-Anmeldung zu prüfen hieße, dem Briefkasten Zugriff auf Drive zu geben. |
| 2026-12-23 | KV statt D1 | Einträge verfallen von selbst, keine Tabellen einzurichten. Nachteil: Ein Rückzug kann eine Minute oder länger brauchen, bis er überall gilt. |
| 2026-12-24 | Beim Zuordnen wird nur die Lage gemerkt; Namen mit genau derselben Lage zählen auf der Karte als ein Ort | Alte Ortsnamen sind Teil der Überlieferung. Ein eigenes Feld für „derselbe Ort“ ist damit unnötig. |
| 2026-12-24 | „Das ist kein Ort“ ist ein Eintrag von Hand ohne Koordinaten | Passt ins bestehende Format, keine Migration nötig. |
| 2026-12-24 | Der Verlauf speichert je Änderung nur, was vorher in den geänderten Feldern stand | Jeder frühere Stand lässt sich daraus zusammensetzen, ohne ganze Kopien. Die Versionen in Drive verfallen laut Google nach 30 Tagen oder 100 Fassungen. |
| 2026-12-24 | Rückwege zusammen höchstens 400.000 Zeichen, die ältesten fallen zuerst weg | Der Verlauf wird bei jedem Speichern mit hochgeladen. Weiter zurück helfen die Sicherungen. |
| 2026-12-24 | Mitgeschrieben wird an einer Stelle durch Vergleich zweier Stände, nicht in jeder Funktion | Neue Funktionen stehen so von selbst im Verlauf. |
| 2026-12-24 | Beim Heben auf `schemaVersion` 2 bleibt die alte Datei in „Sicherungen“ liegen | Vor jeder Umstellung eine Sicherung (`docs/datenmodell.md`). |
| 2026-12-24 | Dokumente stehen in einer eigenen Liste je Person, nicht bei den Fotos | Diashow, Familienbuch, GEDCOM und Gäste zeigen sie so nie versehentlich. |
| 2026-12-24 | `schemaVersion` 3, obwohl nur Felder dazukamen | Eine ältere, noch offene Fassung der App würde Dokumente sonst als Fotos behandeln. |
| 2026-12-24 | PDF und Ton bis 2 MB in die Sammeldateien, größere nur in den Ordner „Dokumente“ | Kleine sieht so jeder Bearbeiter. Große würde sonst jedes Gerät ganz laden; dafür öffnet sie in der App nur, wer sie abgelegt hat. |
| 2026-12-24 | Tondateien ablegen ja, aufnehmen nein | Vom Nutzer gewünscht; Handys können schon aufnehmen. |
| 2026-12-24 | Zweig teilen: eigene Datei je Zweig, zugeschnitten erst nach dem Schutz der Lebenden | Ob ein Foto auch Lebende zeigt, lässt sich nur am ganzen Stammbaum erkennen. Der Rest steht gar nicht in der Datei, ist also nicht nur ausgeblendet. |
| 2026-12-24 | Vater- und Mutterseite als farbiger Rand, die Fläche zeigt weiter das Geschlecht | Beide Angaben bleiben lesbar, und durch links und rechts auch ohne Farbensehen. |
| 2026-12-24 | Ampel statt Statuszeile; die Zahl offener Änderungen kommt aus dem Verlauf | Vom Nutzer gewünscht: Auf einen Blick sehen, dass nichts verloren geht. Der Verlauf zählt ohnehin schon jede Änderung. |
| 2026-12-24 | Mehr Angaben zu Lebenden nur je Link und mit Warnung, Voreinstellung unverändert | Vom Verwalter gewünscht. Ein enger Kreis kann mehr sehen als entfernte Verwandte; bestehende Links ändern sich nicht. |
| 2026-12-24 | „Bitte erst lesen“ prüft bei nahen Verwandten schon den Vornamen, bei anderen nur Vor- und Nachname nebeneinander | Geschichten nennen Kinder und Enkel meist nur beim Vornamen; bei allen anderen träfe das fast jede Geschichte. |
| 2026-12-24 | Ohne Internet über einen eigenen kleinen Service Worker (`offline/sw.js`), ohne Zusatzpaket, nur auf Wunsch je Gerät | Rund 60 Zeilen genügen. Seiten kommen zuerst aus dem Netz, damit neue Fassungen sofort gelten. |
| 2026-12-24 | Bei gleichzeitigen Änderungen nur nach derselben Angabe fragen, nicht nach der ganzen Person | Bei der Wahl zwischen zwei ganzen Fassungen ginge immer etwas verloren. |
| 2026-12-24 | „Alles herunterladen“ als unverdichtete ZIP-Datei, selbst geschrieben | Jeder Computer öffnet sie. Fotos, PDF und Ton sind schon verdichtet, ein Paket brächte nichts. |
| 2026-12-24 | Die ZIP-Datei nennt in `dateien.json`, welche Datei zu welchem Medium gehört; bei älteren wird nur ein eindeutiger Name zugeordnet | Gleichnamige Fotos ließen sich sonst vertauschen. Lieber fehlt ein Bild sichtbar, als dass das falsche dasteht. |
| 2026-12-24 | Zurückgespielte Originale lädt die App nur hoch, wenn in Drive keines mit derselben Kennung liegt | Im selben Konto lägen sonst alle Fotos doppelt. |
| 2026-12-24 | WikiTree-Treffer nur anzeigen, höchstens den Link behalten | WikiTrees Regeln für Apps: Daten nicht über die Sitzung hinaus speichern (https://www.wikitree.com/wiki/Help:App_Policies). |
| 2026-12-24 | Suche bei WikiTree über eine Pages Function (`functions/api/wikitree`), die nichts speichert | WikiTree antwortet Browsern fremder Seiten nicht (kein `Access-Control-Allow-Origin`). Per POST, damit Namen in keiner Adresse stehen; nur für die eigene Seite; Lebende werden schon dort ausgesiebt. |
| 2026-12-24 | Nur Verstorbene bei WikiTree suchen | Name und Jahr gehen an eine fremde Seite; das sollen Lebende selbst entscheiden. |
| 2026-12-24 | Ampel gelb statt grün, sobald die Google-Anmeldung abgelaufen ist, auch ohne offene Änderungen | Vom Nutzer als Widerspruch gemeldet: Grün und „Wieder verbinden“ zugleich. Der Ablauf wird halbminütlich geprüft, weil Google ihn nicht meldet. |
| 2026-12-24 | „Foto aufnehmen“ am Handy über die Kamera-App (`capture`), nur am Computer mit eigenem Kamerafenster | Die Kamera-App stellt scharf, blitzt und liefert die volle Auflösung; das kann eine Webseite nicht. |
| 2026-12-24 | Freie WikiTree-Suche mit Hinweis statt Prüfung auf Lebende; der Geburtsort wird nicht vorausgefüllt | Ob ein eingetippter Name jemand Lebendem gehört, kann die App nicht wissen; Lebende zeigt sie ohnehin nie an. Orte schreibt WikiTree oft anders, vorausgefüllt fänden sie zu wenig. |
| 2026-12-24 | Spätere Namen als eigene Liste neben `nachname` und `weitereNamen`, ohne Umdeuten des Bestands | Der Geburtsname ist in der Ahnenforschung der feste Name. Aus „verh. …“ oder einer bestehenden Heirat einen Namen abzuleiten wäre geraten. |
| 2026-12-24 | In der GEDCOM-Datei Anlass und Datum eines Namens als `_ANLASS` und `_DATE` | GEDCOM 5.5.1 kennt dafür keine Felder. Andere Programme lesen den Namen trotzdem und übergehen den Rest. |
| 2026-12-24 | Farbprofile und Größe je Gerät im Browser, nicht im Stammbaum | Jeder sieht anders gut; niemand soll dem anderen die Anzeige verstellen. |
| 2026-12-24 | Schrift in den Kästchen des Baums in festen Maßen, „Groß“ vergrößert dort das ganze Bild | Die Kästchen haben feste Größen; größere Schrift allein würde abgeschnitten. |
| 2026-12-24 | Hauptadresse ist `alois-ahnenbuch.pages.dev`; `gsmoliner.github.io/stammbaum` leitet weiter | Kürzere Adresse, und nur dort läuft der Briefkasten. |
| 2026-12-24 | Weitergeleitet wird erst, wenn Stammbaum und Fotos dieses Browsers in Google Drive liegen; die Prüfliste zieht einmal im Teil nach `#` mit | Der Browser speichert je Adresse getrennt, sonst bliebe Ungesichertes unbemerkt zurück. |
| 2026-12-24 | `?hier` hält die alte Adresse benutzbar | Ausweg, falls die neue einmal ausfällt. |
| 2026-12-24 | Freigegeben werden nur `stammbaum.json` und die acht Sammeldateien, nicht der Ordner | Im Ordner liegen auch das Passwort des Familien-Links und die Schlüssel der Ergänzungen. |
| 2026-12-24 | Der Einladungslink nennt die Kennungen der Dateien, die Dateiauswahl zeigt genau diese (`setFileIds`) | Niemand muss in Google Drive suchen. Ohne Freigabe nützen die Kennungen nichts. |
| 2026-12-24 | Google schickt bei der Einladung keine E-Mail | Sie würde auf eine unlesbare JSON-Datei führen; die App liefert eine eigene Nachricht mit dem richtigen Link. |
| 2026-12-24 | Eigener und geteilter Stammbaum in zwei getrennten Datenbanken des Browsers, Wechsel mit Neuladen | So kann sich nie etwas vom einen in den anderen mischen. |
| 2026-12-24 | „Von diesem Gerät entfernen“ prüft und löscht in einer Transaktion | Ein zweites Fenster könnte dazwischen etwas geändert haben, das noch nicht in Drive liegt. |
| 2026-12-24 | Verwandte schlagen nur die nächsten Angehörigen der Person im Link vor | Vom Verwalter gewählt. Weiter weg wäre unklar, wohin jemand gehört. |
| 2026-12-24 | Das Formular sagt, dass es Vorhandenes nicht zeigt; auf Doppelte weist die App erst beim Prüfen hin | Der Link soll nichts aus dem Stammbaum verraten. |
| 2026-12-24 | „Woher weißt du das?“ kommt in die vertrauliche Notiz | Eine Quelle nennt oft Lebende. |
| 2026-12-24 | Ausgeblendete Personen werden vor dem Auszug entfernt, nicht nur in der Ansicht versteckt | In der Datei für Gäste steht dann gar nichts von ihnen. |
| 2026-12-24 | `schemaVersion` 4, obwohl nur Felder dazukamen | Eine ältere, noch offene Fassung der App würde ausgeblendete Personen sonst in den Familien-Link schreiben. |
| 2026-12-24 | Sicherungen enthalten Vertrauliches (`RESN confidential`, `_VERTRAULICH`), die Datei für andere Programme nur den Vermerk, keine Notiz | Eine Sicherung muss alles wiederherstellen, die andere Datei gibt man weiter. |
| 2026-12-24 | Datenschutz als eigene HTML-Seite neben der App, nicht als Ansicht darin | Google verlangt eine Adresse, die sich von der Startseite unterscheidet und ohne Anmeldung lesbar ist; ein Teil nach `#` zählt nicht als eigene Adresse. |
| 2026-12-24 | Zehn feste Farbprofile, keine frei gemischten Farben | Vom Verwalter gewählt. Bei festen Farben prüft ein Test, dass Schrift und Linien überall gut lesbar sind. |
| 2026-12-24 | Der Ergänzungslink fragt nach dem Namen nach der Heirat, ohne die eingetragene Hochzeit zu nennen | Der Link soll nichts aus dem Stammbaum verraten; bei mehreren Hochzeiten ordnet der Eigentümer zu. |
| 2026-12-24 | „Kompakt“ ist am Handy voreingestellt, Tablet und Computer bleiben bei Normal | Entscheidung des Verwalters: Am Handy passte zu wenig auf den Schirm. Als Handy zählt ein Gerät mit Tippbedienung und unter 600 px an der kurzen Seite, unabhängig von Fenster und Tastatur. |
| 2026-12-24 | Dauerhafte Anmeldung über eine Function bei Cloudflare (Autorisierungscode, Refresh Token) | Entscheidung des Verwalters: Stündlich „Wieder verbinden“ störte den Hauptnutzer. Im Browser allein erneuert Google nur per Klick. Ohne eingerichtetes Geheimnis bleibt das Anmeldefenster. |
| 2026-12-24 | Der Dauerzugang liegt verschlüsselt als `HttpOnly`-Cookie im Browser, bei Cloudflare nichts | Kein Speicher mit Zugängen, der gestohlen werden könnte; Skripte der Seite sehen ihn nicht. Er reicht nur für Dateien der App (`drive.file`). Preis: Cloudflare sieht ihn beim Erneuern kurz, und wer das Gerät benutzt, kommt in den Stammbaum. |
| 2026-12-24 | Dafür Weiterleitung zu Google statt Anmeldefenster | Der dokumentierte Weg für Server; blockierte oder hängende Fenster entfallen. Die App kommt an derselben Stelle zurück. |
| 2026-12-24 | Neue Fassung am Namen der Hauptdatei erkennen, höchstens alle 10 Minuten und nur bei sichtbarer App | Braucht keine zusätzliche Datei und funktioniert auch ohne eingeschaltetes „Ohne Internet“. |
| 2026-12-24 | Titel „Alois’ Ahnenbuch“ als Vorgabe, die alte Vorgabe „Unser Stammbaum“ wird nur in der Anzeige ersetzt | Vom Verwalter gewünscht. Der bestehende Stammbaum zeigt ihn sofort, ohne dass die App von selbst Daten ändert. Preis: Wer wirklich „Unser Stammbaum“ möchte, muss ihn leicht anders schreiben. |
| 2026-12-24 | „Klein“ und „Mittel“ zwischen Kompakt und Normal, „Mittel“ am Computer voreingestellt | Entscheidung des Verwalters nach der Übergabe: Am Laptop war Normal zu groß, das Menü passte nicht auf den Schirm. Tablets bleiben bei Normal, Gewähltes bleibt. |
| 2026-12-24 | Menüzeilen am Computer dürfen bis 32 px schrumpfen, sonst gilt 44 px | Mit der Maus trifft man sie sicher, und deutlich mehr vom Menü ist auf einmal zu sehen. |
| 2026-12-24 | Früher gespeichertes „Normal“ gilt nicht als Wahl | Es kam auch mit, wenn jemand nur die Farben geändert hatte. Größere Stufen bleiben. |
| 2026-12-24 | Eigenes Bedienprotokoll statt eines Analysedienstes, im Speicher des Briefkastens | Wunsch des Verwalters: sehen, wo es hakt, ohne dass der Hauptnutzer etwas schicken muss. Kein fremder Dienst, nichts neu einzurichten. |
| 2026-12-24 | Von Anfang an ein, mit Hinweis bis zum Wegtippen, statt einer Frage vorab | Entscheidung des Verwalters; laut ihm hat der Hauptnutzer zugestimmt und würde die Frage übersehen. Gilt deshalb nur für Eigentümer, nicht für eingeladene Bearbeiter. |
| 2026-12-24 | Beschriftungen nur aus einer festen Liste (`src/model/knoepfe.ts`), nicht gefiltert | Eine Sperrliste könnte Namen übersehen. Preis: Neue Knöpfe erscheinen als „anderer Knopf“, bis sie eingetragen sind. |
| 2026-12-24 | Schreiben mit dem Google-Zugang der App, geprüft bei Google | Ohne Anmeldung könnte jeder das Tageslimit des Speichers verbrauchen, das auch der Briefkasten braucht. Preis: Cloudflare sieht den Zugang beim Prüfen kurz. |
| 2026-12-24 | Verschlüsselt mit einem Schlüssel aus dem Code, erst bei Cloudflare | Braucht keine Einrichtung am Gerät. Preis: anders als bei Ergänzungen sieht die Funktion den Klartext kurz; Familiendaten sind nicht darin, außer jemand schreibt sie in einen Vorschlag. |
| 2026-12-24 | Familien-Link merkt sich, welche Fassung des Stammbaums er zeigt, statt Uhrzeiten zu vergleichen | Vom Verwalter gewünscht: spätestens nach 5 Minuten aktuell. Änderungen anderer Bearbeiter tragen deren Uhrzeit und wären sonst übersehen worden; ein Gerät mit altem Stand überschreibt den Link nicht. |
| 2026-12-24 | „Verbindung trennen“ lässt den letzten gemeinsamen Stand am Gerät | Ohne ihn musste beim neuen Verbinden eine der beiden Fassungen ganz weichen. Benutzt wird er nur für dieselbe Datei; bei einem anderen Konto fragt die App weiter. |
| 2026-12-24 | Der Bau bei Cloudflare wartet selbst auf die Marke `geprueft`, statt eines eigenen Veröffentlichungs-Zweigs | Braucht keine Umstellung bei Cloudflare. Preis: Der Bau steht bis zu 17 der erlaubten 20 Minuten still; deshalb laufen die Ansichten-Tests aufgeteilt. |
| 2026-12-24 | Der Familien-Link zeigt geänderte Geschichten in der alten Fassung, statt sie wegzulassen | Eine berichtigte Kleinigkeit ließe sonst die ganze Geschichte bei den Gästen verschwinden. Der Text liegt dafür ein zweites Mal im Drive des Eigentümers. |
| 2026-12-23 | Familie Muster bleibt als „Beispiel ansehen“ erreichbar | Zum Ausprobieren ohne Anmeldung und ohne Risiko; dient zugleich den Tests. |
| 2026-12-25 | `schemaVersion` 6 für „Offene Fragen“, obwohl nur ein Feld dazukam | Eine ältere, noch offene Fassung der App würde die Fragen beim Zusammenführen sonst verlieren. |
| 2026-12-25 | „Offene Fragen“ nur in „Lücken und Fehler“, ohne Änderungsverlauf | Vom Nutzer so klein wie möglich gewünscht; ein Merkzettel ist keine Angabe zur Familie. |
| 2026-12-25 | Leiter, Ring und Stern als Auswahl beim Fächer | Das Menü soll nicht länger werden. |
| 2026-12-25 | Der Zeitregler nutzt nur Orte mit Jahr und den gesicherten Zeitraum | Nichts raten; Wohnorte ohne Jahr würden sonst ein falsches Bild ergeben. |
| 2026-12-25 | Am Handy beginnen Fächer, Ring und Stern ganz sichtbar statt lesbar | Vom Verwalter gewünscht: erst der Überblick, zum Lesen hineinzoomen. Die Leiter bleibt ausgenommen, sie wäre nur ein schmaler Strich. |
| 2026-12-25 | Umschalter im Reiter „Baum“ statt eines fünften Reiters | Fünf wären am Handy eng, und „Baum“ neben „Stammbaum“ verwechselt man leicht. |
| 2026-12-25 | Vorschläge von Gästen nur über eine Zeile ganz unten auf der Personenkarte | Vom Verwalter verlangt: Die Handy-Ansicht darf dadurch nicht überladen werden. |
| 2026-12-25 | Vorschläge nur als Text, Durchsicht nur durch den Eigentümer | Hält den Gratis-Speicher klein; Bearbeiter haben die Schlüssel in `ergaenzungen.json` nicht. |
| 2026-12-25 | Eigener Schlitz je Familien-Link statt der Bitten | Eine Bitte fasst nur eine Antwort, hier schreiben viele. Einwerfen kann nur, wer Link und Passwort hat, lesen nur der Eigentümer. |
| 2026-12-25 | Schon verteilte Links bekommen die Zeile von selbst | Gedruckte QR-Codes sollen gültig bleiben. |
| 2026-12-25 | Die App lädt eine neue Fassung in einem ruhigen Moment von selbst (ersetzt „nie von selbst“) | Der Hauptnutzer übersieht den Hinweis, und der Verwalter kann nicht aus der Ferne eingreifen. Preis: Ein Fehler kommt schneller an, und „Rückgängig“ geht dabei verloren; der Änderungsverlauf bleibt. |
| 2026-12-25 | Nur auf aufgezählten Seiten zum Ansehen, statt Formulare auszunehmen | Eine vergessene neue Seite wartet dann nur auf den Knopf, statt Eingaben zu verlieren. |
| 2026-12-25 | Höchstens ein Versuch pro Stunde | Bei sehr schlechtem Netz liefert das Gerät weiter die alte Fassung; die App würde sonst immer wieder neu laden. |
| 2026-12-25 | Familienfilm auf einer Zeichenfläche (Canvas) ohne neue Bibliothek, jedes Bild hängt nur vom Zeitpunkt ab | Mit rund 500 Personen flüssig auch auf älteren Geräten; Springen und Anhalten brauchen nichts Eigenes. |
| 2026-12-25 | Im Film ist die Höhe die Zeit, nicht die Generation | Der Stammbaum wächst dann wirklich nach oben, und die Jahreslinien stimmen für alle. |
| 2026-12-25 | Fehlende Geburtsjahre werden im Film nur zum Einreihen geschätzt und nie angezeigt | Sonst fehlten Menschen im Film; der Ring macht kenntlich, dass das Jahr nicht eingetragen ist. |
| 2026-12-25 | Händedruck-Kette nur zwischen nahen Verwandten mit mindestens 5 belegten gemeinsamen Jahren | Entfernte Verwandte haben sich oft nie getroffen, und wer beim Tod des anderen ein Säugling war, erinnert sich nicht. |
| 2026-12-25 | Beim Film lädt die App nie von selbst eine neue Fassung | Er soll nicht mittendrin abbrechen. |
| 2026-12-25 | Logo „A“ als Baum, im Browser-Tab vereinfacht (`favicon.svg`), sonst mit allen Blättern (`logo.svg`) | Vom Verwalter aus vier Entwürfen gewählt. In 16 Pixeln verschwimmen feine Blätter und Wurzeln. |
| 2026-12-25 | Das Logo nicht im Anmeldefenster von Google hinterlegen | Ein Logo löst dort eine Prüfung der App durch Google aus. |
| 2026-12-25 | Kein Menüpunkt „Person“ mehr, dafür „Zuletzt angesehen“ in „Alle Personen“ | Vom Verwalter gewünscht: Es war nicht erkennbar, welche Person er öffnet und warum. |
| 2026-12-25 | „Daten“ heißt „Einstellungen“, „Fotos hinzufügen“ steht im Menü | Die Seite hatte 14 Kästen ohne Ordnung; Fotos hinzufügen ist keine Einstellung. |
| 2026-12-25 | Lebenslauf links, wenn die Geschichte kürzer als 1500 Zeichen ist | Darunter blieb die linke Spalte leer, während rechts alles lang nach unten lief. Entschieden wird beim Öffnen, damit nichts springt. |
| 2026-12-25 | Am Computer drei Ansichten im Stammbaum, „Baum“ und „Familie“ unter derselben Adresse | Alle Links zu einer Person führen so in die gewählte Ansicht. Preis: „Zurück“ macht das Umschalten zwischen beiden nicht rückgängig. |
| 2026-12-25 | „Heute in der Familie“ nur an Gedenktagen hervorgehoben, ohne Symbole | Eine immer getönte Karte übersieht man bald. Kuchen oder Kerzen passen nicht, weil Geburtstage und Todestage nebeneinander stehen. |
| 2026-12-25 | „Partner zeigen“ nur am Computer | Am Handy verstand man das Zeichen nicht, und meist fehlt dadurch nur ein Kästchen. |
| 2026-12-25 | Eigene Suche im Baum neben der Schnellsuche | Die Schnellsuche führt zur Personenkarte und damit aus dem Baum hinaus; so bleibt sie überall gleich. |
| 2026-12-25 | Keine große Überschrift über den Bäumen am Computer, Zeichenerklärung zugeklappt | Der Umschalter sagt schon, welche Ansicht es ist; vier Zeilen Kopf nahmen dem Bild den Platz. |
| 2026-12-25 | Ausgangsperson gefüllt statt mit grünem Rand | Der Rand fiel zwischen den farbigen Rändern nicht auf. Dafür zeigt ihr Kästchen das Geschlecht nur an der Form. |
| 2026-12-25 | Funde einer Recherche als eigene Datei (JSON) statt als GEDCOM | In einer GEDCOM-Datei stünde nicht, wer schon im Stammbaum ist, wie sicher ein Fund ist und was dagegen spricht. |
| 2026-12-25 | Funde und Entscheidungen in `funde.json` neben `stammbaum.json` | Im Stammbaum steht nur Geprüftes, und das Format dort bleibt unverändert. |
| 2026-12-25 | Personen der Recherche nie allein nach der GEDCOM-Kennung zuordnen | Der Stammbaum in Drive kann neu eingelesen sein; dieselbe Kennung gehört dann vielleicht jemand anderem. Ohne eindeutigen Treffer wählt der Nutzer. |
| 2026-12-25 | Die Quelle eines übernommenen Funds steht in der vertraulichen Notiz | Wie bei den Ergänzungen; eine Quellenverwaltung ist bewusst nicht enthalten. |
| 2026-12-25 | Stützt sich ein Fund nur auf WikiTree, behält die App nur den Link | Deren Regeln erlauben Apps nicht, die Daten zu speichern. |
| 2026-12-25 | Im Menü links klappen die Gruppen zu, wenn die Höhe fehlt, statt zu rollen | Vom Verwalter gewünscht: Was man wegrollt, übersieht man. Kleinere Schrift oder engere Zeilen wären für den Hauptnutzer schlechter. |
| 2026-12-25 | Laptop mit Touchscreen und Maus gilt als Computer | Am Laptop des Verwalters waren die Menüzeilen fingerbreit. Preis: Mit dem Finger trifft man sie dort schwerer. |
| 2026-12-25 | „Verbesserung vorschlagen“ am Computer nur als Glühbirne | Spart eine Zeile. Ausnahme von „keine Tooltips als einzige Erklärung“; am Handy steht der Text dabei. |
| 2026-12-26 | Maus zusätzlich an der Benutzung erkennen und je Gerät merken | Am Surface des Verwalters meldete der Browser trotz Maus nur den Finger. Preis: Beim allerersten Mal rückt die Anzeige kurz zusammen. |
| 2026-12-26 | „Abweichung“ bei Funden berechnen statt „abweichend“ zu zeigen | Dort steht oft Belangloses. Berechnet gilt es auch für schon eingelesene Funde und verschwindet, sobald entschieden ist. |
| 2026-12-26 | Lange Liste der Funde kürzen statt Seiten zum Blättern | Auf Seiten verteilt müsste man eine Person länger suchen. |
| 2026-12-26 | „Neue Person“ nur auf den Karten der Funde, nicht in der Liste; „Sicher“ dort weglassen | In der Liste stünde beides fast überall, und „Sicher“ neben „Abweichung“ las sich wie ein Widerspruch. |
| 2026-12-26 | Links zum Kirchenbuch als eigenes Feld (`kirchenbuch`), die Quelle bleibt zusätzlich in der vertraulichen Notiz | Vom Verwalter gewünscht. In der Notiz steht auch, wie sicher der Fund ist; das geht Gäste nichts an. |
| 2026-12-26 | `schemaVersion` 7 holt die Links schon übernommener Funde aus der Notiz | Einmal beim Umstellen: Wer einen Link danach entfernt, bekommt ihn nicht wieder. |
| 2026-12-26 | Links aus bloßen Hinweisen („noch zu prüfen“) nur in der Notiz | Gäste sehen die Links zum Kirchenbuch und sollen nichts Ungeprüftes sehen. |
| 2026-12-26 | Schmale Leisten über den Bäumen nur mit Maus und bis „Mittel“ | Vom Verwalter gewünscht, das Bild gewinnt Höhe. Wer größer stellt, braucht auch größere Knöpfe. |
| 2026-12-26 | Name über den Bäumen grün hinterlegt, bei wenig Platz mit einem Vornamen | In allen drei Ansichten gleich, beim Umschalten springt nichts. Ein abgeschnittener Nachname sagt weniger als ein fehlender zweiter Vorname. |
| 2026-12-26 | Menügruppen zum Aufklappen als Kästen mit Balken und Pfeil im Kreis | Am Laptop des Hauptnutzers sahen die Titel aus wie blasse Menüpunkte. Preis: Gerollt wird schon etwas früher. |
| 2026-12-26 | Geburtstagskalender als Datei, nicht als Abo-Link | Beim Abo lägen Namen und Geburtstage Lebender unter einer Adresse, die jeder mit dem Link öffnen kann. Preis: Neues kommt erst mit einer neuen Datei dazu. |
| 2026-12-26 | 29. Februar in der Kalenderdatei als vier Reihen im Abstand von vier Jahren | „Jedes Jahr am 29. Februar“ zeigen Kalender nur in Schaltjahren, und seltene Regeln versteht vielleicht nicht jedes Programm. |
| 2026-12-26 | Im Geburtstagskalender steht der Name nach der Heirat | So nennt man die Person heute; im Baum bleibt der Geburtsname. |
| 2026-12-26 | Geburtstagskalender am Handy als Liste statt als Monatsblatt | Ein Siebtel der Breite reicht dort nicht für Foto, Name und Alter. |
| 2026-12-26 | Ganzer Stammbaum aus Blöcken je Familie (`src/model/familienbloecke.ts`) statt Ebene für Ebene sortiert | Vom Verwalter gewünscht: Linien sollen sich nicht kreuzen und leicht zu verfolgen sein. Am echten Bestand 7 statt 100 Kreuzungen. Preis: fast doppelt so breit, das Poster braucht mehr Blätter. |
| 2026-12-26 | Schließt sich Verwandtschaft im Kreis, wird die ungünstigste Linie quer gezeichnet, welche, wird ausprobiert | Ohne Kreuzung geht es dort nicht; auf die Wahl der Linie kommt es am meisten an. |
| 2026-12-26 | Die Anordnung wird nur neu berechnet, wenn sich jemandes Verwandtschaft ändert | Bei 1.000 Personen dauert sie gut eine halbe Sekunde; nach jedem Speichern wäre das zu spüren. |
| 2026-12-26 | „Nach Familien getrennt“ nur als Schalter, die Familie des Mannes bleibt verbunden | Doppelte Personen verwirren leicht. Eine feste Regel ist besser zu verstehen als eine, die nach Platz entscheidet. |
| 2026-12-26 | „Eintrag vorlesen lassen“ zweimal am Tag statt sofort | Entscheidung des Verwalters: kostet nichts. Preis: bis zu einem halben Tag warten; eine schnelle Stufe ließe sich ohne Änderung der Bedienung davorsetzen. |
| 2026-12-26 | Eigener Code für den Vorleser, der nur Leseaufträge öffnet | Mit dem Code des Briefkastens läge auch offen, was Verwandte geschrieben haben. |
| 2026-12-26 | Cloudflare entschlüsselt Leseaufträge beim Abholen, anders als Ergänzungen | Der Vorleser hat keinen Schlüssel, nur den Zugang. Gespeichert ist trotzdem nur Verschlüsseltes. |
| 2026-12-26 | Höchstens 5 Lesungen am Tag, vom Dienst gezählt | Das Kontingent des Vorlesers soll nicht leer werden, auch wenn dort etwas schiefgeht. |
| 2026-12-26 | Bestätigen je Angabe statt Häkchen und „Übernehmen“ | Für den Hauptnutzer zwei Knöpfe und sonst nichts. Eltern sind nur dann ein Tippen, wenn es keine Verwechslung geben kann. |
| 2026-12-26 | Das aufbereitete Bild des Eintrags kommt bei der Person unter „Dokumente“, aber nie in den Familien-Link | Vom Verwalter gewünscht (ersetzt „wird nicht gespeichert“ aus 0.66.0). Ob Matricula die Weitergabe erlaubt, ist ungeklärt. |
| 2026-12-26 | Diese Bilder erkennt man an der Vorsilbe der Kennung, nicht an einem neuen Feld | Kein neues Datenformat für eine Sperre, die vielleicht wieder wegfällt. |
| 2026-12-26 | Stellen im Foto als Rechtecke in Tausendsteln statt als Vielecke | Unabhängig von der Bildgröße, leicht zu prüfen; mehrere Rechtecke je Feld genügen für versetzte Zeilen. |
| 2026-12-26 | Die Kästen der Menügruppen auch bei ganz offenem Menü | Vom Verwalter gewünscht: Die Rubriken heben sich so überall gleich ab. |
| 2026-12-26 | „Alles löschen“ in der Auswertung ohne Papierkorb, mit Rückfrage | Vom Verwalter so freigegeben. Betrifft nur Aufzeichnungen und Vorschläge, nie den Stammbaum; sie verfallen ohnehin nach 30 Tagen. |
| 2026-12-26 | Der Dienst merkt sich den Zeitpunkt des Löschens und kürzt, was Geräte danach schicken | Jedes Gerät schickt seinen ganzen Tag neu, sonst käme Gelöschtes nach Minuten zurück. |
| 2026-12-26 | Startseite, Stammbaum und „Alle Personen“ im kräftigsten Kasten, ohne Titel | Vom Verwalter gewünscht: Neben den Rubriken in Kästen gingen sie unter. |
| 2026-12-26 | Der Menüpunkt „Fächer“ heißt „Schaubilder“, die Adresse bleibt `/faecher` | Dahinter stehen mehrere Ansichten, der Stern zeigt auch Nachkommen. Gemerkte Links gelten weiter. |
| 2026-12-26 | Vorschläge auf einer Seite schweben über dem Inhalt, im Fenster stehen sie darin | Schöben sie den Inhalt weg, ginge der nächste Klick darunter daneben. |
| 2026-12-26 | Zuletzt angesehene Personen als Kennungen im Browser, nicht in Google Drive | Was man ansieht, geht andere Bearbeiter nichts an. „Von diesem Gerät entfernen“ löscht sie mit. |
| 2026-12-26 | Vulgoname als eigenes Feld, beim Umstellen aus dem Nachnamen gefüllt statt zu fragen | Vom Verwalter so gewünscht. „vlg.“ ist eindeutig, die Fassung davor liegt in den Sicherungen, jede Änderung ist einzeln zurücknehmbar. „v.“ wird nicht gedeutet, es kann auch „von“ heißen. |
| 2026-12-26 | Abgekürzte Hofnamen werden nicht zusammengelegt | Ob zwei Schreibweisen denselben Hof meinen, weiß nur die Familie. |
| 2026-12-26 | In der GEDCOM-Datei steht der Vulgoname als `_VULGO` und zusätzlich als weiterer Name | GEDCOM 5.5.1 kennt kein Feld dafür. So bleibt er in anderen Programmen sichtbar und kommt beim Einlesen genau zurück. |
| 2026-12-26 | Lebenslinien, Herkunft und Jahresringe als weitere Schaubilder neben Fächer, Ring und Leiter | Vom Verwalter gewünscht. Dieselbe Seite, damit das Menü nicht länger wird. |
| 2026-12-26 | Ströme der Herkunft behalten die Farbe ihres Ursprungs bis zur Person | Sonst zeigte die Farbe rechts nur den Geburtsort der Eltern; die Frage ist, woher die Familie kommt. Höchstens sechs Farben, der Rest ist grau. |
| 2026-12-26 | Jahresringe: rundherum das Kalenderjahr, Farben fest wie Holz statt nach Farbprofil | So hat jeder Punkt einen Sinn und nichts ist geraten; am Schirm sieht das Poster aus wie gedruckt. |
| 2026-12-26 | Doppelfächer ersetzt den Stern | Vom Verwalter gewünscht: etwas Besseres als der Stern. Eine Sanduhr aus Kästchen gibt es schon als „Baum“ und sie wird bei vielen Nachkommen sehr breit; im Halbkreis haben auch über 100 Platz. |
| 2026-12-26 | „Im gleichen Alter“ und „Familientisch“ ersetzen den Ring | Vom Verwalter nach einer Probe so gewünscht. Der Ring zeigte dieselben Vorfahren wie der Fächer; alte Links darauf öffnen den Fächer. |
| 2026-12-26 | Jahresringe samt Poster wieder entfernt | Der Verwalter fand sie sinnlos. |
| 2026-12-26 | Schaubilder ohne Überschrift, dafür in jedem dieselbe Kopfzeile mit gleich breiten Teilen | Unterschiedlich lange Überschriften und Knöpfe, die nur manche Ansichten hatten, ließen beim Wechseln alles springen. |
| 2026-12-26 | Im gleichen Alter: Aussagen nur aus eingetragenen Daten, sonst fehlt die Zeile | Ein fehlendes Hochzeitsdatum heißt nicht „ledig“. Der Regler zählt ganze Lebensjahre, weil oft nur das Jahr bekannt ist. |
| 2026-12-26 | Am Familientisch sitzen nur die nächsten Verwandten, gezählt über Eltern, Kinder und Ehen | Mehr als 32 Stühle sind nicht mehr lesbar. |
| 2026-12-26 | „Namenserbe“ als weiteres Schaubild, Schreibweisen über eine feste Liste zusammengefasst | Vom Verwalter nach einer Probe so gewünscht. Nur eindeutige Formen; ähnliche, aber eigene Namen wie Johanna oder Matthias und Matthäus bleiben getrennt. |
| 2026-12-26 | Namenserbe sagt „heißt wie“, nicht „benannt nach“ | Belegt ist nur der gleiche Name, nicht die Absicht der Eltern. |
| 2026-12-26 | Hofgeschichte wird beim Anzeigen geschätzt und erst nach „Stimmt so“ oder „Ändern“ gespeichert | Nichts still übernehmen. Ändern sich Lebensdaten, ziehen die Schätzungen mit; Bestätigtes bleibt. |
| 2026-12-26 | Ein Hof hängt am Namen, nicht an einer Kennung in der Person | Der Vulgoname ist schon da. Beim Umbenennen ändert die App beides zusammen; gleichnamige Höfe lassen sich nicht unterscheiden. |
| 2026-12-26 | Kennung eines Hofs aus seinem Namen | Zwei Geräte ohne Verbindung legen so denselben Hof nicht doppelt an. |
| 2026-12-26 | Nur drei Familienfarben bei den Höfen, der Rest neutral | Mehr Farben sind bei Farbfehlsichtigkeit nicht mehr sicher zu unterscheiden. |
| 2026-12-26 | Gäste sehen keine Höfe | Besitz und Vermögen gehen nur die Familie an; Teile freizugeben braucht eigene Regeln. |
| 2026-12-26 | `schemaVersion` 9 für Höfe, obwohl nur Felder dazukamen | Eine ältere, noch offene Fassung der App würde sie beim Zusammenführen sonst verlieren und das Vermögen Gästen zeigen. |
| 2026-12-26 | Kopf der Personenseite als Lebensweg auf einer Linie | Das Wichtigste auf einen Blick, in eigener Gestaltung statt der bei anderen Programmen üblichen dunklen Balken mit vielen Schildchen. |
| 2026-12-26 | Das Schildchen nennt die Verwandtschaft zur Stammperson | Die App weiß nicht, wer gerade davor sitzt; die Stammperson ist überall derselbe Bezugspunkt. |
| 2026-12-26 | Vorschläge an der Lücke zeigen nur, was sofort zu entscheiden ist | Ganze Ketten von Ungeprüftem sähen im Baum aus wie Vorfahren. Was dahinter wartet, steht als Zahl im Fenster. |
| 2026-12-26 | „Später“ blendet den Vorschlag im Baum aus | Sonst täte der Knopf dort scheinbar nichts; in der Liste der Funde bleibt er stehen. |
| 2026-12-26 | Funde nach dem Öffnen im Hintergrund laden, höchstens alle 10 Minuten | Der Baum soll nicht darauf warten. Entscheidungen lesen die Datei ohnehin vorher neu. |
| 2026-12-26 | „Wie alt man wurde“ nach dem Jahrhundert des Todes, nicht der Geburt | Von den im 20. Jahrhundert Geborenen leben viele noch. Zählten nur die Verstorbenen, sähe es aus, als wären sie jung gestorben. |
| 2026-12-27 | „Fotowand“ und „Familie in Zahlen“ auch im Menü links; wird es knapp, rücken mit der Maus die Zeilen in den Kästen auf 1,7 rem zusammen, bevor etwas zuklappt | Der Verwalter sucht beides dort. Ohne das Zusammenrücken klappte das Menü durch die zwei Zeilen an seinem Laptop gerechnet wieder zu. |
| 2026-12-27 | „Familie in Zahlen“: Berufe und jüngste Eltern fehlen, das Gerät merkt sich Ausgeblendetes statt Gewähltes | Berufe sind fast alle verschieden geschrieben, sehr junge Eltern sind meist Tippfehler oder heikel. So erscheinen später dazugekommene Abschnitte von selbst. |
| 2026-12-26 | Fotowand nach dem Geburtsdatum der Personen gereiht | Ein Aufnahmedatum haben nur wenige Fotos. |
| 2026-12-26 | Gäste tragen an der Lücke im Baum ein, sehen es selbst sofort, alle anderen erst nach Übernahme | Vom Verwalter gewünscht („Mitbauen“). Gleichzeitiges Bearbeiten bräuchte einen Server mit den Daten, und Falsches wäre sofort für alle da. |
| 2026-12-26 | Gestricheltes nur in den Stammbaum-Ansichten, gerechnet aus einer Kopie | Fächer, Zahlen und Suche sollen nur zeigen, was wirklich eingetragen ist. |
| 2026-12-26 | Person aus einer Lücke ist beim Prüfen angehakt, wenn es niemand Ähnlichen gibt | Ein Klick genügt so. Bestätigen muss der Eigentümer weiter selbst; bei Verdacht auf Doppelte bleibt es abgewählt. |
| 2026-12-26 | Fotos von Gästen: 3 je Vorschlag, 3 MB, 25 MB je Link und Tag | Den Link kann jemand Fremder haben. Auch wenn 30 Tage niemand abholt, bleiben so je Link höchstens 750 MB im Gratis-Speicher von 1 GB. Ersetzt „nur als Text“ vom 25.12. |
| 2026-12-26 | „Neu in der Familie“ nennt nur die Art der Angabe | Der Wert steht bei der Person, wenn der Link ihn zeigen darf; hier könnte er etwas über Lebende verraten. |
| 2026-12-26 | Vorausgefüllter Link zu FamilySearch ersetzt die WikiTree-Suche samt Umweg über Cloudflare | WikiTree brachte für die Familie nichts, FamilySearch hat Kärntner Kirchenbücher. Eine Suche in der App bräuchte dort eine Zulassung. |
| 2026-12-26 | „Kärnten, Österreich“ als beliebiger Ort statt als Geburtsort | So zählen auch Trauungen und Sterbefälle, bei denen kein Geburtsort steht. Vorerst fest eingetragen, weil der Bestand fast nur dort spielt. |
| 2026-12-26 | Bei FamilySearch nur Verstorbene, Name und Jahr stehen in der Adresse | Anders lässt sich die Suche nicht vorausfüllen. Bei Lebenden gibt es den Knopf nicht. |
| 2026-12-27 | Jahresansicht der Geburtstage als Listen je Monat statt als kleine Kalender mit Punkten | Bei Punkten müsste man jeden Tag anklicken, um zu sehen, wer es ist. |
| 2026-12-27 | „Person suchen“ statt „Schnellsuche“ mit „Strg+K“ | Vom Verwalter gewünscht. Der Hinweis auf die Taste sagt dem Hauptnutzer nichts; sie funktioniert weiter. |
| 2026-12-27 | Die Hofzeile auf der Personenkarte wird aus der Hofseite abgeleitet, nicht eigens gespeichert | Jede Angabe steht nur an einer Stelle und kann sich nicht widersprechen. |
| 2026-12-27 | Eltern und Ehepartner ohne eigene Lebensdaten gelten als verstorben, wenn Geburt des Kindes, Heirat oder Tod des Partners über 110 Jahre her sind | Gerade bei alten Vorfahren fehlen die Daten oft; ohne diese Regel fielen sie aus der Suche. |
| 2026-12-27 | Heißt eine Frau wie ihr Mann, geht an FamilySearch nur ihr Vorname | Dann ist es vermutlich der Ehename; in den Kirchenbüchern steht der Geburtsname. |
| 2026-12-27 | Eltern und Ehepartner nur auf Wunsch mitsuchen | Eine Probe mit Konto: 1.134 statt 1.222 Treffer, und ein passender Eintrag stand nicht mehr unter den ersten. Vermutlich, weil der Vater dort abgekürzt ist („And“). |
| 2026-12-27 | Der Hinweis „… Rückgängig“ steht am PC in der Leiste oben statt unten im Menü | Unten nahm er dem Menü Höhe weg, und die Gruppen klappten zu. Darübergelegt verdeckte er dauerhaft Menüpunkte. |
| 2026-12-27 | Personenseite und Bearbeiten am PC flacher, Lesetext bleibt gleich groß | Vom Verwalter gewünscht. Kleiner werden nur Überschriften, Abstände und mit der Maus die Klickflächen (Variante `dicht`); wer die Anzeige größer stellt, behält große Knöpfe. |
| 2026-12-27 | „Mehr zu dieser Person“ am PC als Zeile unter dem Kopf statt im Kasten für Fotos | Es hat mit Fotos nichts zu tun und wäre dort nicht zu finden. |
| 2026-12-27 | Der Hinweis zum Vulgonamen schwebt über dem Formular | Schöbe er die Felder darunter weg, ginge ein Klick daneben. |
| 2026-12-27 | Hobby nur aus einer eigenen Zeile „Hobby …“ beim Beruf übernehmen, nicht aus der Lebensgeschichte | Dort steht es in ganzen Sätzen; herausgelöst wäre es geraten. |
| 2026-12-27 | `schemaVersion` 10 für das Hobby, Gäste sehen es bei Lebenden nicht | Eine ältere, noch offene Fassung verlöre das Feld beim Zusammenführen. Die Freigabe für Lebende nennt nur den Beruf. |
| 2026-12-27 | „Zur Stammperson“ fehlt, wenn man schon dort ist | Der Knopf täte nichts. |
| 2026-12-27 | Art der Elternschaft je Elternteil beim Kind (`elternArt`), nicht an der Familie | Der Vater kann leiblich sein und die Mutter Stiefmutter; Geschwister im selben Haushalt können verschieden sein. |
| 2026-12-27 | Höchstens zwei Elternpaare, das erste steht im Baum | Deckt leibliche und Adoptiv- oder Stiefeltern ab. Alles, was nur ein Paar kennt, rechnet weiter mit dem ersten. |
| 2026-12-27 | `schemaVersion` 11, obwohl nur Felder dazukamen | Eine ältere, noch offene Fassung verlöre die Angaben beim Zusammenführen. |
| 2026-12-27 | „Wie verwandt?“ nimmt bei gleicher Länge den leiblichen Weg | Der andere steht darunter. Ist der Weg über Adoptiveltern kürzer, geht er vor. |
| 2026-12-27 | Gäste sehen Stief-, Adoptiv- und Pflegeeltern nur, wenn Kind und Eltern verstorben sind | Die Angabe betrifft beide. Bei Lebenden bleibt das Paar aus dem Baum ohne Zusatz stehen. |
| 2026-12-27 | Der Schalter „Stief-, Adoptiv- und Pflegeeltern zeigen“ erscheint im Baum erst, wenn es solche Eltern gibt | Sonst täte er nichts und nähme Platz. Unter „Anzeige“ steht er immer. |
| 2026-12-27 | Aufzeichnung je Stammbaum getrennt, Kennung als Prüfsumme der Drive-Kennung | Auf allen Geräten gleich, ohne etwas in den Stammbaum zu schreiben; der Dienst erfährt weder Namen noch Datei. |
| 2026-12-27 | Früheres nur zuordnen, wenn das Gerät bei einem einzigen Stammbaum vorkommt | Sonst wäre es geraten. Der Rest steht unter „Früher“ und verfällt nach 30 Tagen. |
| 2026-12-27 | Hilfe für den Anfang statt Video oder Anleitung | Beides veraltet mit jeder Version und wird kaum gelesen; so entsteht beim Lernen schon der eigene Stammbaum. |
| 2026-12-27 | „Erste Schritte“ und Hinweise merkt sich das Gerät, nicht die Datei | Kein neues Datenformat, und beim Hauptnutzer erscheint nichts von selbst. Am zweiten Gerät fehlt die Liste, bis man sie in den „Einstellungen“ holt. |
| 2026-12-27 | Im geführten Anfang heißt das Feld „Nachname bei Geburt“ | Der Stammbaum führt den Geburtsnamen. Nur „Nachname“ verleitet Verheiratete zum Ehenamen, dann passen Eltern und Geschwister nicht dazu. |
| 2026-12-27 | Vorgabe „Unser Ahnenbuch“ für neue Stammbäume, die alte gilt nach Entstehungstag weiter | „Alois’ Ahnenbuch“ gehört dem Hauptnutzer; seine Daten bleiben unverändert. |
| 2026-12-27 | Neue Familien-Links zeigen Geburtsdaten von Lebenden, bestehende erst auf Wunsch | Wunsch des Eigentümers. Schon verteilte Links sollen nicht plötzlich mehr verraten. |
| 2026-12-27 | Eigener Mitbau-Link je Person statt mehr Rechte im Familien-Link | Er zeigt mehr und nimmt mehr an. Einzeln abschaltbar, und es ist klar, von wem etwas kommt. |
| 2026-12-27 | Auch über den Mitbau-Link kommt nichts von selbst hinein | Der Eigentümer will sehen, was neu ist. Neues geht dafür mit einem Klick hinein, Geändertes und mögliche Doppelte nur einzeln. |
| 2026-12-27 | Kennungen neuer Personen ergeben sich aus dem Brief | Nur so passen Einträge, die auf einem noch ungeprüften aufbauen, auch nach dem Übernehmen. Ein zweiter Versuch trägt nichts doppelt ein. |
| 2026-12-27 | Ohne Code des Briefkastens kein Mitbau-Link, und der Code steht nie darin | Er öffnet Briefkasten und Auswertung zugleich. |
| 2026-12-27 | Am Handy oben eine Zeile statt zwei, Suche und Stammperson dort nur als Zeichen | Vom Verwalter gewünscht: mehr Platz für den Inhalt. „Zurück“ behält den Namen, weil er am meisten sagt; die Lupe steht über dem Baum schon genauso. |
| 2026-12-27 | Schaubilder am Handy über einen Knopf mit Auswahlfenster statt acht Knöpfen | Sie brauchten fast ein Drittel der Höhe. Ein Tipp mehr, dafür ist das Bild ganz zu sehen. Seitlich rollende Knöpfe hätten die hinteren versteckt. |
| 2026-12-27 | Leiter am Handy hochkant, alle Vorfahren rechts vom Paar | Links und rechts vom Paar braucht sie doppelt so viel Breite und war abgeschnitten. |
| 2026-12-27 | Eigene dichte Anordnung ab 1024 px Breite und unter 768 px Höhe (`flach` in `index.css`, `useFlach`), ohne Schalter | Vom Verwalter gewünscht: Am niedrigen Laptop musste man viel rollen, „Weiter“ im Anfang lag unter dem Rand. Gespart wird an Leerraum und Leisten, nicht an der Schrift. Die Höhe gilt für das Fenster, nicht für das Gerät. |
| 2026-12-27 | Bei wenig Höhe beginnt der Baum kleiner (Startgröße 0,58 statt 0,8) | So sind im Musterbaum bei 625 px Höhe alle vier Generationen zu sehen; noch kleiner wären die Namen kaum zu lesen. |
| 2026-12-27 | „Verheiratet?“ wird beim Eintragen des zweiten Partners gefragt, ohne Vorauswahl | Vom Verwalter gewünscht: Nachträglich eingetragen geht die Heirat leicht vergessen. Eine Vorauswahl würde etwas behaupten, das niemand gesagt hat. |
| 2026-12-27 | „Nein“ und „Weiß ich nicht“ werden nicht gespeichert | Das bräuchte ein neues Datenformat, und im Baum hieße beides weiterhin „keine Heirat eingetragen“. |
| 2026-12-27 | „Hochzeit auch eintragen“ beim Namen ist nur bei neuen Einträgen mit genau einem Partner angehakt | Bei älteren Einträgen käme sonst beim Speichern etwas dazu, das man nicht wollte; bei mehreren Partnern wäre es geraten. |
| 2026-12-27 | Im Mitbau-Link geht die Hochzeit als eigener Brief der neuen Person, wie Fotos | So braucht es kein neues Format, und Hochzeit und Namen lassen sich beim Prüfen einzeln abwählen. Im gewöhnlichen Familien-Link fragt das „+“ nicht danach, weil dort nichts an noch Ungeprüftes anschließen kann. |
| 2026-12-27 | Rückfrage beim Verlassen bietet „Speichern“ als Hauptknopf | Laut Nutzungsprotokoll wurden Eingaben verworfen, nachdem im Fenster „Heirat“ gespeichert worden war. „Speichern“ dort gilt nur der Familie, das sieht man nicht. |
| 2026-12-27 | Der zweite Klick eines Doppelklicks wird an einer Stelle für die ganze App abgefangen (`src/lib/doppelklick.ts`) | Im Nutzungsprotokoll wird vieles doppelt angeklickt, wie von Windows gewohnt: „Zurück“ sprang zwei Seiten, Aufgeklapptes ging gleich wieder zu. Gezählt wird, was der Browser als Doppelklick meldet, also mit der Geschwindigkeit, die am Computer eingestellt ist. |
| 2026-12-27 | Beim Bearbeiten ein Abschnitt auf einmal mit einer Liste statt aufklappbarer Teile und Sprungleiste | Vom Verwalter gewünscht: Es fehlte die Übersicht. Das Formular war am kleinen Laptop 3,5 Bildschirme lang, mit rund 30 großteils leeren Feldern. |
| 2026-12-27 | Der Abschnitt steht in der Adresse (`?abschnitt=…`), am Handy mit eigenem Schritt im Verlauf | So führt „Zurück“ am Handy vom Abschnitt zur Liste statt aus dem Formular, und andere Seiten können direkt hineinführen. |
| 2026-12-27 | Bedienung genauer aufzeichnen, auch Mausbewegung, für die Analyse statt zum Lesen | Vom Verwalter gewünscht. Zweimal je Sekunde mit dem Namen des Knopfs darunter zeigt Suchwege; jeden Punkt aufzuzeichnen brächte nur Menge. |
| 2026-12-27 | Der Hinweis erscheint nach der Erweiterung noch einmal | Wer nur Klicks erwartet hat, soll von der Mausbewegung wissen und ausschalten können. |
| 2026-12-27 | Tage werden im Browser verkleinert und einzeln geholt | Spart Platz und passt meist noch in die 64 KB, die beim Schließen durchgehen. Alle Tage auf einmal zu entschlüsseln, überschritte die Rechenzeit des kostenlosen Dienstes. |
| 2026-12-27 | „Weiter: …“ speichert jeden Abschnitt gleich, ein Klick in der Liste nicht | Vom Verwalter gewünscht: der Reihe nach eintragen, ohne etwas zu verlieren. Wer nur nachsieht, soll nichts auslösen; davor schützt weiter die Rückfrage beim Weggehen. |
| 2026-12-27 | Ändert sich die Person, während das Formular offen ist, übernimmt es alles, was dort nicht angefangen ist | Sonst stünde nach „Weiter“ und „Rückgängig“ noch das Zurückgenommene im Formular. |
| 2026-12-27 | In der Familie ein Fenster je Thema statt eines für alles | Die langen Beschriftungen sagten nicht, was sich öffnet, und „Lösen“ stand neben Heirat und Notiz. |
| 2026-12-27 | Die Hand als Mauszeiger kommt aus einer Regel in `src/index.css` | Tailwind zeigt bei Knöpfen den Pfeil; einzeln gesetzt, fehlte sie bei den meisten. |
| 2026-12-27 | „Familientisch“ wieder entfernt | Der Verwalter fand ihn ohne Nutzen. Alte Links öffnen den Fächer derselben Person. |
| 2026-12-27 | „Wanderung“ auf der Straßenkarte mit wenigen festen Ausschnitten statt einer mitfahrenden Kamera | Vom Verwalter nach einer Probe gewünscht. Eine Kamera, die ständig fährt, lädt dauernd neue Kacheln; OpenStreetMap bittet um Sparsamkeit. Geladen wird erst, wenn der Ausschnitt steht. |
| 2026-12-27 | Weltgeschichte in den Lebenslinien statt als eigenes Schaubild, nur elf Ereignisse | Vom Verwalter gewünscht. Dort steht schon, wer wann gelebt hat. Mehr Marken überdeckten einander. |
| 2026-12-27 | Quellen der Ereignisse: austria-forum.org (Schicksalstage, Volksabstimmung), parlament.gv.at (1848), bundeskanzleramt.gv.at (1774, 1995), meinbezirk.at (Bahn Villach–Tarvis 1873), Wikipedia „Illyrian Provinces“ (1809 bis 1813/14) | Bei den Weltkriegen, 1938 und der Mondlandung Allgemeinwissen, nicht eigens nachgeschlagen. |
| 2026-12-27 | Bilder aus Kirchenbüchern kommen mit der Datei der Funde und liegen je einzeln in Drive | Das Repository ist öffentlich, dort dürfen sie nicht hinein. `funde.json` wird bei jeder Entscheidung ganz gelesen und geschrieben und soll klein bleiben. |
| 2026-12-27 | Diese Bilder bleiben bei den Funden und gehen nicht in den Stammbaum über | Ob Bilder von Matricula weitergegeben werden dürfen, ist ungeklärt; so können sie in keinen Familien-Link geraten. |
| 2026-12-27 | Neue Abhängigkeit `@vladmandic/face-api` (MIT) für „Gesichter“ | Findet Augen und Kinn im Browser, ohne Dienst von außen; an echten alten Fotos erprobt. Von Hand ausrichten wollte der Verwalter niemandem zumuten. Rund 1,6 MB, geladen erst beim Öffnen dieses Schaubilds. Benutzt wird nur, wo ein Gesicht ist, nicht wem es gehört. |
| 2026-12-27 | „Im gleichen Alter“ heißt auf dem Knopf „Gleich alt“ | Mit neun Schaubildern passte die Kopfzeile sonst nicht mehr in eine Zeile. |
| 2026-12-28 | Links zum Kirchenbuch gesammelt übernehmen, wenn sonst nichts dazukommt | Vom Verwalter gewünscht. Sicher eingestuft und ohne Widerspruch gibt es nichts abzuwägen; alles andere bleibt auf einzelnen Karten. |
| 2026-12-28 | Bei wenig Höhe steht der Weg in der Seitenleiste; die Zeile oben erscheint nur mit „Rückgängig“ und lässt sich schließen | Vom Verwalter freigegeben, nach Fotos vom Laptop: Die Zeile war meist fast leer und kostete jede Seite Höhe. „Zuletzt besucht“ öffnet dort die Liste der letzten Personen. |
| 2026-12-28 | Bei wenig Höhe stehen die Kinder zu zweit unter dem Partner, nicht rechts unter den Geschwistern | So bleibt die Reihenfolge Eltern, Person, Kinder erhalten, und viele Geschwister schieben die Kinder nicht aus dem Bild. |
| 2026-12-28 | „+ Vater“ und „+ Mutter“ sitzen im ganzen Stammbaum auf dem Rand des Kästchens | Davor verlaufen die Linien zu den Eltern des Partners; die Knöpfe sahen aus, als gehörten sie dorthin. |
| 2026-12-28 | Heirat und Scheidung in einem Fenster „Partnerschaft“, über alle Ringe erreichbar, dieselben Felder unter „Leben“ | Vom Verwalter freigegeben. Die Scheidung steckte hinter „Heirat“ und „+ Scheidung“ und war nicht zu finden. „Leben“ ist für Daten, „Familie“ für Personen. |
| 2026-12-28 | „Falsch zugeordnet?“ statt „Verbindung lösen“, mit Rückfrage bei Paaren | Der alte Name klang nach Scheidung, trennte aber die Verknüpfung. |
| 2026-12-28 | „Getrennt“ ohne Heirat gibt es nicht, „Nicht verheiratet“ wird nicht gespeichert | Beides bräuchte ein neues Datenformat; bis dahin passt es in die Notiz. |
| 2026-12-28 | Leere Felder löschen weder Heirat noch Tod | „Verheiratet“ oder „verstorben“ ist auch ohne Datum eine Angabe. Entfernt wird nur ausdrücklich. |
| 2026-12-28 | „Verstorben“ ist ein Häkchen, das Sterbedatum kommt erst danach | Vom Verwalter freigegeben. Ein leeres Datumsfeld sagt nicht, ob jemand lebt oder nur das Datum fehlt. |
| 2026-12-28 | Gäste haken an, von wem jemand geschieden ist, statt den Namen zu tippen | Vom Verwalter freigegeben. Damit ist klar, welche Ehe gemeint ist, und niemand wird doppelt eingetragen. |
| 2026-12-28 | Der Name nach der Heirat wird der Hochzeit über Datum oder Partnernamen zugeordnet, ohne Verweis in den Daten | Vom Verwalter freigegeben ist die Frage bei jeder Hochzeit. Ein Verweis bräuchte ein neues Datenformat; Uneindeutiges bleibt offen statt geraten. |
| 2026-12-28 | Der Kopf der Personenseite zeigt alle Partner, aber keine weiteren Ereignisse | Alle Partner hat der Verwalter gewünscht. Taufe, Beruf und Wohnorte machten den Kopf am Handy lang und stehen im Lebenslauf. |
| 2026-12-28 | Von wem ein Text aus dem Kirchenbuch handelt, steht in der Datei mit den Funden (`textZu`), die App rät nicht | Vater und Sohn heißen oft gleich, und Einträge von Geschwistern belegen nur die Eltern. Am Namen erraten, landete mancher Text bei der falschen Person. |
| 2026-12-28 | Der Text kommt in die Lebensgeschichte statt in ein neues Feld | Dort wird gelesen, vorgelesen und gedruckt; es braucht kein neues Datenformat, und Gäste sehen Geschichten nur nach Freigabe. |
| 2026-12-28 | In den Baumansichten gibt es nur eine ausgewählte Person | Vom Verwalter gewünscht: Angeklickte Person und Ausgangsperson waren zweierlei, und beim Umschalten ging die falsche mit. |
| 2026-12-28 | Im ganzen Stammbaum gehen die Farben immer von der Stammperson aus | Sonst färbte und ordnete sich das ganze Bild bei jeder Auswahl um. |
| 2026-12-28 | `schemaVersion` 12 für „Nicht verheiratet“, obwohl nur ein Feld dazukam | Eine ältere, noch offene Fassung der App verlöre die Angabe beim Zusammenführen. |
| 2026-12-28 | Partnerschaften werden nur beim Zeigen nach der Zeit geordnet | Vom Verwalter gewünscht. Die gespeicherte Reihenfolge bleibt, so ordnet sich alles neu ein, sobald ein Datum dazukommt, und das Datenformat ändert sich nicht. |
| 2026-12-28 | „Partner übereinander“ als Schalter, zu Beginn aus | Vom Verwalter gewünscht. Am echten Bestand ist „Baum“ damit im Schnitt 40 % schmaler, der ganze Stammbaum 23 %, aber gut doppelt so hoch; das Poster braucht mehr Blätter. |
| 2026-12-28 | Dafür im „Baum“ eigene Berechnung der Stellen (`src/model/spaltenbaum.ts`), family-chart sagt nur, wer zu sehen ist | family-chart kennt Partner nur nebeneinander. |
| 2026-12-28 | Vertrauliches steht auf der Personenseite ganz unten, sichere Quellen mit Kirchenbuch-Link nur unter „Bearbeiten“ | Vom Verwalter gewünscht: Der Kasten zwischen Kopf und Fotos störte, und der Link stand doppelt da. Weniger sichere Quellen bleiben sichtbar, weil der Knopf die Unsicherheit nicht nennt. |
| 2026-12-28 | Lebensweg am PC in einer Zeile, ab fünf Stationen richten sich die Spalten nach dem Inhalt | Vom Verwalter gewünscht. Kurze Angaben bleiben ganz, nur lange brechen um; ab fünf Partnern wären die Spalten zu schmal. |
| 2026-12-28 | Linien mit runden Ecken statt ganz geschwungen, gerundet erst beim Zeichnen | Vom Verwalter gewünscht. Als Kurven kämen sich dicht liegende Linien näher und wären schwerer zu verfolgen; Kreuzungen und Poster rechnen weiter mit geraden Stücken. |
| 2026-12-28 | „Partner übereinander“: Abstand heißt früher, ab drei Partnern eine gemeinsame einfache Seitenlinie | Vom Verwalter gewünscht. Vorher hieß der Abstand nur, dass kein Platz an der Person war, und Doppellinie, Striche und Klammer verwirrten. |
| 2026-12-28 | Die Farben der Vater- und Mutterseite folgen in Baum und ganzem Stammbaum der ausgewählten Person, statt der Stammperson | Vom Verwalter gewünscht. Angeordnet wird weiter von der Stammperson bzw. der Person in der Mitte aus, damit nichts springt. |
| 2026-12-28 | Die Ansichten im Stammbaum heißen „Familie“, „Verwandte“, „Alle“, von wenig nach viel | Vom Verwalter gewünscht. „Stammbaum“, „Baum“ und „Ganzer Stammbaum“ sagten fast dasselbe; dass sich der Ausschnitt ändert, stand nirgends. Voreingestellt bleibt am Computer „Verwandte“ (bisher „Baum“). |
| 2026-12-28 | Das Wort „Stammperson“ und ihr Stern verschwinden aus der Oberfläche, umstellen nur in den „Einstellungen“ | Vom Verwalter gewünscht. Zwei besondere Personen nebeneinander verwirrten, wer gerade ausgewählt ist. Im Hintergrund bleibt sie: für den Anfang, das Schildchen „Großmutter von …“ und den Weg zurück. |
| 2026-12-28 | „Zurück zu Alois“ fehlt am PC, wenn „Zurück“ links schon zu derselben Person führt | Sonst stünde zweimal fast dasselbe in einer Zeile. |
| 2026-12-28 | Geburt, Tod und „Heute“ im Kopf der Personenseite öffnen ein eigenes Fenster | Vom Verwalter gewünscht, wie bei den Ringen. „Verstorben“ steht erst hinter „Heute“, damit es nicht bei jedem Lebenden groß im Kopf steht. |
| 2026-12-28 | „Verwandte“ zeigt die Geschwister der Person in der Mitte immer, die der Vorfahren erst auf Klick | Vom Verwalter gewünscht. Ohne Geschwister fehlte die nächste Verwandtschaft; mit allen Tanten und Onkeln würde das Bild zu breit. |
| 2026-12-28 | Geschwister richten sich nach der Person in der Mitte, nicht nach der ausgewählten | Sonst spränge das Bild bei jedem Klick. |
| 2026-12-28 | Geschwister ordnet die App selbst an, nicht `family-chart` | Dessen Geschwister gibt es nur für die mittlere Person, ohne Halbgeschwister nach Elternteil, ohne Aufklappen und ohne „Partner übereinander“. |
