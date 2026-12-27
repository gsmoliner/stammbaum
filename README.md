# Stammbaum

Einfache Stammbaum-Web-App für die Familie. Daten liegen im Google Drive des Eigentümers, auf fremden
Servern liegt nur Verschlüsseltes auf Zeit (Ergänzungen, Bedienprotokoll, Leseaufträge).

- Anforderungen: `docs/anforderungen.md`
- Einrichtung: `docs/einrichtung.md`
- Für Entwickler: `CLAUDE.md`

## Versionshistorie
| Version | Datum | Inhalt |
|---|---|---|
| 0.84.1 | 2026-12-27 | Der Hinweis „… Rückgängig“ nach einer Änderung steht am Computer jetzt oben neben „Zurück zu …“, das Menü bewegt sich dabei nicht mehr |
| 0.84.0 | 2026-12-27 | Mitbauen im Familien-Link: Gäste tragen Fehlendes direkt im Stammbaum über das „+“ ein und sehen es gleich gestrichelt, alle anderen erst, wenn es der Eigentümer mit einem Klick übernommen hat. Bis zu 3 Fotos können mit, und „Neu in der Familie“ zeigt Gästen, was zuletzt dazugekommen ist |
| 0.83.0 | 2026-12-27 | „Bei FamilySearch suchen“: Auf Wunsch gehen auch die Namen verstorbener Eltern und Ehepartner mit; das Häkchen ist von Anfang an aus, das Gerät merkt sich die Wahl |
| 0.82.0 | 2026-12-27 | „Familie in Zahlen“ zeigt mehr: längste Ehen, Alter bei der Hochzeit, meiste Nachkommen, häufigste Nachnamen und Geburtsorte, Geburtstage nach Monat und kleine Rekorde; mit „Anpassen“ wählt man je Gerät, was zu sehen ist. „Fotowand“ und „Familie in Zahlen“ stehen auch am Computer im Menü unter „Zeigen und teilen“; wird es knapp, rücken die Menüzeilen zusammen, bevor etwas zuklappt |
| 0.81.0 | 2026-12-27 | Neues Schaubild „Namen“ (Namenserbe): Wer einen Vornamen trägt, leuchtet im ganzen Stammbaum auf, Linien zeigen, wie er von Eltern, Großeltern oder Urgroßeltern weiterging; daneben alle Vornamen mit Anzahl und die verschwundenen |
| 0.80.0 | 2026-12-27 | Die Personenkarte nennt den Hof: „Hatte den Hof …“ mit Jahren und Übernahme, ein Klick führt auf die Seite des Hofs; Geschätztes steht mit „vermutlich“ da, Gäste sehen die Zeile nicht. Beim Vulgonamen steht jetzt, dass er die Person einem Hof zuordnet, und bei einem unbekannten Namen „Legt einen neuen Hof an“ |
| 0.79.0 | 2026-12-27 | Neuer Kopf der Personenseite: großes Bild, Name mit Hofname und der Lebensweg auf einer Linie, von der Geburt über die Partner bis zum Tod mit Alter oder bis heute. Ein Schildchen wie „Urgroßvater von Friedrich“ sagt, was jemand für die Stammperson ist, und führt zum genauen Weg |
| 0.78.0 | 2026-12-27 | Vorschläge direkt an der Lücke: Fehlt ein Elternteil und gibt es einen Fund aus der Recherche dazu, steht im Baum, unter „Familie“ und auf der Personenseite ein gestricheltes Feld mit Name, Jahren und „Prüfen“; ein Fenster zeigt Begründung und Quelle zum Übernehmen, Aufheben für später oder Verwerfen. Danach kommen die Eltern des Neuen an die Reihe. Gäste sehen nichts davon |
| 0.77.1 | 2026-12-27 | Menü links am Computer: „Person suchen“ statt „Schnellsuche“, der Hinweis auf die Taste „Strg+K“ entfällt, die Taste geht weiter |
| 0.77.0 | 2026-12-27 | Geburtstagskalender mit Jahresansicht: Umschalter „Monat · Jahr“, alle zwölf Monate auf einen Blick mit Tag, Name und Alter, runde Geburtstage hervorgehoben; am Handy untereinander. Gedruckt passt das ganze Jahr auf ein Blatt A4 quer, bei vielen Einträgen werden es mehrere. |
| 0.76.0 | 2026-12-26 | „Bei FamilySearch suchen“ auf der Personenkarte Verstorbener öffnet die Suche dort in einem neuen Fenster, mit Name, Zeitraum und Kärnten ausgefüllt; die WikiTree-Suche entfällt, gemerkte Links bleiben |
| 0.75.0 | 2026-12-26 | Zwei neue Schaubilder statt Ring und Jahresringen: „Im gleichen Alter“ zeigt eine Person und ihre Vorfahren, als sie alle gleich alt waren, „Familientisch“, wer in einem Jahr gelebt hat, mit Alter an einer gemeinsamen Tafel; beide laufen auf Wunsch von selbst. Über allen Schaubildern steht dieselbe Zeile wie beim Stammbaum, beim Wechseln springt nichts mehr |
| 0.74.0 | 2026-12-26 | Am Computer auf der Startseite, am Handy unter „Mehr“: „Fotowand“ mit allen Fotos auf einer Seite, ein Klick führt zur Person oder zum Hof, und „Familie in Zahlen“: älteste Lebende, längste Leben, häufigste Vornamen, größte Geschwisterscharen und wie alt man in welchem Jahrhundert wurde |
| 0.73.0 | 2026-12-26 | „Höfe“ im Menü: alle Höfe untereinander als Bänder über die Zeit, eine Farbe je Familie, Pfeile zeigen, wer von einem Hof auf den anderen kam. Jeder Hof hat eine Seite mit „Wer hatte den Hof?“, Lage, Art, Besitz, Geschichte und Fotos. Was die App aus den Lebensdaten schließt, ist gestrichelt, bis es jemand bestätigt oder ändert. Bei Personen neu: Beruf mit Jahren und „Vermögen“; Gäste sehen Höfe und Vermögen nicht |
| 0.72.0 | 2026-12-26 | Neue Schaubilder: „Lebenslinien“ zeigen, wer zur selben Zeit gelebt hat, „Herkunft“ die Orte der Vorfahren als Fluss, „Jahresringe“ die ganze Familie als Baumscheibe, auch als Poster in A4, A3 oder A2; der „Doppelfächer“ mit Vorfahren oben und Nachkommen unten ersetzt den Stern, lange Namen im Fächer stehen in zwei Zeilen |
| 0.71.0 | 2026-12-26 | Eigenes Feld „Vulgoname (Hofname)“: Hofnamen, die bisher im Nachnamen standen, übernimmt die App von selbst, mit Sicherung davor, Liste aller Änderungen und Rücknahme je Person. „Alle Personen“ lässt sich nach Hof einschränken, die Personenkarte führt zu allen vom selben Hof |
| 0.70.0 | 2026-12-26 | Menü links: Startseite, Stammbaum und „Alle Personen“ in einem eigenen, kräftigen Kasten; „Fächer“ heißt im Menü „Schaubilder“. Suchfelder schlagen schon beim Hineinklicken Personen vor: die zuletzt angesehenen, die Stammperson und ihre nahe Familie, dazu „Alle Personen anzeigen“; „Zuletzt angesehen“ bleibt auch nach dem Schließen der App erhalten |
| 0.69.0 | 2026-12-26 | Auswertung: „Alles löschen“ entfernt nach einer Rückfrage die Aufzeichnungen und Vorschläge aller Geräte; Ergänzungen von Verwandten und Leseaufträge bleiben |
| 0.68.0 | 2026-12-26 | Vorgelesene Einträge zeigen, was wo steht: farbige, nummerierte Felder im Foto, beim Antippen einer Angabe wird ihre Stelle herangeholt; „Als Bild speichern“ macht daraus eine Bilddatei mit Abschrift, „Fertig“ legt sie bei der Person unter „Dokumente“ ab. Gäste sehen sie nicht |
| 0.67.0 | 2026-12-26 | „Ganzer Stammbaum“ übersichtlicher: Geschwister stehen samt Familien als Block beisammen, Linien kreuzen sich nur noch selten und dann mit einem kleinen Bogen; ein Klick auf eine Person hebt ihre Linien zu Eltern, Partnern und Kindern hervor. Neuer Schalter „Nach Familien getrennt“: Jede Familie steht für sich, Eingeheiratete stehen mit „2×“ an beiden Stellen, ein Klick darauf springt hin; auch fürs Poster |
| 0.66.0 | 2026-12-26 | „Eintrag vorlesen lassen“ auf der Personenkarte Verstorbener: Foto eines Eintrags aus dem Kirchenbuch einfügen, einen halben Tag später steht der Text groß neben dem Bild; jede Angabe wird einzeln mit „Stimmt“ oder „Stimmt nicht“ entschieden, erst dann kommt sie in den Stammbaum |
| 0.64.1 | 2026-12-26 | Menü links: Die Rubriken stehen immer in eigenen Kästen mit getöntem Balken, auch wenn das ganze Menü offen ist; in schmalen Fenstern passt auch „Geburtstagskalender“ in die Zeile |
| 0.64.0 | 2026-12-26 | Geburtstagskalender zum Ansehen: am Computer ein Monatsblatt zum Blättern mit Foto, Name und Alter, am Handy eine Liste ab dem nächsten Geburtstag; runde Geburtstage sind hervorgehoben, Datei und Ausdruck liegen unter „Exportieren und drucken“ |
| 0.63.0 | 2026-12-26 | Geburtstagskalender unter „Zeigen und teilen“: Geburtstage der nahen Verwandtschaft oder aller Lebenden als Datei für Google, Apple und Outlook, auf Wunsch mit Hochzeits- und Todestagen und einer Erinnerung am Vortag; dazu ein Jahreskalender zum Drucken, ein Blatt je Monat |
| 0.62.1 | 2026-12-26 | Menü links: Gruppen zum Aufklappen sind deutliche Kästen mit Balken und Pfeil, zugeklappt steht dabei, was darin steckt; der Hinweis „Person anklicken, um Verwandte hinzuzufügen“ verdeckt „Vater hinzufügen“ und „Mutter hinzufügen“ nicht mehr |
| 0.62.0 | 2026-12-26 | Über „Baum“, „Familie“ und „Ganzer Stammbaum“ steht die Person grün hinterlegt an derselben Stelle, wird es eng, mit nur einem Vornamen; mit der Maus sind die Leisten dort bei den Größen bis „Mittel“ schmaler, das Bild gewinnt Höhe; auf der Startseite führen Bild und Name der Stammperson zu ihrer Karte |
| 0.61.0 | 2026-12-26 | Kirchenbuch: Bei jeder Person lassen sich Links zu Seiten im Kirchenbuch eintragen, mit kurzer Bezeichnung; beim Ansehen führt „Im Kirchenbuch ansehen“ dorthin. Übernommene Funde bringen ihren Link mit, auch die schon früher übernommenen. Gäste sehen die Links nur bei Verstorbenen |
| 0.60.0 | 2026-12-26 | „Funde aus der Recherche“: Jede Karte sagt, ob sie eine neue Person, eine Ergänzung, eine Abweichung oder ein Hinweis ist; die Liste nennt je Person, wie viele neue Vorfahren und Angaben es gibt oder wie viele noch offen sind |
| 0.59.0 | 2026-12-26 | „Funde aus der Recherche“ übersichtlicher: Die Überschrift sagt, wie viele neue Vorfahren und Angaben es zu wie vielen Personen gibt, darunter, wie viel schon entschieden ist; zuerst stehen zehn Personen da, mit „Abweichung“ markierte ganz oben |
| 0.58.1 | 2026-12-26 | Laptops mit Touchscreen, die dem Browser keine Maus melden: Die App erkennt die Maus, sobald sie bewegt wird, und merkt sich das; Menüzeilen und Größe passen dann wie am Computer, „Foto aufnehmen“ öffnet dort die Webcam. Startseite: Die Karte ist als „Stammperson“ gekennzeichnet, der Knopf heißt „Stammperson ändern“. Ergänzungen: „Erledigt“ steht ganz unten |
| 0.58.0 | 2026-12-25 | „Funde aus der Recherche“ unter „Ergänzungen“: gefundene Vorfahren und Angaben einzeln durchsehen, mit Quelle, Einstufung und Skizze, wo sie hingehören; übernehmen, für später aufheben oder verwerfen |
| 0.57.0 | 2026-12-25 | Menü links am Computer ohne Rollen: In hohen Fenstern ist alles auf einmal zu sehen, in niedrigen ist immer nur eine Gruppe aufgeklappt; die Speicher-Ampel braucht nur noch eine Zeile, solange alles gesichert ist, „Verbesserung vorschlagen“ ist die Glühbirne neben „Einstellungen“; Laptops mit Touchscreen und Maus gelten als Computer |
| 0.56.0 | 2026-12-25 | Stammbaum am Computer mit schlanker Kopfzeile: Umschalter, Person, Suche, Richtung, Drucken in einer Zeile, die Zeichenerklärung klappt auf Knopfdruck auf; die Person, von der die Farben ausgehen, ist im Bild und im Überblick deutlich hervorgehoben |
| 0.55.0 | 2026-12-25 | „Im Baum suchen“: Im ganzen Stammbaum springt das Bild zur gefundenen Person und markiert sie, im Baum einer Person rückt sie in die Mitte. Am Handy haben beide Bäume dieselbe Kopfzeile mit „Baum“, „Familie“, „Ganzer Stammbaum“, Lupe und Einstellungen; die Reiter unten bleiben immer sichtbar |
| 0.54.0 | 2026-12-25 | „Heute in der Familie“: Ist heute ein Gedenktag, liegt er auf einer zart getönten Fläche, daneben steht das Datum; an anderen Tagen bleibt der Bereich wie bisher |
| 0.53.0 | 2026-12-25 | Menü neu geordnet: Startseite, Stammbaum und „Alle Personen“ bleiben oben stehen, der Rest in drei Gruppen, am Handy unter „Mehr“ genauso; „Alle Personen“ beginnt mit „Zuletzt angesehen“ und ersetzt „Person“, auch als Reiter am Handy; „Daten“ heißt „Einstellungen“ und ist in vier Gruppen geordnet; Personenseite nutzt den Platz am Computer besser; Stammbaum am Computer umschaltbar zwischen „Baum“, „Familie“ und „Ganzer Stammbaum“ |
| 0.52.0 | 2026-12-25 | Eigenes Logo, das „A“ als Baum: als Symbol am Handy und Computer, im Browser-Tab, neben dem Titel des Stammbaums und auf der ersten Seite des Familien-Links |
| 0.51.0 | 2026-12-25 | Familienfilm: Der Stammbaum wächst Jahr für Jahr im Vollbild, am Ende steht eine Person mit all ihren Vorfahren; Händedruck-Kette: über wie wenige Menschen, die einander gekannt haben könnten, die Familie in die Vergangenheit reicht; „Was heißt das?“ erklärt bei „Wie sind wir verwandt?“ die Bezeichnung |
| 0.50.0 | 2026-12-25 | Die App aktualisiert sich von selbst: beim Öffnen, sonst sobald alles gespeichert ist und 8 Minuten niemand etwas getan hat; danach steht kurz „Die App wurde aktualisiert“. Die Auswertung zeigt je Gerät, welche Version läuft und wann es zuletzt offen war |
| 0.49.0 | 2026-12-25 | Gäste im Familien-Link können zu jeder Person etwas ergänzen oder berichtigen, ohne Google-Konto; die Vorschläge landen verschlüsselt unter „Ergänzungen“ und werden einzeln übernommen; je Link abschaltbar |
| 0.48.0 | 2026-12-25 | Am Handy im Reiter „Baum“ umschalten zwischen „Familie“ und „Ganzer Stammbaum“, die App merkt sich die letzte Ansicht; durch die Familie wandern: Pfeile zeigen, wo es weitergeht, der Weg steht oben zum Zurückspringen, „Ganz zurück“ und „Ganz nach vorn“ führen ans Ende des Zweigs |
| 0.47.0 | 2026-12-25 | Aufgeräumt am Handy: Zeichenerklärung erst auf „?“ und mit den Pfeilen, kleinere Knöpfe am Rand; „Ganzer Stammbaum“ füllt den Schirm, der Überblick ist ein schmaler Streifen zum Ausblenden; Fächer, Ring und Stern sind gleich ganz zu sehen, die Leiste steht unter dem Bild. Überall: Im ganzen Stammbaum steht das Zeichen für den Zweig nur noch bei der gewählten Person |
| 0.46.0 | 2026-12-25 | Karte der Orte mit Zeitregler zum Abspielen; beim Fächer wählbar: Ring, Leiter und Stern; „Offene Fragen“ zum Abhaken unter „Lücken und Fehler“ |
| 0.45.0 | 2026-12-24 | Nach „Verbindung trennen“ und neuem Verbinden führt die App beide Stände zusammen; eine nicht gewählte Fassung liegt immer bei den Sicherungen; geänderte Lebensgeschichten zeigt der Familien-Link erst nach neuer Freigabe; neue Versionen gehen erst nach vollständig bestandener Prüfung online |
| 0.44.0 | 2026-12-24 | Eigene Farbe für Verwandte über beide Seiten der Familie, im Stammbaum und im Überblick; die Zeichenerklärung sagt auch, was Grau bedeutet; Pfeile am Kästchen zeigen, wo noch Eltern, Kinder oder Partner eingetragen sind |
| 0.43.0 | 2026-12-24 | Familien-Link aktualisiert sich etwa 5 Minuten nach der letzten Änderung von selbst, auch mit den Änderungen anderer Bearbeiter; Gäste sehen den Stand mit Uhrzeit |
| 0.42.0 | 2026-12-24 | Stammbaum: Das „+“ zeigt bei jeder angeklickten Person alles, was dort fehlt, auch Vater und Mutter; „weitere Vorfahren“ klappt den Rand auf; das kleine Zeichen am Kästchen stellt die Person in die Mitte, auch im ganzen Stammbaum |
| 0.41.0 | 2026-12-24 | „Ganzer Stammbaum“ auch am Handy, im Baum und unter „Mehr“, mit mehr Platz fürs Bild; von dort geht es auch zum Poster |
| 0.40.0 | 2026-12-24 | „Verbesserung vorschlagen“ am Computer unten links, am Handy unter „Mehr“; die App merkt sich, wie sie bedient wird (ohne Namen und Inhalte, mit Hinweis, abschaltbar); Auswertung für den Verwalter unter „Daten“ |
| 0.39.0 | 2026-12-24 | „+ Kind“ und „+ Partner/in“ direkt im Stammbaum bei der gewählten Person, am Handy unter der Familie |
| 0.38.0 | 2026-12-24 | „Als Poster drucken“: der ganze Stammbaum oder ein Zweig auf A4- oder A3-Blättern zum Zusammenkleben, mit Plan, Schnittlinien und Kleberand, oder als ein großes Blatt für den Copyshop |
| 0.37.0 | 2026-12-24 | Richtung des Stammbaums wählbar: oben nach unten, unten nach oben, links nach rechts, rechts nach links; auch im ganzen Stammbaum und für Gäste, jedes Gerät merkt sich seine Wahl |
| 0.36.0 | 2026-12-24 | Stammbaum zeigt Alter, † mit Todesjahr und letzten Wohnort, Verstorbene gedämpft; verheiratete Paare mit doppelter Linie und ⚭, Partner ohne eingetragene Heirat gestrichelt, mit einem Klick auf „Verheiratet“ umstellbar; Zeichenerklärung |
| 0.35.0 | 2026-12-24 | Knopf „Aktualisieren“ und Hinweis „Neue Version da“; dauerhaft angemeldet bleiben, ohne stündliches „Wieder verbinden“ (sobald bei Google und Cloudflare eingerichtet) |
| 0.34.0 | 2026-12-24 | Titel „Alois’ Ahnenbuch“, änderbar unter „Daten“; Startseite am Laptop enger mit nur einem Suchfeld; die App heißt am Gerät „Ahnenbuch“ |
| 0.33.1 | 2026-12-24 | Angemeldet bleiben, auch wenn die App geschlossen wird (bis zu einer Stunde); „Anmeldung abgebrochen“ verschwindet von selbst |
| 0.33.0 | 2026-12-24 | Zwei neue Größen „Klein“ und „Mittel“; am Computer ist „Mittel“ voreingestellt, das Menü links braucht weniger Platz |
| 0.32.0 | 2026-12-24 | Übersichtlicher am Handy: Größe „Kompakt“ voreingestellt, aufgeräumte Startseite mit einem Suchfeld, Reiter „Start“; Personenkarte zeigt Familie und Geschichte vor leeren Kästen; Familien-Link lässt sich auch gleich nach dem Einlesen öffnen |
| 0.31.0 | 2026-12-24 | Der Ergänzungslink fragt nach dem Namen nach der Heirat, auch bei schon eingetragenen Hochzeiten; übernommen wird er als Namensänderung |
| 0.30.0 | 2026-12-24 | Namensänderungen je Person (Heirat, Scheidung, Adoption …), Nachfrage beim Eintragen einer Heirat, Anzeige „…, geb. …“ |
| 0.29.0 | 2026-12-24 | WikiTree-Suche mit eigenen Angaben (Name, Jahre, Geburtsort), von der Person aus oder frei über das Menü, strengerer Namensvergleich; „Foto aufnehmen“ mit der Kamera von Handy, Tablet oder Computer; Speicher-Ampel ist nur noch grün, wenn auch die Verbindung zu Google steht |
| 0.28.0 | 2026-12-24 | Verstorbene bei WikiTree suchen: Treffer mit den eigenen Angaben vergleichen, Verwandte ansehen, Link merken |
| 0.27.0 | 2026-12-24 | „Sicherung zurückspielen“: die ZIP-Datei aus „Alles herunterladen“ bringt Stammbaum, Fotos, Dokumente und Verlauf zurück, auch in ein anderes Google-Konto |
| 0.26.0 | 2026-12-24 | Sechs neue Farbprofile: Wald, Alpenblau, Weinrot, Lavendel, Altes Foto, Nacht; Auswahl mit kleiner Vorschau |
| 0.25.0 | 2026-12-24 | Seite zum Datenschutz, von der Startseite und allen Links aus erreichbar |
| 0.24.0 | 2026-12-24 | Verwandte schlagen im Ergänzungslink fehlende Personen vor; je Person einstellbar, ob Gäste sie sehen; vertrauliche Notiz |
| 0.23.0 | 2026-12-24 | Gemeinsam bearbeiten: Bearbeiter einladen und zwischen eigenem und geteiltem Stammbaum wechseln; „Von diesem Gerät entfernen“ |
| 0.22.1 | 2026-12-24 | Umzug auf die neue Adresse: Die alte leitet weiter, sobald alles in Google Drive liegt |
| 0.22.0 | 2026-12-24 | Anzeige einstellbar: Größe und Farben (Warm, Dunkel, Hoher Kontrast); „Link kopieren“ gleich nach dem Erstellen; klarere Hilfe beim Code des Briefkastens |
| 0.21.0 | 2026-12-24 | Ohne Internet arbeiten, je Gerät einschaltbar; Änderungen von zwei Geräten werden zusammengeführt; „Alles herunterladen“ mit monatlicher Erinnerung |
| 0.20.0 | 2026-12-24 | Speicher-Ampel mit „Jetzt sichern“ und Warnung beim Schließen; Familien-Link: alle Geschichten auf einmal auswählen, auf Wunsch mehr von Lebenden |
| 0.19.1 | 2026-12-24 | Briefkasten sagt, was in der Einrichtung noch fehlt |
| 0.19.0 | 2026-12-24 | Zweig teilen: eigener Familien-Link ab einer Person, nur mit deren Nachkommen; zwei Farben im Baum für die Seite des Vaters und der Mutter |
| 0.18.0 | 2026-12-24 | Dokumente bei der Person: Urkunden, Briefe, Sterbebilder, Tonaufnahmen, für Gäste nur nach Einzelfreigabe |
| 0.17.0 | 2026-12-24 | Änderungsverlauf: was wann geändert wurde, auch je Person, und zurück zu einem früheren Stand |
| 0.16.0 | 2026-12-24 | Orte selbst zuordnen: Liste der nicht gefundenen, anders suchen, Nadel setzen, Schreibweise überall korrigieren |
| 0.15.0 | 2026-12-23 | Ergänzungen: Verwandte tragen fehlende Angaben über einen Link selbst ein, übernommen wird nach Prüfung |
| 0.14.0 | 2026-12-23 | Familien-Link: Stammbaum zum Lesen teilen, mit Passwort und QR-Code, ohne Google-Konto; Diashow |
| 0.13.0 | 2026-12-23 | „Wie sind wir verwandt?“ zum Mitlesen: Beziehung je Generation, Satz in Alltagssprache, Antippen erklärt; älteste bekannte Vorfahren |
| 0.12.0 | 2026-12-23 | „Lücken und Fehler“ mit „Passt so“; Familienbuch und einzelne Personen drucken oder als PDF speichern |
| 0.11.0 | 2026-12-23 | Fächer der Vorfahren, Zeitleiste, Karte der Orte mit Ortssuche; Stammbaum und Fächer drucken |
| 0.10.0 | 2026-12-23 | „Heute in der Familie“ mit Gedenktagen, „Wie sind wir verwandt?“, Lebensgeschichte vorlesen |
| 0.9.0 | 2026-12-23 | Eigene Ansicht am Handy: Eltern, Person, Partner und Kinder untereinander; großer Stammbaum im Vollbild |
| 0.8.0 | 2026-12-23 | Fotos: viele auf einmal mit Zuordnung zum Prüfen, einzeln auf der Personenkarte, Titel, Datum, Hauptfoto; Originale in Google Drive |
| 0.7.0 | 2026-12-23 | Besser zurückfinden: „Zurück zu …“, letzte Personen, „Zur Stammperson“, Ausschnitt bleibt; Scheidungszeichen im Stammbaum |
| 0.6.0 | 2026-12-23 | Heirat, Scheidung und Familiennotiz bearbeiten, Kinder umreihen, Verknüpfungen lösen, Papierkorb zum Zurückholen |
| 0.5.0 | 2026-12-23 | Stammperson beim Einlesen wählen, „Alle Personen“ von A bis Z, „Ganzer Stammbaum“ auf einem Bild |
| 0.4.2 | 2026-12-23 | Freigabe-Test abgeschlossen und entfernt, Ergebnisse festgehalten |
| 0.4.1 | 2026-12-23 | Freigabe-Test um einen dritten Schritt ergänzt |
| 0.4.0 | 2026-12-23 | Anmeldung mit Google, Laden und Speichern in Google Drive, wöchentliche Sicherung und Wiederherstellen |
| 0.3.0 | 2026-12-23 | Einlesen aus WinAhnen mit Vorschau und Prüfliste, Sichern als Datei, Speichern im Browser, Beispiel ansehen |
| 0.2.0 | 2026-12-23 | Design-Entwurf mit erfundener Familie Muster: Startseite, Personenkarte, Bearbeiten, Stammbaum |
| 0.1.0 | 2026-12-23 | Grundgerüst mit leerer Startseite, automatische Prüfung und Veröffentlichung |
| 0.0.0 | 2026-12-23 | Projektbeschreibung und Dokumentation, noch kein Code |
