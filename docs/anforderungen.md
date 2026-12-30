# Anforderungen

Leitlinie: **So wenig wie möglich, so schön wie möglich.** Jede Funktion muss für einen älteren Nutzer ohne
Anleitung verständlich sein. Im Zweifel weglassen.

## Nutzer und Geräte
| Wer | Gerät | Was |
|---|---|---|
| Hauptnutzer (Eigentümer) | PC, großer Bildschirm, Maus | alles: suchen, ansehen, bearbeiten, importieren, drucken, freigeben |
| Bearbeiter (freigegeben) | meist Handy | Person suchen, ansehen, ergänzen (Notiz, Foto, Daten), Person hinzufügen |

## Bedienung und Gestaltung
- **PC zuerst:** Seitenleiste links (Navigation), Inhalt in der Mitte, Details rechts (ein- und ausklappbar).
- **Handy:** eine Spalte, untere Navigationsleiste mit höchstens 4 Punkten (Start, Baum, Personen, Mehr).
  Baumansichten am Handy nur ansehen, nicht bearbeiten. Oben eine einzige Zeile: „Zurück“ mit Ziel, Zeichen für den Beginn des Stammbaums,
  Lupe und Speicher-Ampel; auf der Startseite und ohne Rückweg steht statt der Lupe das Suchfeld.
- **Menü:** „Startseite“, „Stammbaum“, „Alle Personen“ stehen oben fest in einem kräftigen Kasten ohne Titel, „Einstellungen“ unten. Dazwischen stehen drei Gruppen:
  „Entdecken“, „Zeigen und teilen“, „Ergänzen“; am Handy dieselben unter „Mehr“. Jede ist am Computer
  ein eigener Kasten mit getöntem Balken. Reicht die Höhe nicht für alle, rücken die Kästen zuerst zusammen, dann ist immer nur eine Gruppe
  offen: die der geöffneten Seite, sonst die zuletzt gewählte. Der Balken hat dann einen Pfeil im Kreis; zugeklappt steht darunter, was darin
  steckt, solange dafür Platz ist. Bei „Mittel“ ist ab rund 860 px Fensterhöhe alles offen (mit Prüfliste 895), gerollt wird erst unter
  rund 600 px.
  Auch auf Unterseiten ist der Punkt markiert, zu dem sie gehören (Personenseite → „Alle Personen“, Hof → „Höfe“, Orte → „Karte der Orte“, Poster →
  „Stammbaum“), am Handy sonst „Mehr“. Gäste haben statt der Einstellungen „Anzeige“ und „Aktualisieren“.
- **Einstellungen** (bis 0.52.0 „Daten“, die alte Adresse führt weiter hin): eine Seite mit „Aussehen“, „Speichern und Sichern“,
  „App und Gerät“ und, zugeklappt, „Selten gebraucht“. Links wie „Zur Sicherung“ springen gleich zum Abschnitt und hinterlegen ihn.
- **Lesbarkeit:** Grundschrift 18 px, Klickflächen mindestens 44 px, Kontrast mindestens WCAG AA,
  nichts nur per Mauszeiger erreichbar, keine Tooltips als einzige Erklärung.
- **Höchstens zwei Ebenen** bis zu jeder Funktion. Keine verschachtelten Menüs.
- **Anmutung** (angelehnt an familyremnants.com, nur Stil): warmer Cremeton als Hintergrund, tiefes Grün als
  Hauptfarbe, Serifenschrift für Namen und Überschriften, ruhige Sans-Serif für Text, dezente Schatten, runde
  Ecken. Männer/Frauen im Baum mit zarter Farbunterscheidung (nicht nur Farbe: zusätzlich Symbol oder Rahmen).
- **Hell und dunkel** (System folgt, umschaltbar).
- **Sprache:** Deutsch (Österreich). Daten als „4. Mai 1922“, Monate mit „Jänner“.
- **„Person suchen“** immer erreichbar (am PC im Menü links, am Handy oben; die Taste Strg+K geht auch, steht aber nirgends), findet Personen auch mit
  Tippfehlern und alten Schreibweisen (ß/ss, ä/ae, Vulgonamen, auch mit „vlg.“ davor). Jahreszahlen gelten genau. Beim Treffer stehen Rufname und
  weiterer Name; bei mehr als zwölf steht darunter, wie viele es sind. Auf Seiten schwebt die Liste über dem Inhalt.
- **Heute in der Familie** (Startseite): Geburts-, Hochzeits- und Todestage von heute und den nächsten sieben Tagen,
  nur aus vollständigen, genauen Daten; Hochzeitstage geschiedener Paare nicht. Am Handy zuerst drei Einträge.
  Nur Einträge von heute sind zart getönt, mit Streifen links und dem Datum neben der Überschrift.
- **Wie sind wir verwandt?** Zwei Personen wählen: Bezeichnung in einem Satz („Cousine 2. Grades“), darunter der Weg
  über die gemeinsamen Vorfahren, sonst über Ehen („verheiratet mit“). Je Generation steht dabei, was die beiden
  füreinander sind („Brüder“, „Cousinen“), dazu ein Satz in Alltagssprache („Ihre Großväter … waren Brüder“).
  Antippen zeigt, was jemand für beide ist. Ein zweiter Verwandtschaftsweg wird genannt.
- **Älteste bekannte Vorfahren:** Karte auf der Startseite (von der Person aus, bei der der Stammbaum beginnt) und Knopf auf jeder
  Personenseite: am frühesten geboren und am weitesten zurück, mit dem Weg dorthin, auch je Seite (Vater/Mutter).
  Ohne Geburtsjahr wird nichts geraten.
- **Vorlesen** der Lebensgeschichte auf der Personenseite, sofern das Gerät eine eigene deutsche Stimme hat.
- **Zurückfinden:** Über jeder Seite stehen „Zurück zu …“ mit Namen, die letzten fünf Personen (nur PC) und
  „Zurück zu Alois“, also zu der Person, bei der der Stammbaum beginnt (am Handy nur ein Zeichen); der Knopf fehlt am PC, wenn „Zurück“ schon dorthin führt. Beim Zurückgehen sind Ausschnitt, Zoom, Suchtext und Rollposition unverändert. Stellt man jemanden in
  die Mitte, gleitet der Baum dorthin, die vorige Person bleibt kurz markiert.
- **Rückgängig** für die letzte Änderung, sichtbar nach jedem Speichern („Gespeichert · Rückgängig“), am PC in der Leiste oben neben „Zurück zu …“.
- **Speicher-Ampel** immer sichtbar (am PC oben in der Seitenleiste, am Handy als Zeichen neben der Suche, bei Rot samt
  Text): grün „In Google Drive gesichert“ mit Uhrzeit (in der Seitenleiste kurz „Gesichert · 14:30“), gelb „Wird gespeichert …“ oder „Alles gesichert“,
  wenn die Anmeldung abgelaufen, das Internet weg oder Drive gestört ist (mit „Wieder verbinden“), gelb „Auf diesem Gerät gespeichert“ mit Zahl der
  offenen Änderungen, solange das Internet fehlt (am Handy ebenfalls samt Text), rot „Noch nicht in Google Drive“ mit
  Zahl der offenen Änderungen und Knopf „Jetzt sichern“. Beim Schließen fragt der Browser nach, solange etwas offen ist.

## Funktionen erste Version (Phasen siehe Roadmap in CLAUDE.md)

### Neuer Stammbaum
- **Geführter Anfang** nach „Leer beginnen“: eine Seite, links eintragen, rechts wächst der Stammbaum mit (am Handy darunter). Schritte: du selbst
  samt Name des Stammbaums, Partner und Kinder, Eltern, Geschwister, Großeltern. Ein Name genügt, jeder Schritt lässt sich überspringen und
  jederzeit wieder öffnen. Jede Eingabe wird gleich gespeichert; was beim Weitergehen noch im Formular steht, wird mit eingetragen.
- **„Erste Schritte“** auf der Startseite: Google Drive, Eltern, Geschwister und Kinder, Großeltern, Foto, Dokument, Geschichte, Familien-Link. Jeder Punkt
  führt an die richtige Stelle. Was am Stammbaum zu erkennen ist, hakt sich selbst ab, der Rest geht von Hand; die Liste lässt sich ausblenden.
- **Kurze Hinweise** beim ersten Öffnen von Stammbaum und Personenseite, höchstens drei je Seite, jederzeit wegklickbar.
- Beides gilt nur auf dem Gerät und für den Stammbaum, der dort begonnen wurde. Bestehende und eingelesene Stammbäume sehen es erst nach
  „Einstellungen“ → „Erste Schritte“ → „Noch einmal zeigen“.

### Startseite
- Titel (Vorgabe für neue Stammbäume „Unser Ahnenbuch“, änderbar in den „Einstellungen“; bei Stammbäumen, die vor dem 28.12.2026 entstanden sind, gilt „Unser Stammbaum“ als nicht gewählt und zeigt sich als „Alois’ Ahnenbuch“), flach gehalten,
  damit am Laptop die Gedenktage ohne Rollen zu sehen sind.
- Suchfeld (am Handy nur das oben; am Computer fehlt dafür „Person suchen“ links), zuletzt angesehene Personen, sobald es welche gibt, „Person hinzufügen“ gleich oben (auch in „Alle Personen“ und unter „Mehr“), Kennzahlen dezent (Anzahl Personen, Familien).
- **„Person hinzufügen“** fragt zuerst „Zu wem gehört die neue Person?“, dann „Wer kommt bei … dazu?“ (Vater, Mutter, Partner/in, Kind, Geschwister, je nachdem,
  was fehlt). „Ohne Verbindung hinzufügen“ geht auch.
- **Vorschläge in jedem Suchfeld für Personen,** schon beim Hineinklicken: zuletzt angesehene, dann die Person, bei der der Stammbaum beginnt, und ihre
  nahe Familie, höchstens acht, mit Foto, Name und Lebensjahren; ganz unten „Alle Personen anzeigen“ zum Blättern. Bei „Wie
  verwandt?“ steht für die erste Person die oben, bei der der Stammbaum beginnt. Wer gerade gezeigt wird oder schon gewählt ist, wird nicht
  vorgeschlagen, beim Tippen aber gefunden. „Wer bist du?“ schlägt Gästen keine Verstorbenen vor.
- **Beginn des Stammbaums:** eine Person, von der aus Bäume starten, umzustellen nur in den „Einstellungen“. In der Oberfläche heißt sie nirgends
  „Stammperson“. Beim Einlesen fragt die App danach und schlägt Personen mit
  vielen Angehörigen vor. Ohne Wahl beginnt der Baum bei der Person mit den meisten. Am Handy eine flache Zeile.
- **Aktualisieren:** Knopf in den „Einstellungen“ (für Gäste im Menü, am Handy unter „Mehr“) lädt neueste Fassung und neuesten Stand, denn der installierten
  App fehlt der Knopf des Browsers. Offenes wird zuerst gesichert, sonst fragt die App.
- **Von selbst aktualisieren:** „Neue Version da“ erscheint von selbst. Neu geladen wird ohne Zutun, wenn seit dem Öffnen
  nichts oder seit 8 Minuten nichts getan wurde, alles gespeichert ist (auch in Google Drive, soweit verbunden) und nur eine
  Seite zum Ansehen offen ist: kein Formular, kein Fenster, kein angefangener Text, keine Tonwiedergabe. Sonst wartet der
  Hinweis auf den Knopf. Danach steht kurz „Die App wurde aktualisiert“, nicht bei Gästen.
- **Zwei Fenster im selben Browser:** Beim Wechseln übernimmt ein Fenster den neueren Stand, außer ein Formular oder Fenster zum Eintragen ist offen.
  Haben beide etwas eingetragen, bleibt beides; gefragt wird nur, wenn dieselbe Angabe verschieden geändert wurde.
- Die Karte dieser Person auf der Startseite trägt die Zeile „Der Stammbaum beginnt bei“.
- Am Handy führt der Reiter „Start“ (Haus) hierher.

### Alle Personen
- Oben „Zuletzt angesehen“ (bis zu sechs, je Gerät gemerkt; beim Beispiel und für Gäste nur, bis das Fenster schließt), außer beim Filtern nach einem Nachnamen.
- Liste von A bis Z nach Nachnamen, Filter nach Nachname (auch nach dem durch Hochzeit) und Hof, beide zugleich, Sprung zum Buchstaben. Jede Auswahl
  bietet nur an, was zur anderen passt. Unter dem Namen stehen Rufname und weiterer Name.

### Personenseite
- **Kopf:** großes Bild (oder Initiale), Name mit Hofname, Rufname, darunter der Lebensweg als Linie mit Geburt, allen Partnerschaften und Tod
  mit Alter oder heutigem Alter; am PC nebeneinander in einer Zeile (ab fünf Partnern oder in schmalen Fenstern in zwei), am Handy untereinander. Die Ringe zeigen wie im Baum
  verheiratet, geschieden oder ohne eingetragene Hochzeit. Nur zwei Knöpfe: „Bearbeiten“ und „Stammbaum“.
- **Lebensdaten im Kopf ändern:** Ein Klick auf „Geboren“, „Gestorben“ oder „Heute“ öffnet ein kleines Fenster mit Datum und Ort; bei „Heute“ und „Gestorben“
  wählt man zuerst „Lebt“ oder „Verstorben“ (nur, wenn weder Begräbnis noch Geburtsjahr „Lebt“ ausschließen). „Verstorben“ gilt auch ohne Datum und Ort. Bevor mit
  „Lebt“ Angaben zum Tod wegfallen, fragt die App nach. Fehlt etwas, steht dort „+ Geburtsdatum“ oder „+ Geburtsort“ bzw. „+ Sterbedatum“ oder „+ Sterbeort“. Ein leiser Stift
  steht immer dabei, auch bei der Partnerschaft. Uhrzeit, Todesursache und Anmerkung bleiben unter „Bearbeiten“, „Leben“. Gäste sehen davon nichts.
- **Am PC niedrig:** Unter dem Kopf steht eine schlanke Zeile mit „Wie verwandt?“, „Älteste Vorfahren“, „Diashow“, „Drucken“ und bei Verstorbenen „FamilySearch“,
  Selteneres unter „Mehr“; am Handy bleibt dafür der Kasten „Mehr zu dieser Person“ ganz unten. Fotos und Dokumente haben ihre Knöpfe
  neben der Überschrift, ohne Inhalt sind sie nur eine Zeile.
- **Schildchen** „Urgroßvater von Friedrich“: was die Person für die ist, bei der der Stammbaum beginnt; führt zu „Wie sind wir verwandt?“. Bei ihr selbst steht „Hier beginnt der Stammbaum“.
- Reihenfolge: vorhandene Fotos und Dokumente, dann Familie, Lebensgeschichte und Lebenslauf; leere Kästen für Fotos und
  Dokumente ganz unten.
- Familie: Eltern, Partner (mit Heirat/Scheidung), Kinder, Geschwister – alles antippbar zur Navigation.
- Lebensgeschichte (lange Notiz, gut lesbar gesetzt), Ereignisse (Geburt, Taufe mit Paten, Firmung, Heirat,
  Tod mit Ursache, Begräbnis, Wohnorte), Beruf, Hobby, Ausbildung, Religion, Titel, Fotos.
- **Dokumente:** Urkunden, Briefe, Sterbebilder und Tonaufnahmen als Bild, PDF oder Tondatei (höchstens 50 MB), mit
  Titel, Art, Datum und allen Personen, zu denen sie gehören. Ansehen, anhören, löschen über den Papierkorb.
  Gäste sehen ein Dokument nur nach Einzelfreigabe, und nie, wenn es auch zu jemand Lebendem gehört.
- Ausgabe der Altersangabe: aus Daten berechnet; ist nur ein gespeichertes Alter vorhanden, dieses zeigen.

### Handschrift entziffern lassen
- Knopf im Lebenslauf der Personenseite, nur bei Verstorbenen und nur für den Eigentümer. Foto des Eintrags einfügen (Strg + V,
  „Einfügen“, auswählen, hineinziehen, aufnehmen), auf Wunsch der Link zur Seite, abschicken. Mehr ist nicht zu tun.
- Gelesen wird zweimal am Tag, mittags und abends, höchstens 5 Einträge am Tag; der Rest kommt am nächsten Tag dran.
- Danach steht auf Startseite und Personenseite „Dein Eintrag ist gelesen“: Text in heutigem Deutsch groß neben dem Bild, darunter die
  buchstabengetreue Abschrift. Je Angabe „Stimmt“ oder „Stimmt nicht“. **Eingetragen wird nur, was bestätigt ist**, einzeln und
  rückgängig machbar, mit Quelle in der vertraulichen Notiz und Link im Kirchenbuch. Was ersetzt würde und was schwer lesbar war,
  steht dabei.
- **Was wo steht:** farbige, nummerierte Felder im Foto, daneben dieselben Nummern mit Abschrift. Tippt man auf eine Angabe, eine Zeile
  oder ein Feld, holt das Foto die Stelle heran. Das Foto bleibt beim Durchgehen stehen, am Handy oben.
- „Als Bild speichern“ macht daraus jederzeit eine Bilddatei: Foto mit Feldern, darunter die Abschrift; was „Stimmt nicht“ bekam, ist
  gekennzeichnet. „Fertig“ (erst, wenn alles entschieden ist) legt sie bei der Person unter „Dokumente“ ab, „Verwerfen“ nicht.
  Gäste sehen sie auch mit Freigabe nicht, solange die Nutzungsrechte offen sind.
- Vater und Mutter lassen sich als neue Personen bestätigen, wenn der Platz frei ist und niemand Ähnlicher im Stammbaum steht. Sonst, und
  bei einer Hochzeit ohne passende Ehe, nennt die App nur, was im Eintrag steht.
- War nichts zu lesen, steht dort warum, mit Knopf für ein neues Foto. „Fertig“ löscht den Auftrag im Briefkasten; von selbst nach 30 Tagen.
- Braucht den verbundenen Briefkasten und die Einrichtung in `docs/einrichtung.md`, 2c.

### Bearbeiten
- Auf der Personenseite haben „Lebensgeschichte“ und „Lebenslauf“ je einen Knopf „Bearbeiten“. Er führt gleich zum Abschnitt, bei der
  Geschichte mit dem Cursor ans Ende des Textes; ebenso „Geschichte erzählen“ und „Etwas erzählen“ unter „Erste Schritte“.
- Wer mit ungespeicherten Änderungen weggeht, wird gefragt: „Speichern“ (Hauptknopf), „Weiter bearbeiten“ oder „Verwerfen“. Eine eben
  hinzugefügte, leere Zeile zählt nicht als Änderung.
- **Doppelklick zählt einmal** bei Links, „Zurück“, Aufklappern, Umschaltern und Knöpfen, die eine Zeile hinzufügen. Der zweite Klick trifft auch nichts,
  was nach dem ersten neu an der Stelle steht. Pfeile zum Blättern und Vergrößern nehmen jeden Klick.
- „Bearbeiten“ steht auch bei Familie und Fotos (sobald es welche gibt) und unter den Angaben zu Beruf, Hobby, Religion. Ist der Kopf der
  Personenseite aus dem Bild gerollt, bleibt oben eine schmale Leiste mit Bild, Name, „Bearbeiten“ und am PC „Stammbaum“.
- Ein Formular je Person, gezeigt wird immer nur ein Abschnitt, vom Wichtigsten zum Seltensten (Name samt Namensänderungen · Leben ·
  Familie · Beruf, Hobby, Religion · Fotos · Lebensgeschichte · Kirchenbuch · Vertrauliches und Gäste). Die Liste der Abschnitte steht am
  PC links und nennt je Abschnitt, was schon eingetragen ist (mit Häkchen), sonst „Noch leer“; am Handy kommt zuerst die Liste, „Alle Abschnitte“ führt dorthin zurück.
- **Durchleitung:** „Speichern und weiter“ speichert und öffnet den nächsten Abschnitt, „Speichern und schließen“ speichert alles und schließt. Bei Familie und
  Fotos ist schon alles gespeichert, dort stehen nur „Fertig“ und „Weiter: …“, solange in anderen Abschnitten nichts offen ist. Fehlt eine Pflichtangabe, bleibt
  man dort und sieht, was. „Verwerfen“ gilt nur für das seit dem letzten Speichern Geänderte.
- Wer in der Liste einen anderen Abschnitt anklickt, speichert noch nicht; die Eingaben bleiben stehen. Bei Familie und Fotos steht „Wird sofort gespeichert“.
- Unter „Leben“ steht nach der Firmung je Partner ein Block „Partnerschaft mit …“ mit denselben Feldern wie im Fenster „Partnerschaft“. Gespeichert ist es
  beim Paar, daher „Gilt auch für …“.
- „Tod“ ohne Angaben heißt „verstorben, Näheres unbekannt“ und bleibt; weg kommt es nur mit „Entfernen“.
- Ein Klick neben ein Fenster mit Eingabefeldern schließt es nicht; dafür gibt es das Kreuz, Esc und „Abbrechen“. Kreuz und Esc fragen nach,
  sobald etwas eingegeben ist; „Abbrechen“ fragt nicht. Dieselbe Frage kommt beim Verlassen von „Orte zuordnen“ mit gesetzter Nadel und von „Fotos hinzufügen“ mit gewählten Fotos.
  Ebenso bei umgestellter Auswahl beim Durchsehen von Antworten und Mitbau-Einträgen, bei nicht übernommenen Änderungen am Familien- oder Mitbau-Link,
  bei nicht abgeschickten Fotos eines Gasts und im Formular einer Bitte.
- **Rückfragen überall gleich:** „Weiter bearbeiten“, „Verwerfen“ und als Hauptknopf derselbe Knopf wie im Fenster oder auf der Seite („Speichern“, „Hinzufügen“,
  „Übernehmen“, „Abschicken“). Klappt es nicht oder fehlt eine Angabe, bleibt alles offen und nennt den Grund. Der Hauptknopf fehlt, wo er gerade
  nicht geht, etwa bei Fotos, die noch niemandem zugeordnet sind.
- **Knöpfe:** Jedes Fenster zum Eintragen hat links den Hauptknopf und daneben „Abbrechen“. „Hinzufügen“ steht bei Neuem, „Speichern“ bei Änderungen,
  „Abschicken“ bei Gästen, „Fertig“ nur am Ende eines Ablaufs.
- **Wörter:** „Hochzeit“ ist der Tag, „verheiratet“ der Stand, dazu „Personenseite“ und „jemand anderer“. „Durch Heirat mit … verwandt“ bleibt als Redewendung.
- **Übernehmen** gilt ganz oder gar nicht: Erst wird die Antwort in Drive als erledigt vermerkt, dann eingetragen. Beim zweiten Durchsehen sind Fotos nicht vorgewählt.
  Fehlt bei jemandem, den es schon gibt, der Vor- oder Nachname, füllt ihn die Antwort; Vorhandenes bleibt.
- **Geführter Anfang:** Begonnenes wird beim Weggehen wie bei „Weiter“ eingetragen und übersteht ein Neuladen, solange das Fenster offen ist.
- **Gäste:** Zugeklappte Teile gehen nicht mit, das steht über „Abschicken“. Wer auf eine Bitte schon geantwortet hat, liest beim nächsten Öffnen, dass eine neue Antwort die alte ersetzt.
- **Zweiter Elternteil:** Ist er mit dem ersten schon ein Paar, kommen die Kinder zu diesem Paar, statt dass es ein zweites Mal entsteht. Hat das Kind Geschwister
  bei denselben Eltern, steht im Fenster „Gilt auch für …“.
- **Kind mit jemand anderem:** Hat jemand schon einen Partner, steht beim Hinzufügen eines Kindes offen „Mit wem hat … dieses Kind?“: jeder Partner und
  „Jemand anderer“. Bei einem Partner ist er vorgewählt, bei mehreren nichts. „Jemand anderer“ fragt freiwillig nach Name und „Verheiratet?“ (zu Beginn „Nein“)
  oder nimmt eine schon eingetragene Person. Ohne Namen bekommt das Kind immer eine eigene Familie mit nur einem Elternteil. Gäste sehen dieselbe Frage; Name und
  „Verheiratet?“ des anderen Elternteils gibt es nur im Mitbau-Link.
- **Person ohne Namen:** Sind beim Bearbeiten beide Namen leer, stehen neben der Meldung „Person löschen“ und „Änderung verwerfen“. Beim Weggehen bietet die
  Rückfrage „Speichern“ nur an, wenn es gehen würde.
- **Einmal eintragen genügt:** Was dieselben Leute betrifft, fragt das Fenster gleich mit. Freiwillig, nichts ist vorausgewählt (Ausnahme: Geschwister bei zwei Eltern).
  - Partner/in: „Ist … auch Vater/Mutter von …?“, wenn es Kinder ohne zweiten Elternteil gibt.
  - Vater oder Mutter: Der Partner des schon eingetragenen Elternteils steht als Vorschlag da; hat eine gewählte Person selbst Partner, fragt es, ob einer davon der andere Elternteil ist.
  - Kind ohne eingetragenen Partner: zugeklappt „Anderen Elternteil angeben“.
  - Geschwister: „Wer sind die Eltern?“ (dieselben, nur einer von beiden), dann „Mit wem hat … dieses Kind?“.
- **„Noch ein Kind“ und „Noch ein Geschwister“** speichern und lassen das Fenster offen; Eltern und Nachname bleiben, „Fertig“ schließt.
- **Suche endet nie im Nichts:** Wer gefunden wird, hier aber nicht passt, steht mit dem Grund da. Wer fehlt, lässt sich mit dem getippten Namen gleich neu eintragen,
  auch bei Fotos, Dokumenten und beim Umhängen eines Kindes.
- **Kind mit nur einem Elternteil:** Beim Hinzufügen eines Kindes stehen auch Kinder zur Wahl, die erst einen Elternteil haben. Das Fenster nennt ihn und die
  Geschwister, für die es auch gilt, und fragt nach der Hochzeit, wenn noch keine eingetragen ist.
- Unter „Leben“ stehen die Geburt und was eingetragen ist; Taufe, Tod, Begräbnis und weitere Ereignisse kommen mit einem Knopf dazu und
  lassen sich wieder entfernen, ebenso Namensänderungen und Kirchenbuch-Links. An der Stelle steht dann bis zum Speichern „… ist entfernt. Rückgängig“.
  „Wohnort“ hat einen eigenen Knopf vor „Weiteres Ereignis“.
- **Ungespeichertes** ist in der Liste der Abschnitte mit einem Punkt und „Noch nicht gespeichert“ markiert. „Speichern“ ist der grüne Hauptknopf.
- **Tod vor der Geburt:** Hinweis am Datumsfeld, sobald es sicher ist, auch bei „um“, „vor“ und „nach“. Gespeichert werden kann trotzdem.
- **Tippfehler im Datum:** Bei Tagen, die es nicht gibt, falschen Trennzeichen, zweistelligem Jahr und Daten in der Zukunft steht ein Hinweis
  unter dem Feld, bei falschen Trennzeichen mit einem Knopf für die richtige Schreibweise. Gespeichert wird immer, was dasteht.
- **Pflichtfragen beim Hinzufügen:** Das Fenster beginnt bei der ersten unbeantworteten, sonst beim Vornamen. „Hinzufügen“ meldet alles Fehlende auf einmal,
  jede Meldung steht rot bei ihrer Frage und verschwindet mit der Antwort.
- **Schon im Stammbaum?** Beim Hinzufügen nennt das Fenster bis zu drei Personen mit fast gleichem Namen und passendem Geburtsjahr. Wo es
  geht, lässt sich gleich diese nehmen. Bei Vater und Mutter wird nicht nach dem Geschlecht gefragt.
- Am PC drei Felder nebeneinander, bei den Größen bis „Mittel“ niedrigere Felder und Knöpfe; am Handy bleiben sie groß zum Tippen.
- Aus der Personenseite direkt: „Vater/Mutter/Partner/Kind hinzufügen“ (neue oder vorhandene Person).
- **„Verstorben“** ist beim Hinzufügen ein Häkchen, das Sterbedatum darunter freiwillig. Dasselbe Häkchen steht im geführten Anfang bei allen außer einem selbst
  und in den Formularen für Gäste.
- **Hochzeit gleich mitfragen:** Beim Partner und beim zweiten Elternteil steht „Sind oder waren … verheiratet?“ mit Ja, Nein, Weiß ich nicht, ohne
  Vorauswahl. Bei „Ja“ kommen Datum, Ort und „Wie hieß … danach?“ für beide dazu, alles freiwillig. Gilt im geführten Anfang, beim „+“ im
  Baum, auf der Personenseite und beim Bearbeiten, auch wenn man eine schon eingetragene Person wählt. „Nein“ und „Weiß ich nicht“ werden nicht gespeichert, das Paar steht
  weiter mit „keine Hochzeit eingetragen“ da. Eine schon eingetragene Hochzeit überschreibt die Frage nie.
- **Unscharfe Daten** frei eingeben: „1922“, „4.5.1922“, „um 1900“, „vor 1750“, „zwischen 1800 und 1810“,
  Freitext. Die App erkennt das Format und zeigt, wie sie es verstanden hat.
- Orte mit Vorschlägen aus bereits verwendeten Orten.
- **Mehrere Partnerschaften** stehen nach der Zeit, die früheste zuerst: nach der Hochzeit, sonst nach dem ersten gemeinsamen Kind; was sich nicht
  einordnen lässt, behält seinen Platz. Das gilt auf der Personenseite, in ihrem Kopf, beim Bearbeiten und in der Familienansicht. Dort steht die jetzige
  oder letzte weiter offen oben. „3 Kinder“ klappt auf und zu, je Partnerschaft und Gerät gemerkt; der Ausdruck zeigt immer alle.
- **Weiterer Partner:** Hat jemand schon einen Partner, heißt derselbe Knopf überall „Weiterer Partner“: Personenseite, Bearbeiten, Familienansicht und
  Details im Baum.
- **Fenster „Partnerschaft“:** „Verheiratet“, „Geschieden“, „Nicht verheiratet“, darunter nur die passenden Felder, alle freiwillig. Es öffnet sich über die
  Ringe (Baum, ganzer Stammbaum, Lebensweg auf der Personenseite) und die Zeile „geheiratet …“ bzw. „keine Hochzeit eingetragen“. „Nicht verheiratet“ bleibt gespeichert und steht dann dort, auch
  nach „Verheiratet? Nein“ beim Hinzufügen; eine später eingetragene Heirat geht vor. Gäste sehen es nur bei Verstorbenen. Die Wahl gilt auch ohne
  Datum und Ort. Bevor eine Heirat oder Scheidung wegfällt, fragt die App nach. Nach dem Namen fragt sie bei jeder Heirat, nach der Scheidung nur bei
  Personen, die mit der Heirat einen anderen Namen bekommen haben. Gäste können nichts ändern.
- Familie: Jeder Knopf öffnet nur sein Thema: „Notiz“, „Kinder ordnen“ bzw. „Geschwister ordnen“, „Art der Elternschaft“. „Falsch zugeordnet?“ steht klein
  unter der Partnerschaft, dort wählt man, wer nicht dazugehört (die Person bleibt). Bei einem Paar fragt die App zuerst, ob es geschieden ist.
- **Kind umhängen:** „Eltern ändern“ unter den Eltern des Kindes, im Fenster „Art der Elternschaft“ und neben einem Kind in der Liste bei den Eltern öffnet „Wer sind die Eltern von …?“:
  ein anderes Paar, nur einer der beiden, ganz andere Eltern (zuerst Mutter oder Vater suchen, dann mit wem) oder keiner. Es betrifft nur dieses Kind, Geschwister bleiben. „Rückgängig“ stellt es wieder her.
- Fehlt bei einem Elternteil das Geschlecht, steht darunter „Vater oder Mutter?“, ein Klick trägt es ein.
- „Geschwister“ steht auf der Personenseite und am PC in den Details neben dem Baum, auch ohne eingetragene Eltern. Im Bild gibt es dafür bewusst kein „+“.
- **Stief-, Adoptiv- und Pflegeeltern:** auf der Personenseite und beim Bearbeiten unter den Eltern, für Vater und Mutter einzeln (leiblich, adoptiv, Stief-,
  Pflege-, nicht bekannt). Ein zweites Elternpaar lässt sich dazu eintragen oder aus vorhandenen Paaren wählen; man legt fest, welches im Baum steht.
  - „Weitere Mutter“ und „Weiterer Vater“ fragen nach dem Verhältnis zum Kind und nach dem anderen Elternteil dazu („Wer ist der Vater dazu?“). Fehlt der im
    zweiten Paar, bietet das Fenster beim Nachtragen den schon Eingetragenen an, auch beim Tippen des Namens und in der Suche.
  - Leibliche Eltern lösen im Baum Stief- und Pflegeeltern von selbst ab, außer ein leiblicher Elternteil fiele dadurch heraus. Adoptiveltern bleiben.
  - Im Baum, im ganzen Stammbaum, am Poster und in den Schaubildern gestrichelt mit Bezeichnung, das zweite Paar steht im Baum daneben.
  - Schalter „Stief-, Adoptiv- und Pflegeeltern zeigen“, zu Beginn ein, je Gerät gemerkt, unter „Anzeige“ und direkt am Baum. Aus: nur das Paar für den
    Baum, ohne Hinweis. Die Personenseite zeigt immer alles.
  - Gäste sehen es nur, wenn das Kind und diese Eltern verstorben sind.
- **Hobby** hat ein eigenes Feld. Stand es als eigene Zeile „Hobby …“ beim Beruf, übernimmt es die App einmal von selbst; die Startseite sagt es und
  bietet „Zurücknehmen“ an. Gäste sehen es nur bei Verstorbenen.
- Selten gebrauchte Angaben (Uhrzeit, Alter, Telefon, Anmerkung) erst nach „Mehr Angaben“.
- Löschen nur mit Bestätigung, landet im Papierkorb („Einstellungen“), 30 Tage zurückholbar samt Verknüpfungen. Danach steht man wieder dort, wo man vorher war; der Hinweis nennt den Papierkorb,
  „Rückgängig“ führt zurück zum Gelöschten.
- **Mehrere Antworten durchsehen:** Nach dem Übernehmen führt „Nächste Antwort“ gleich weiter.
- **Foto am leeren Bildnis:** Ein Klick auf das Bildnis ohne Foto wählt eines aus. Stifte im Lebenslauf (Vulgoname, Namen, Kirchenbuch) führen an die richtige Stelle.
- Wechselt am PC die Person in den Details neben dem Baum, leuchten sie kurz auf (nicht bei „Bewegung verringern“).

### Baumansichten
- **Kästchen** (Vorfahren und Nachkommen der gewählten Person, Partner am Computer ausblendbar), zoomen, ziehen,
  „Ansicht zurücksetzen“, Klick auf Person öffnet Details rechts.
- **Am Handy** beginnt der Stammbaum als Familienansicht: Eltern nebeneinander, die Person groß in der Mitte, darunter
  Partner und Kinder; Geschwister und weitere Ehen zum Aufklappen. Antippen stellt in die Mitte. Oben schaltet man zwischen
  „Familie“, „Verwandte“ und „Alle“ um, die Person bleibt; der Reiter „Baum“ öffnet je Gerät die letzte Ansicht. „Verwandte“
  und „Alle“ sind gleich aufgebaut: bis auf die Reiter unten im Vollbild, oben Umschalter und Lupe, darunter die
  ausgewählte Person und das Menü „Ansicht“ (Schalter, Zeichenerklärung samt Pfeilen), Zoom rechts unten.
- **Im Baum suchen** (Handy: Lupe, Computer: „Suchen“), in allen drei Ansichten: Im ganzen Stammbaum springt das Bild zur Person und
  markiert sie, die Details bleiben zu. In „Verwandte“ und „Familie“ rückt die gefundene in die Mitte. „Person suchen“ führt weiter
  zur Personenseite.
- **Am Computer** schaltet man über dem Bild zwischen „Familie“ (wie am Handy, Geschwister rechts neben der Person), „Verwandte“ (Vorfahren,
  Nachkommen und deren Partner, Geschwister) und „Alle“ (ganzer Stammbaum) um. Die Namen sagen, wie viel man sieht. Voreingestellt ist „Verwandte“, jedes Gerät merkt sich die letzte Wahl. Alles steht in einer Zeile:
  Umschalter, „Ausgewählt [Name]“ (grün hinterlegt, in allen drei Ansichten an derselben Stelle; im ganzen Stammbaum
  dahinter die Anzahl der Personen; wird es eng, nur der erste Vorname ohne das Wort davor), „Suchen“, „Ansicht“, „Drucken“ bzw. „Poster“, „Zeichenerklärung“,
  immer beschriftet; sehr schmal wird es zweizeilig. Die Zeile steht über Bild und Details.
- **Menü „Ansicht“** (am PC und Handy gleich, auch über den Schaubildern): was man selten umstellt, je mit Name, kurzer Erklärung und
  Schalter. Ein Klick daneben oder Esc schließt es, ohne im Bild jemanden auszuwählen.
- **Der Name im Kopf** führt zur Personenseite, über allen Stammbäumen und Schaubildern.
- **Geschwister in „Verwandte“:** Neben der Person, um die der Stammbaum gezeichnet ist, stehen ihre Geschwister, ältere links,
  jüngere rechts, Halbgeschwister außen auf der Seite des gemeinsamen Elternteils und mit einer eigenen Linie von ihm. Ein
  Doppelpfeil am Kästchen klappt ihre Partner und Kinder auf. Bei Vorfahren klappt er deren Geschwister auf: beim Vater nach links, bei der Mutter
  nach rechts, damit das Paar beisammen bleibt. Ein Minus klappt wieder zu, „Ansicht zurücksetzen“ alles. Der einfache Pfeil
  rückt wie bisher jemanden in die Mitte. Gilt am Computer und am Handy, in allen vier Richtungen und mit „Partner übereinander“.
- **Eine ausgewählte Person** gilt in allen drei Ansichten und geht beim Umschalten mit. Zu Beginn ist es die, bei der der Stammbaum beginnt. Ein Klick wählt aus und
  öffnet die Details; schließt man sie, bleibt die Auswahl. Im ganzen Stammbaum bleibt das Bild dabei stehen.
- **Umschalter** immer sichtbar: Auch in der Familienansicht rollt er nicht weg. Am Handy steht über Baum und ganzem Stammbaum darunter eine Zeile mit der
  ausgewählten Person.
- **Durchwandern** in der Familienansicht: ↑ bei Eltern, die selbst Eltern haben, ↓ bei Kindern und Geschwistern, die Kinder
  haben; ohne Pfeil endet der Zweig. Darüber der Weg mit Vornamen, ein Tipp springt zurück. „Ganz zurück“ und „Ganz nach vorn“
  führen zur entferntesten Generation und zum frühesten bzw. spätesten Geborenen; bei mehreren wählt man aus einer Liste. Kein
  Wischen, weil das beim Blättern aus Versehen geschieht.
- Seite des Vaters mit ockerfarbenem Rand links, Seite der Mutter mit violettem Rand rechts, in Baum und ganzem Stammbaum
  von der ausgewählten Person aus; mit Legende, die sie nennt. Beim Auswählen wechseln nur die Farben, kein Kästchen verschiebt sich. Wer über beide Seiten verwandt ist (Geschwister, gemeinsame Vorfahren der Eltern und deren Nachkommen),
  hat links und rechts einen petrolfarbenen Rand. Ohne Rand bleiben Angeheiratete, die Person selbst und ihre
  Nachkommen. Im ganzen Stammbaum auch im Überblick, dort ist Grau in der Legende erklärt.
- Im Kästchen: Name, Geburtsjahr mit Alter („* 1958 · 68 Jahre“) oder Todesjahr mit erreichtem Alter („* 1923 · † 1994,
  mit 71“). Wer rechnerisch über 110 wäre und keinen Todeseintrag hat, bekommt „Tod unbekannt“ statt eines Alters.
  Verstorbene haben ein gedämpftes Kästchen. Am Computer dazu der letzte Wohnort, nur der Ort ohne Straße; am Handy steht
  er auf der Personenseite.
- Verheiratete Paare: doppelte Linie mit verschlungenen Ringen (⚭). Partner ohne eingetragene Hochzeit: gestrichelte Linie.
  Ein Klick auf das Zeichen öffnet bei jedem Paar das Fenster „Partnerschaft“.
- Ist genau einer der beiden verstorben, steht in den Ringen ein kleines †, in allen Baumansichten, am Poster, im Lebensweg und in der Zeichenerklärung.
  Bei Geschiedenen und wenn beide verstorben sind, fehlt es. Gäste sehen es nicht, weil der Link bei Lebenden keine Scheidung zeigt.
- Beim Darüberfahren mit der Maus oder beim Ansteuern mit der Tastatur zeigen die Ringe (Baumansichten, Lebensweg) ein Schild: seit wann, wo und wie die Ehe
  geendet hat, etwa „Verheiratet seit 1990, bis zum Tod von Hans 2003“, darunter „Klicken zum Ändern“, für Gäste nicht. Ist unklar, wer zuerst starb, fehlt
  das Ende. Am Handy öffnet Antippen wie bisher das Fenster „Partnerschaft“.
- Am Handy bleibt die angetippte Person sichtbar: Lägen die Details unten über ihr, rückt das Bild sie darüber.
- **Zeichenerklärung** am Computer auf Knopfdruck unter der Kopfzeile, zu Beginn geschlossen, je Gerät gemerkt; auf dem
  Ausdruck steht sie immer.
- **Die ausgewählte Person** hat als einzige ein gefülltes Kästchen in der Hauptfarbe, ebenso ihr Name in der Kopfzeile; im Überblick ist sie größer
  gezeichnet. Bei wem der Stammbaum beginnt, ist im Bild nicht gekennzeichnet.
- Gäste im Familien-Link: Von Lebenden erscheinen weder Wohnort noch Alter (Alter nur, wenn der Link Lebensdaten zeigt),
  und ein Paar ohne sichtbare Heirat hat eine neutrale Linie.
- **Richtung** wählbar: oben nach unten (voreingestellt), unten nach oben, links nach rechts, rechts nach links. Gilt für den
  „Verwandte“ und „Alle“, auch für Gäste, und je Gerät. Fächer, Zeitleiste und die Familienansicht am Handy
  bleiben gleich.
- Linien zu Eltern und Kindern haben runde Ecken, auf kurzen Stücken mit kleinerem Radius.
- **Partner übereinander** (Schalter im Menü „Ansicht“; gesperrt, solange „Partner zeigen“ aus ist), zu
  Beginn aus, je Gerät gemerkt. Gilt für „Verwandte“, „Alle“ und Poster, nur wenn die Generationen übereinander
  liegen; liegend stehen Partner immer so. In „Familie“ steht der Partner ohnehin unter der Person.
  - Ein Paar steht Kante an Kante, das Zeichen dafür an der Naht. Wer Eltern im Bild hat, steht auf deren Seite; haben
    beide welche, führt die zweite Linie seitlich vorbei.
  - Bei mehreren Partnern im Bild stößt nur der aktuelle direkt an, frühere stehen mit kleinem Abstand. Aktuell heißt: nicht
    geschieden und nicht verstorben; bei Verstorbenen zählt der letzte, wenn die beiden nicht geschieden waren.
  - Bei zwei Partnern steht die Person dazwischen. Ab drei steht sie vor allen, danach der aktuelle, dann die früheren der
    Zeit nach. Eine einfache Linie an der Seite verbindet sie, nur das Zeichen sagt, was für ein Paar es ist; die Linien
    zu den Kindern laufen auf der anderen Seite.
  - Bei mehreren Partnern gibt es ein einziges „+ Kind“; mit wem, fragt gleich das Formular.
- **Als Poster drucken** (Knopf bei „Alle“): alles, nur Vorfahren, nur Nachkommen oder beides; A4 oder A3, vier
  Schriftgrößen, Richtung wie am Bildschirm. Vorher stehen Blattzahl und Größe da. Vorne liegt ein Plan mit Anleitung und
  einer Linie zum Nachmessen; jedes Blatt trägt „Reihe 2, Blatt 5“, 1 cm Kleberand und Schnittlinien, leere Blätter
  entfallen. Auch als ein großes Blatt bis 5 m. Im Kästchen Name, Lebensjahre und Foto, kein Wohnort.
- **Ergänzen im Stammbaum:** Für jede angeklickte Person gilt dasselbe: „+ Vater“ und „+ Mutter“, soweit sie fehlen, je
  Partnerschaft „+ Kind“ (beide Eltern gleich eingetragen), ohne Partner auch „+ Partner/in“, sonst bei den Details „Weiterer Partner“. Nahe der Mitte stehen für
  fehlende Eltern leere Felder. Ein Hinweis erklärt das einmal je Gerät, bis zum ersten Klick auf eine Person. In der Familienansicht am Handy stehen sie unter den
  Kindern. Gäste sehen davon nur etwas, wenn der Link Vorschläge annimmt (siehe „Mitbauen“).
- **Weitere Vorfahren:** Gezeichnet werden drei Generationen zurück. Wo noch jemand eingetragen ist, steht am Rand
  „weitere Vorfahren“; jeder Klick zeigt zwei Generationen mehr. „Ansicht zurücksetzen“ klappt wieder zu.
- **Pfeile am Kästchen** zeigen, wo noch jemand eingetragen, aber nicht zu sehen ist: Eltern auf der Seite der Vorfahren,
  Kinder auf der der Nachkommen, Partner seitlich. Ein Klick stellt die Person in die Mitte. Im ganzen Stammbaum sind alle zu
  sehen, dort öffnet ein Zeichen in der Ecke der gewählten Person ihren Zweig.
- Geschiedene Paare: gepunktete Linie mit dem Zeichen für Scheidung (zwei getrennte Ringe), Datum auf der Karte.
- **Ganzer Stammbaum** (am Handy über den Umschalter im Reiter „Baum“, dort liegen auch Poster und Überblick im
  Menü „Ansicht“): alle Personen auf einem Bild, nach Generationen geordnet, oben ein kleiner Überblick zum
  Hinspringen. Am Handy bis auf die Reiter unten im Vollbild, der Überblick als schmaler Streifen, je Gerät
  ausblendbar.
  - Geschwister stehen samt Partnern und Kindern als Block beisammen, zur nächsten Familie ist mehr Abstand. Linien kreuzen
    sich so selten wie möglich; wo doch, springt eine im Bogen über die andere. Querlinien liegen nie aufeinander.
  - Klick auf eine Person: Ihre Linien zu Eltern, Partnern und Kindern werden kräftig, alle anderen blass.
  - Schalter **„Nach Familien getrennt“** (im Menü „Ansicht“), zu Beginn aus, je Gerät gemerkt: Jede
    Familie steht für sich, nichts kreuzt sich. Wer eingeheiratet hat und selbst Eltern im Stammbaum hat, steht zweimal da
    und trägt „2×“; ein Klick darauf springt zur anderen Stelle. Beim Paar bleibt die Familie des Mannes verbunden. Gezählt
    wird jeder einmal, „Im Baum suchen“ führt zur Stelle bei den Eltern. Das Poster druckt die gewählte Ansicht.
- **Schaubilder** (so heißt der Menüpunkt), beginnt mit dem **Fächer** (Vorfahren als Halbkreis, 4–6 Generationen). Dort umschaltbar:
  - Über jedem steht dieselbe Zeile wie beim Stammbaum: Umschalter, „von [Name]“ grün hinterlegt, „Andere Person“, „Ansicht“, „Drucken“. Im Menü „Ansicht“ steht die Zahl der Generationen
    (bei „Namen“: welche Vornamen zählen, bei „Wanderung“: Ahnen, Familie oder alle, bei „Gesichter“: beide Eltern, Väter oder Mütter). Beim Wechseln ändert nichts davon seinen Platz, Hinweise stehen unter dem Bild.
    Nur am breiten Monitor stehen alle neun nebeneinander; sonst und am Handy nennt ein Knopf das gewählte Schaubild und öffnet die Auswahl.
  - **Leiter:** ein Paar in der Mitte, seine Vorfahren links, ihre rechts. Bei mehreren Partnern wählbar, ohne Partner
    die väterliche Seite links und die mütterliche rechts. Am Handy hochkant: das Paar links untereinander, alle
    Vorfahren rechts davon.
  - **Doppelfächer:** oben die Vorfahren als Halbkreis, unten die Nachkommen; wer mehr Nachkommen hat, bekommt mehr Platz,
    die Ältesten stehen links.
  - **Lebenslinien:** Vorfahren und Nachkommen (1–6 Generationen) als Balken über ihre Lebensjahre, bei der Geburt mit den
    Eltern verbunden. Wer nie zugleich mit der gewählten Person gelebt hat, ist blasser. Unbekanntes wird nicht geraten:
    Der Balken reicht bis zum letzten bekannten Ereignis und läuft dann aus; wer gar keine Jahreszahl hat, fehlt, ein
    Satz nennt die Zahl. **Weltgeschichte** (Schalter darunter, zu Beginn an, je Gerät gemerkt): elf Ereignisse als Marken
    über den Jahren, Kriege als Streifen. Ein Klick darauf schreibt auf jeden Balken, wie alt die Person damals war; der
    Satz unter dem Bild nennt die Jüngsten und Ältesten. Die Marken bleiben beim Verschieben oben sichtbar.
  - **Herkunft:** Orte der Vorfahren je Generation als Strom, der bei der Person endet. Jeder Elternteil zählt halb so
    viel wie das Kind, die Farbe zeigt, wo ein Strom entspringt (beim jeweils ältesten bekannten Vorfahren). Es zählt der
    Geburtsort, sonst Taufe, Wohnort, Firmung, Tod oder Begräbnis; ein Ort zeigt auf Wunsch, wer dahintersteht.
  - **Gleich alt:** die Person und ihre Vorfahren (1–5 Generationen) als Karten, ein Regler von 0 bis 100 Jahren
    mit Abspielen stellt alle auf dasselbe Alter. Jede Karte nennt das Jahr, ob verheiratet, verwitwet oder geschieden,
    Kinder und Eltern und was gerade in diesem Lebensjahr geschah, darunter das ganze Leben als Strich. Verstorbene
    verblassen. Fehlt der Tod, endet die Karte beim letzten bekannten Ereignis; ohne Geburtsjahr fehlt sie.
  - **Wanderung:** Straßenkarte, auf der die Geburten der Reihe nach ablaufen. Zu jeder wachsen Linien von den
    Geburtsorten des Vaters (blau) und der Mutter (orange) zum Ort des Kindes, der Ausschnitt geht von selbst mit. Text
    daneben: wer, wann, wo und wie weit entfernt. Abspielen, Geburt für Geburt weiter, Zeitregler; wer die Karte selbst
    verschiebt, kommt mit „Wieder mitfahren“ zurück. Ein Ort zeigt, wer dort zur Welt kam. Es zählt der Geburts-, sonst der Taufort;
    ist nur ein Land bekannt, ist die Linie gestrichelt. Wer fehlt, wird gezählt, mit Verweis auf „Karte der Orte“.
  - **Gesichter:** Fotos der Person, der Eltern und Großeltern übereinander, daneben Geschwister mit Foto; auf Wunsch nur
    die Linie der Väter oder der Mütter, dann so weit zurück, wie es Fotos gibt. Das Gerät findet Augen und Kinn selbst und
    stellt sie auf gleiche Höhe, kein Foto verlässt es dafür. Ohne Internet geht das, sobald man „Gesichter“ einmal mit Internet offen hatte. Bevorzugt wird ein Foto, auf dem die Person allein ist; bei
    mehreren gleich großen Gesichtern bleibt das Foto ganz, geraten wird nicht. Zwei angetippte Gesichter stehen groß
    nebeneinander, dort lassen sich alle Fotos durchgehen. Wer kein Foto hat, steht mit Namen da.
  - **Namen („Namenserbe“):** der ganze Stammbaum als blasse Punkte, die Ältesten oben. Wer den gewählten Vornamen trägt,
    leuchtet auf; eine volle Linie führt von Vater oder Mutter gleichen Namens herab, eine gestrichelte von Großeltern
    oder Urgroßeltern. Daneben alle Vornamen mit Anzahl und die verschwundenen (seit 60 Jahren kein Kind mehr). Es zählt
    der erste Vorname, auf Wunsch alle. Schreibweisen wie Johannes und Johann zählen zusammen und stehen dabei.
- Am Handy sind Fächer, Doppelfächer und Herkunft zu Beginn ganz zu sehen, die Leiter bei wenigen Generationen auch.
  Lebenslinien beginnen lesbar in der Mitte. Bild, Hinweis und Knöpfe zum Zoomen liegen ohne Rollen über den Reitern.
- Druckbar: „Drucken“ setzt Stammbaum und Fächer auf eine Seite A4 quer (A3 über die Skalierung im Druckdialog).

### Zeitleiste
- Ereignisse einer Person bzw. Familie chronologisch, optional mit Geschwistern/Kindern.

### Karte der Orte
- Geburts-, Wohn- und Sterbeorte auf einer Karte, Filter nach Person/Familie/Zeitraum. Am Handy rollt ein Finger die Seite, zwei Finger bewegen die
  Karte; nach dem Antippen eines Orts rückt das Gewählte unter der Karte ins Bild.
- **Zeitregler:** Schieber mit Jahreszahl und „Abspielen“. Zeigt, wer in dem Jahr gelebt hat, jeweils beim letzten Ort, zu
  dem ein Jahr eingetragen ist. Ohne genaues Datum zählt nur der gesicherte Zeitraum, geraten wird nichts. Personen ohne
  Ort in diesem Jahr stehen darunter.
- Orte werden einmal gesucht (OpenStreetMap/Nominatim) und die Koordinaten gespeichert; der Nutzer kann
  falsch gefundene Orte auf der Karte korrigieren.
- „Orte zuordnen“ listet alles ohne Lage samt den Personen, die häufigsten zuerst. Wege: anders suchen, wie ein schon
  bekannter Ort, Nadel setzen oder „Das ist kein Ort“. Der überlieferte Name bei den Personen bleibt stehen.
- „Schreibweise überall korrigieren“ bessert echte Tippfehler aus und zeigt vorher, wen es betrifft.

### Lücken und Fehler
- Prüfliste mit Sprung zur Person: Begräbnis vor Tod, Tod vor Geburt, Eltern jünger als 12 bzw. älter als 60
  bei Geburt eines Kindes, ungültige Daten, Personen ohne Verknüpfung, mögliche Dubletten, fehlende
  Geburtsdaten, widersprüchliche Altersangaben.
- **Eltern und Kinder vertauscht:** Jemand steht als sein eigener Vorfahr da, etwa aus einer fehlerhaften Datei. Alle Ansichten gehen trotzdem auf;
  beim Eintragen stehen solche Personen gar nicht erst zur Auswahl.
- **Zweiter Elternteil fehlt:** Kinder mit nur einem Elternteil, der aber einen Partner hat. „Ja, …“ trägt ihn mit einem Klick ein, „Passt so“ blendet es aus.
- Einzelne Hinweise als „passt so“ markierbar (bleiben dann ausgeblendet).
- **Offene Fragen:** eigener Merkzettel oben auf der Seite, je Frage auf Wunsch eine Person, zum Abhaken. Gäste sehen ihn
  nie; auf der Personenseite steht nichts davon. Er liegt im Stammbaum und in der ganzen Sicherung, nicht im Export für
  andere Programme.
- **Paar doppelt eingetragen:** Dieselben zwei stehen zweimal als Paar da. „Zusammenlegen“ führt Kinder, Hochzeit und Notizen zusammen, rückgängig machbar. Bei
  verschiedenen Angaben zu Hochzeit oder Scheidung gibt es den Knopf nicht, denn das kann eine zweite Ehe sein.
- **Neuer Name ohne Partner:** ein Name seit der Hochzeit, aber kein Partner eingetragen.

### Familienbuch / Druck
- Auswahl: Person mit Vorfahren oder Nachkommen, Anzahl Generationen.
- Ausgabe als gestaltete Druckansicht (Deckblatt, je Person Lebensdaten, Geschichte, Fotos, Familie),
  über Browser „Als PDF speichern“. Auch Einzelperson drucken.

### Geburtstagskalender
- Unter „Zeigen und teilen“, nicht für Gäste. Zuerst der Kalender zum Nachschauen: am PC ein Monatsblatt zum Blättern mit
  Foto, Name und Alter, am Handy eine Liste ab dem nächsten Eintrag. Ein Klick führt zur Person. Runde Geburtstage und
  Hochzeitstage (Zehner, 25, ab 75 auch die halben) sind hervorgehoben.
- Wer hineinkommt, wählt man über dem Kalender unter „Wer kommt hinein“; das gilt für Ansicht, Datei und Ausdruck. Diese beiden und das Abwählen einzelner Einträge liegen unter „Exportieren und drucken“. Auswahl: nahe Verwandtschaft einer Person (bis zu Cousins und Cousinen, mit
  Partnern, dazu Eltern, Geschwister und Kinder des eigenen Partners) oder alle Lebenden, einzeln abwählbar.
- Nur vollständige Geburtstage; wo er fehlt, nennt die Seite die Person. Auf Wunsch Hochzeitstage (beide leben, nicht
  geschieden) und Todestage. Für Gäste ausgeblendete Personen fehlen wie im Familienbuch.
- **Kalenderdatei** (`geburtstage.ics`): ganztägige, jährliche Einträge mit dem Jahr im Titel, Erinnerung am Vortag um 9 Uhr
  auf Wunsch. Eine Momentaufnahme, kein Abo.
- **„Jahr“** neben „Monat“ (am Handy „Als Nächstes“): alle zwölf Monate als Kästen mit Tag, Name und Alter, am Handy
  untereinander. Am PC führt der Monatsname zum Monatsblatt. Beim Öffnen steht der Monat da.
- **Jahreskalender** zum Drucken, A4 quer, mit dem Alter, das jemand wird: ein Blatt je Monat oder das ganze Jahr auf einem.
  Passt es dort nicht in lesbarer Schrift (mindestens 8 Punkt), werden es zwei Blätter, je ein halbes Jahr, bei sehr vielen Einträgen mehr.
- Der 29. Februar steht in Jahren ohne Schalttag am 1. März, wie auf der Startseite.

### Fotowand
- Im Menü unter „Zeigen und teilen“, am PC auch von der Startseite aus: alle Fotos auf einer Seite, die früh Geborenen zuerst, mit Namen und Titel. Dokumente
  fehlen. Ein Klick zeigt das Bild groß, darunter stehen die Personen darauf zum Weitergehen.
- Danach kommen Fotos, die nur zu einem Hof gehören; im Fenster steht der Weg zum Hof. Fotos ohne beides stehen am Schluss und öffnen das Fenster zum Zuordnen. Fehlt zu Fotonamen das Bild, steht dabei, bei wie vielen.

### Familie in Zahlen
- Im Menü unter „Zeigen und teilen“, am PC auch von der Startseite aus: älteste Lebende, längste Leben, Alter beim Tod je
  Jahrhundert, längste Ehen, Alter bei der Hochzeit je Zeit, kleine Rekorde (Altersunterschied, ältester Vater, Zwillinge),
  größte Geschwisterscharen, meiste Nachkommen (je Linie einmal), häufigste Vornamen, Nachnamen und Geburtsorte, Geburtstage
  je Monat samt dem häufigsten Tag.
- „Anpassen“ blendet Abschnitte aus und wieder ein; das merkt sich jedes Gerät.
- Gerechnet wird nur mit brauchbaren Angaben: Alter über 110, Hochzeiten unter 14 und Ehen über 85 Jahre gelten als
  Tippfehler, ein Durchschnitt braucht drei Personen. Abschnitte ohne Angaben entfallen. Für Gäste ausgeblendete Personen
  fehlen.

### Diashow
- Vollbild für den Fernseher: Personen mit Foto, Lebensdaten und Auszug der Geschichte als Diashow,
  Weiterschalten per Pfeiltaste/Fernbedienung, Start bei einer Person, dann die nächsten Verwandten.

### Familienfilm
- Vollbild für den Fernseher, unter „Mehr“ und im Menü links: Der Stammbaum wächst von den ältesten Vorfahren herauf, die
  Jahre laufen mit. Jeder Mensch leuchtet bei der Geburt auf und verblasst nach dem Tod, eine Hochzeit mit Jahr leuchtet kurz.
  Wo viele geboren werden, läuft die Zeit langsamer. Bei rund 500 Personen dauert er etwa zwei Minuten, bei wenigen kürzer.
- Am Ende leuchtet der Weg aller Vorfahren bis zur gewählten Person (voreingestellt die, bei der der Stammbaum beginnt), dann noch einmal alle.
- **Ohne Geburtsjahr** erscheint ein Ring ohne Jahreszahl, nach den Verwandten ungefähr bei seiner Generation eingereiht. Ohne
  Sterbejahr verblasst jemand langsam, spätestens mit 110 Jahren.
- Anhalten, Springen mit dem Schieber oder den Pfeiltasten. Namen erscheinen nur, soweit Platz ist: zuerst Vorfahren und
  Personen mit Foto. Wer am Gerät weniger Bewegung eingestellt hat, sieht ihn ohne Kamerafahrt.

### Händedruck-Kette
- Von einer Person aus die kürzeste Kette zurück, so weit wie möglich, in ein bestimmtes Jahrhundert oder bis zu einer
  bestimmten Person. Je Glied: Verwandtschaft, gemeinsame Jahre und das Leben als Balken auf einer gemeinsamen Zeitachse.
- Zwei Glieder nebeneinander sind höchstens drei Schritte verwandt (Eltern, Kinder, Geschwister, Partner) und haben laut
  Einträgen mindestens 5 Jahre gleichzeitig gelebt. Die App sagt nur „könnte sich gekannt haben“.

### Familien-Link
- Der Eigentümer teilt den Stammbaum zum Lesen: Link und QR-Code (druckbar), Passwort, jederzeit abschaltbar.
  Gäste brauchen kein Google-Konto und können nichts ändern.
- Begrüßung mit Namenssuche, danach beginnt alles beim eigenen Platz: Stammbaum, „Wie sind wir verwandt?“, Diashow.
- **Lebende:** nur Name, ein Foto, Verwandtschaft. **Verstorbene:** alles außer Krankheiten (Todesursachen, dazu
  Telefonnummern und Notizen zu Ereignissen). **Lebensgeschichten** nur nach Freigabe. Ohne Sterbedatum im
  Zweifel lebend, außer das Geburtsjahr schließt es aus.
- **Mehr von Lebenden** auf Wunsch, je Link getrennt: Voreinstellung wie oben; „Auch Lebensdaten“ (Geburtstag, Geburtsort,
  Hochzeit, Beruf); „Alles Freigegebene“ (dazu Lebensgeschichten). Einzelne Personen lassen sich ausnehmen, eine Hochzeit
  zeigt der Link dann auch beim Partner nicht; ebenso fehlt sie, wenn die beiden geschieden sind. Adressen und Telefonnummern Lebender nie. Dokumente bleiben ausgenommen.
- **Geschichten auswählen:** einzeln, oder „Alle auswählen“ (bei einer Suche nur die Treffer) nach Rückfrage. Nennt eine
  Geschichte vielleicht geschützte Lebende, eine Krankheit, Adresse, Telefonnummer oder E-Mail, steht sie unter „Bitte erst
  lesen“ und lässt sich nur einzeln freigeben.
- **Geänderte Geschichten:** Gäste sehen weiter die freigegebene Fassung, bis der Eigentümer die neue unter „Teilen und mitarbeiten“ beim Familien-Link
  freigibt, einzeln beim Text oder mit „Alle neuen Fassungen freigeben“ (ohne die unter „Bitte erst lesen“); die Startseite weist
  darauf hin, und nach dem Aktualisieren steht da, wie viele noch in der früheren Fassung sind. Eine gelöschte Geschichte verschwindet auch im Link, eine später neu
  geschriebene ist nicht freigegeben.
- **„Teilen und mitarbeiten“** (im Menü): „Nur ansehen“ (Familien-Link, Zweig), „Etwas beitragen“ (Ergänzung, Mitbau-Link), „Gemeinsam
  bearbeiten“, samt schon erstellten Links. Jeder Link hat dieselben Knöpfe: WhatsApp, E-Mail, „Anders verschicken“, „Link kopieren“.
- **Zweig teilen** („Zweig teilen“ auf der Personenseite oder unter „Teilen und mitarbeiten“): eigener Link mit eigenem Passwort,
  der nur eine Person, ihre Partner und alle Nachkommen samt deren Partnern zeigt, auf Wunsch auch die geraden
  Vorfahren. Mehrere Zweige gleichzeitig möglich, jeder einzeln abschaltbar. Es gelten dieselben Schutzregeln.
- **„Gäste sehen diese Person“** je Person abschaltbar (unter „Bearbeiten“): Sie fehlt dann in jedem Link und im
  Familienbuch, samt ihren Fotos und Hochzeiten. Geschichten, die sie nennen, stehen unter „Bitte erst lesen“.
- **Kirchenbuch** je Person: beliebig viele Links zu Seiten im Internet, jeder mit kurzer Bezeichnung („Taufe 1887, Musterdorf“).
  Beim Ansehen steht unter dem Lebenslauf „Im Kirchenbuch ansehen“, aber nur, wenn es einen Link gibt. Übernommene Funde bringen
  ihn mit. Gäste sehen Links und Bezeichnung nur bei Verstorbenen; im Buch und im Ausdruck stehen sie nicht.
- **Vertrauliche Notiz** je Person: Lesen alle Bearbeiter, sie steht nie in Links, im Buch, im Ausdruck oder in der Datei für
  andere Programme. In den eigenen Sicherungen ist sie enthalten. Auf der Personenseite steht sie mit dem Vermögen ganz unten unter
  „Vertrauliches“. Sichere Quellen aus der Recherche, deren Link schon unter „Im Kirchenbuch ansehen“ steht, zeigt nur „Bearbeiten“;
  bleibt sonst nichts, fehlt der Kasten.
- Aktualisiert sich von selbst etwa 5 Minuten nach der letzten Änderung, oder sofort auf Klick. Das macht nur die App des
  Eigentümers: War sie zu oder kam die Änderung von einem anderen Bearbeiter, dann beim nächsten Öffnen. Gäste sehen
  auf ihrer Startseite „Stand: heute, 22:40“; wer den Link schon offen hat, lädt einmal neu.

- **Vorschläge von Gästen:** Ganz unten auf jeder Personenseite steht eine einzige Zeile „Etwas ergänzen oder berichtigen“;
  mehr nicht, damit die Karte am Handy nicht überladen wird. Dahinter ein kurzes Formular: ein Textfeld, der eigene Name, auf
  Wunsch die Quelle. Genaue Angaben (Name, Geburt, Tod, Hochzeit, Kinder, fehlende Person, Beruf, Wohnort, Geschichte) klappen
  einzeln auf, dazu bis zu 3 Fotos. Keine Frage nach Krankheiten, kein Google-Konto.
  - Der Eigentümer findet alles unter „Ergänzungen“, neu neben bisher, und übernimmt jede Angabe einzeln.
  - Je Link abschaltbar, Voreinstellung ein. Höchstens 50 Vorschläge und 25 MB je Link und Tag. Ein neues Passwort sperrt auch
    Vorschläge von jenen aus, die nur das alte kennen.
  - **Mitbauen:** Im Stammbaum steht für Gäste an den Lücken dasselbe „+“ wie beim Eigentümer (Vater, Mutter, Partner/in, Kind),
    in der Familienansicht auch „Geschwister“, bei Verstorbenen das fehlende Geburts- oder Sterbedatum. Von Lebenden, die der Link nur mit Namen zeigt,
    fragt er kein Datum. In einem Zweig-Link gibt es kein „+“, wo die Eltern nur abgeschnitten sind.
  - Der eigene Eintrag steht sofort gestrichelt da, „von dir, wird geprüft“, nur auf diesem Gerät und nur in den Stammbaum-Ansichten; auf der
    Personenseite als Kasten. Er verschwindet, sobald der Eigentümer entschieden hat und der Link neu ist, spätestens nach 60 Tagen.
  - Beim Eigentümer ist eine so vorgeschlagene Person schon angehakt, wenn es niemand Ähnlichen gibt und nichts Vertrauliches dabei steht.
  - **„Neu in der Familie“** auf der Startseite der Gäste: wer bei wem welche Art von Angabe beigetragen hat, nie der Wert, nur zu Personen
    in diesem Link, bei Lebenden mit Namen allein nur „Angaben“. Der Eigentümer kann das Nennen abwählen und Einträge unter „Ergänzungen“ entfernen.
  - Kein gleichzeitiges Bearbeiten: Was Gäste schicken, ändert nie von selbst etwas.
  - Braucht den verbundenen Briefkasten. Schon verteilte Links bekommen die Zeile danach von selbst, ohne neue Adresse.
- **„Geburtsdaten von Lebenden zeigen“** je Link: Gäste sehen Geburtsdatum und Alter, auch von Kindern, aber weder Ort noch Adresse,
  Geschichte oder Notizen. Bei neuen Links ein, bei schon verteilten aus, bis der Eigentümer es einschaltet. Einzelne lassen sich ausnehmen.
- **Mitbau-Link für Vertraute** (unter „Teilen und mitarbeiten“): je Person ein eigener Link mit Namen („für Martin“) und Passwort, ohne
  Google-Konto, einzeln abschaltbar.
  - Zeigt von Lebenden auch Geburtsdatum, Orte, Hochzeit und Beruf; nie vertrauliche Notizen, Adressen, Todesursachen oder Ausgeblendete.
    Lebensgeschichten dieselben wie der Familien-Link. Wer dort ausgenommen ist, ist es hier zu Beginn auch.
  - Ganze Zweige: An eigene neue Personen lässt sich sofort weiterbauen, mit Fotos. Löschen geht nicht, Eigenes zurücknehmen schon,
    solange es wartet.
  - **Nichts kommt von selbst hinein.** Die Startseite des Eigentümers zeigt „Neu von Martin: 6 Personen, 4 Fotos“. Dahinter ein kleiner Baum mit
    dem Neuen in Grün; Neues ist angehakt und geht mit einem Klick hinein, Geändertes steht darunter, alt neben neu, und wird einzeln
    angehakt. Mögliche Doppelte muss der Eigentümer zuordnen. Abgelehntes lässt sich 30 Tage lang noch einmal vorlegen.
  - Bis dahin sehen es nur der Mitbauende und der Eigentümer, gestrichelt. Der Änderungsverlauf nennt, von wem es kam, und kann es zurücknehmen.
  - Beim „+“ für Partner und zweiten Elternteil fragt er wie beim Eigentümer nach der Heirat. Hochzeit und Namen danach stehen beim Durchsehen einzeln
    unter der neuen Person; ohne sie gehen sie nicht. Der gewöhnliche Familien-Link fragt beim „+“ nicht danach.
  - Ohne verbundenen Briefkasten gibt es keinen Mitbau-Link. Höchstens 200 Einträge und 60 MB je Tag. Einträge kommen an, sobald die App des
    Eigentümers offen ist.

### Ergänzungen von Verwandten
- „Um Ergänzung bitten“ auf der Personenseite erzeugt einen Link für eine Person, 30 Tage gültig, jederzeit
  zurückziehbar. Verschickt wird er per WhatsApp, E-Mail oder Kopieren. Nur der Eigentümer kann bitten.
- Das Formular braucht kein Google-Konto. Es nennt nur Namen und fragt nur nach dem, was fehlt, auf Wunsch auch zu
  verstorbenen Eltern und Großeltern. Nach Krankheiten und Todesursachen wird nicht gefragt. Bis zu 5 Fotos je Person.
- Die Antwort steht als Vorschlag da, neu neben bisher. **Übernommen wird nur Angehaktes**, in einem Schritt und
  rückgängig machbar. Vorgewählt ist nur, was eine Lücke füllt. Danach noch 30 Tage nachzulesen.
- „Hochzeit eintragen“ mit nur einem Namen gilt als „verheiratet, Näheres unbekannt“.
- **Scheidung und Tod ohne Datum** haben eigene Felder. Im Familien-Link hakt der Gast unter „Scheidung“ an, von wem, und unter „Tod“ „Verstorben“;
  bei einer neuen Hochzeit gibt es „Inzwischen geschieden“. Das Ergänzungsformular fragt eigens nach der Scheidung, wenn es nach der Hochzeit nicht fragt.
  Beim Durchsehen steht die Scheidung als eigene Angabe da. Ist unklar, welche Ehe gemeint ist, ist sie nicht vorgewählt.
- **Name nach der Hochzeit:** Bei „Hochzeit eintragen“ fragt das Formular, auch das im Familien-Link, für beide nach dem Nachnamen danach, bei schon
  eingetragenen Hochzeiten einmal eigens (nicht bei Männern, nur ohne eingetragenen Namen). Voreingestellt ist „Weiß ich
  nicht“. Beim Prüfen ist er ein eigener Vorschlag und wird zur Namensänderung mit Anlass Hochzeit und Datum der Hochzeit.
- **„Da fehlt noch jemand?“** Im selben Formular lassen sich fehlende nächste Verwandte vorschlagen (Geschwister, Kinder,
  Partner, Eltern) mit Namen, Daten, „Woher weißt du das?“ und einem vertraulichen Feld. Neue Personen sind hier nie
  vorgewählt. Die App nennt Personen, die es schon sein könnten, und lässt wählen, wohin die neue gehört.
- Ein Kind aus einer anderen Beziehung erscheint wie jedes andere Kind, ohne Zusatz.
- Gibt es nur an der Adresse bei Cloudflare, weil dort der Briefkasten läuft.

### Import und Export
- **GEDCOM-Import** (einmalig für den WinAhnen-Bestand, später auch für Ergänzungen): Vorschau mit Zahlen,
  Prüfliste der Auffälligkeiten, erst nach Bestätigung übernehmen. Details `docs/import.md`.
- **GEDCOM-Export** jederzeit (Ausstiegsweg, Weitergabe an andere Programme).
- **Foto-Import:** Ordner auswählen oder ins Fenster ziehen → Zuordnung über Dateinamen aus den
  WinAhnen-Fotoverknüpfungen → Kontrollliste „Foto → Person“ (ändern, überspringen) → Upload nach Drive.
  Ohne passenden Fotonamen fragt die App anhand des Personennamens „Ist das …?“, zugeordnet ist erst nach „Ja, zuordnen“. Einzelne Fotos auch auf der Personenseite.
  Original bleibt, zusätzlich verkleinerte Fassung (max. 1600 px) für die Anzeige. EXIF-Drehung beachten.

### Anzeige
- Bei „Groß“ und „Sehr groß“ bricht um, was nicht nebeneinander passt; keine Seite ist breiter als der Schirm (ab 360 px).
- Seite „Anzeige“, auch für Gäste, gilt je Gerät: Größe Kompakt, Klein, Mittel, Normal, Groß, Sehr groß (Schrift, Knöpfe und Kästchen im Baum).
  Voreingestellt ist am Handy Kompakt (Schrift 16 px, weniger Abstand, Tippflächen mindestens 44 px), am Computer
  Mittel (17 px), am Tablet Normal (18 px). Ein Laptop mit Touchscreen und Maus gilt als Computer, spätestens
  sobald sich die Maus einmal bewegt hat. Im Menü links
  sind die Zeilen am Computer rund 32 px hoch (rund 29 px, wenn das Menü sonst zuklappen müsste), „Person suchen“ rund 36 px; bis „Mittel“ sind dort auch die Leisten über den Bäumen rund 38 px hoch, ab „Normal“ 44 px und mehr;
  Farben Hell (Voreinstellung), Warm, Wald, Alpenblau, Weinrot, Lavendel, Altes Foto, Dunkel, Nacht, Hoher Kontrast oder wie
  das Gerät, je mit kleiner Vorschau. „Altes Foto“ tönt auch Bildnisse, die gespeicherten Fotos bleiben unverändert. Gedruckt wird immer hell.
- Ist das Fenster am Computer breit, aber niedriger als 768 px, rückt alles von selbst zusammen, ohne kleinere Schrift: „Eintragen“ und
  „Weiter“ im geführten Anfang bleiben immer sichtbar, über Baum und Schaubildern steht eine Zeile, der Baum beginnt nach Möglichkeit
  ganz sichtbar, Hinweise stehen unter dem Bild oder neben den Knöpfen statt über Personen, beim Bearbeiten ist die ganze Liste
  der Abschnitte zu sehen, und ist etwas nicht in Google Drive gesichert, steht das im Menü in einer Zeile mit Knopf.
  „Zurück“, „Zuletzt besucht“ und „Zu Alois“ stehen dann in der Seitenleiste statt über der Seite, die Zoom-Knöpfe
  neben dem Baum, der Überblick im ganzen Stammbaum klein in der Ecke (nur, solange nicht alles zu sehen ist), die Kinder
  in der Familie zu zweit nebeneinander und „Heute in der Familie“ unter dem Beginn des Stammbaums.

### Ohne Internet
- Je Gerät einschaltbar („Einstellungen“, „Ohne Internet“), Voreinstellung aus. Dann öffnet die App samt Stammbaum und
  verkleinerten Fotos auch ohne Netz und lässt sich installieren. Karte und große Dokumente brauchen Internet.
- Änderungen gehen von selbst nach Google Drive, sobald das Netz zurück ist. Ist die Anmeldung inzwischen abgelaufen
  oder war die App geschlossen, genügt „Jetzt sichern“.
- Haben zwei Geräte geändert, führt die App beides zusammen, auch bei derselben Person. Nur bei derselben Angabe zeigt
  sie beide Fassungen und fragt.

### Fotos und Dokumente aufnehmen
- „Foto aufnehmen“ bei Fotos, Dokumenten und im Ergänzungslink: am Handy und Tablet mit der Kamera-App, am Computer in
  einem Fenster mit dem Bild der Webcam (Auslösen, „Noch einmal“, Übernehmen). Nach dem Schließen ist sie aus.

### Vulgoname (Hofname)
- Eigenes Feld beim Bearbeiten, ordnet die Person einem Hof zu; bei einem unbekannten Namen steht darunter „Legt einen neuen Hof an“. Überall, wo der Name steht, folgt er dem Nachnamen: „Anna Muster vlg. Hofbauer“. Die Suche findet beides.
- „Alle Personen“ lässt sich auf einen Hof einschränken; von der Personenseite führt „alle 7 Personen“ dorthin.
- Hofnamen im Nachnamen („vlg.“, „vulgo“) übernimmt die App beim Umstellen und beim Einlesen von selbst. Steht dahinter noch anderes
  (Zahl, Beistrich, „geb.“), bleibt der Name unverändert. Die Startseite weist einmal darauf hin; die Liste zeigt jede Änderung, jede ist
  einzeln zurücknehmbar. Notizen bleiben unberührt.

### Höfe
- „Höfe“ unter „Entdecken“: je Hof ein Band über die Zeit, verbundene Höfe untereinander, Farbe je Familie (drei, die übrigen neutral).
  Pfeile zeigen, wer von einem Hof auf den anderen kam (am Handy nur auf der Seite des Hofs, „Verbunden mit“).
- Seite je Hof: „Wer hatte den Hof?“ mit Jahren, Art der Übernahme, Quelle; dazu Lage, Art, Besitz, Geschichte und Notizen, Fotos.
- Aus Vulgoname, Verwandtschaft, Heirats- und Sterbejahren schließt die App auf die Hofgeschichte. Geschätztes ist gestrichelt und nennt
  den Grund; „Stimmt so“ oder „Ändern“ macht daraus einen Eintrag, „Gehört nicht hierher“ blendet den Vorschlag aus. Lücken bleiben offen.
- Auch Leute außerhalb des Stammbaums lassen sich eintragen. Umbenennen ändert den Vulgonamen bei allen Personen vom Hof.
- Löschen kommt in den Papierkorb. Lebensgeschichten wertet die App nicht aus.
- Die Personenseite nennt den Hof („Hatte den Hof Lindenhof, 1928 – 1960, von den Eltern übernommen“), Geschätztes mit „vermutlich“. Geändert wird nur auf der
  Seite des Hofs.
- Bei der Person: Beruf mit „von“ und „bis“, „Vermögen“ als freier Text.
- Gäste sehen weder Höfe noch Vermögen. Die Datei für andere Programme enthält die Höfe nicht, die Sicherung schon.

### Namensänderungen
- Beim Bearbeiten im Abschnitt „Name“ unter dem Geburtsnamen: neuer Nachname, Anlass (Hochzeit, Scheidung, Adoption, amtliche
  Änderung, andere Schreibweise oder nicht bekannt), Datum; mehrere möglich. „Weitere Namen“ bleibt für alles Freie.
- Bei jeder Hochzeit, neu oder schon eingetragen, steht im Fenster „Partnerschaft“ und unter „Leben“ für beide „Wie hieß … danach?“: wie bisher,
  Name des anderen, Doppelname, nicht bekannt oder ein anderer Name zum Eintippen. Vorausgewählt ist nur, was schon eingetragen ist; dort lässt es
  sich auch ändern. „Wie bisher“ und „Nicht bekannt“ werden nicht gespeichert, nehmen einen eingetragenen Namen aber weg.
- Ändert sich das Datum der Hochzeit, zieht das Datum beim Namen mit, außer dort steht ein eigenes. Wird die Heirat entfernt, fragt die App, ob
  auch der Name danach wegsoll; angehakt ist das nicht.
- Bei mehreren Ehen ordnet die App den Namen über Datum oder Nachnamen des Partners zu. Ist das nicht eindeutig, zeigt sie ihn bei keiner an.
- Beim Anlass „Hochzeit“ steht immer das Suchfeld „Hochzeit mit wem?“: zuerst alle eingetragenen Partner, bei eingetragener Hochzeit mit Datum,
  beim Tippen alle im Stammbaum. Vorausgewählt wird nur
  bei einem neuen Eintrag und genau einem Partner, nicht bei „Nicht verheiratet“. Fehlt bei einem neuen Eintrag die Antwort, fragt die App beim Speichern nach.
  - Fehlt die Hochzeit, wird sie mit demselben Datum eingetragen. Steht sie schon da, kommt ihr Datum zum Namen; fehlt ihr das Datum, bekommt sie das vom Namen.
  - Wer aus dem Stammbaum gewählt wird und noch kein Partner ist, kommt beim Speichern als Partner samt Hochzeit dazu.
  - „… neu hinzufügen“ öffnet nach dem Speichern „Partner/in hinzufügen“, mit getipptem Namen, „Ja“ und Datum schon ausgefüllt. „Weiß ich nicht“ trägt nur den Namen ein.
  - Getipptes ohne Auswahl wird nicht still verworfen: Die App bittet beim Speichern, jemanden aus der Liste zu wählen.
  - Gespeichert wird die Antwort nicht eigens; ältere Namen ohne erkennbare Hochzeit stehen als „Nicht zugeordnet“ da.
- Personenseite und Familienbuch zeigen „Anna Beispiel, geb. Muster“ und alle Namen der Reihe nach. Im Baum bleibt der
  Name im Stammbaum groß; Suche und Listen kennen auch die späteren Namen.
- Der Familien-Link zeigt von Lebenden nur den heutigen Namen, ohne Anlass und Datum; ebenso ohne beides, wenn jemand
  Verstorbener mit jemandem Lebenden verbunden war.

### Bedienung aufzeichnen und Verbesserungen vorschlagen
- Von Anfang an ein, aber nur im eigenen Stammbaum mit Google Drive; nie bei eingeladenen Bearbeitern, Gästen oder im
  Beispiel. Ein Hinweis steht auf jeder Seite, bis man „Verstanden“ oder „Ausschalten“ tippt; Schalter in den „Einstellungen“.
- Aufgezeichnet: Seiten, Knöpfe samt Stelle und Bereich, Doppelklicks (auch abgefangene), Felder (Dauer, Anzahl der Eingaben und Löschungen, ob leer oder
  geändert), Mausbewegung höchstens zweimal je Sekunde, Pausen ab 5 Sekunden und worauf die Maus dabei zeigte, Rollen, was im Bild und was darunter war,
  Fenster, Sondertasten, begonnene und abgebrochene Abläufe, Schritte im geführten Anfang, vergebliches Tippen, Suchen ohne Treffer, Meldungen, Hänger, Gerät.
- Nie aufgezeichnet: Namen, Eingetipptes, Texte, Fotos, Kennungen aus der Adresse. Namen von Knöpfen, Feldern und Meldungen kommen nur aus festen Listen
  im Code (`src/model/knoepfe.ts`, `src/model/beschriftungen.ts`); Unbekanntes heißt „anderer Knopf“. Dieselbe Person erscheint nur als laufende Nummer seit dem Öffnen.
- Der Hinweis nennt die Mausbewegung; wer die erste Fassung schon weggetippt hatte, sieht ihn einmal neu.
- „Verbesserung vorschlagen“: am Computer als Glühbirne neben „Einstellungen“, am Handy unter „Mehr“ ganz unten; mitgeschickt wird die Seite davor.
  Ohne Verbindung bleibt der Vorschlag liegen und geht später von selbst hinaus.
- „Auswertung“ (in den „Einstellungen“) mit dem Code des Briefkastens: je Gerät Version (aktuell/veraltet) und zuletzt offen, Vorschläge, Abläufe, wo es hakt, Schritt für Schritt je Tag,
  „Für die Analyse herunterladen“ speichert alles Aufgezeichnete der Auswahl als kompakte Datei mit Lesehilfe, die kurze Übersicht ist als Text kopierbar. „Alles löschen“ entfernt nach einer Rückfrage Aufzeichnungen und Vorschläge aller Geräte endgültig, einzelne Vorschläge
  gehen mit „Erledigt, löschen“ weg. Oben lässt sich ein einzelner Stammbaum auswählen; die Auswahl gilt für alles darunter, auch für Vorschläge, Kopieren
  und Löschen. Namen vergibt der Verwalter selbst, sie bleiben auf seinem Gerät. Nicht Zuordenbares steht unter „Früher“. Ergänzungen und Leseaufträge bleiben unberührt, aufgezeichnet wird weiter.

### Bei FamilySearch suchen
- Auf der Personenseite Verstorbener, nicht für Gäste: öffnet die Suche von FamilySearch in einem neuen Fenster, vorausgefüllt mit
  erstem Vornamen, Geburtsnamen (ohne Vulgonamen), einem Zeitraum um das Geburtsjahr (sonst Sterbejahr) und „Kärnten, Österreich“ als
  beliebigem Ort. Unscharfe Daten suchen weiter. Dort lässt sich alles ändern.
- Häkchen „Eltern und Ehepartner mitsuchen“, voreingestellt aus, gemerkt je Gerät: schickt auch Vater, Mutter und den ersten Ehepartner mit,
  damit bei häufigen Namen weniger Treffer mit anderen Eltern kommen. Wer noch leben könnte, wird nie mitgeschickt; ist sonst niemand
  eingetragen, fehlt das Häkchen.
- Ohne Anmeldung zeigt FamilySearch nur einen kleinen Teil der Treffer oder gar keine; das steht unter dem Knopf.
- Die App bekommt nichts zurück und übernimmt nichts. Früher gemerkte Links zu WikiTree bleiben in der vertraulichen Notiz.

### Funde aus der Recherche
- „Ergänzungen“ → „Funde ansehen“: eine Datei mit Funden einlesen und einzeln durchsehen. Nur für den Eigentümer, mit Google
  verbunden. Gesucht wird außerhalb der App.
- Die Übersicht zählt neue Vorfahren und Angaben zu schon Eingetragenen getrennt und sagt, wie viel entschieden ist. Zuerst stehen zehn
  Personen da, der Rest kommt auf Knopfdruck.
- **„Abweichung“** steht bei Personen, bei denen die Quelle dem Stammbaum widerspricht; sie kommen zuerst. Bloß genauere Angaben zählen nicht.
  Je Person steht, wie viel es gibt („10 neue Vorfahren und 1 Angabe“), nach der ersten Entscheidung „noch 7 von 10“. Wie sicher ein Fund
  ist, steht in der Liste nur, wenn er nicht sicher ist.
- Jede Karte sagt oben, was sie ist: „Neue Person“, „Ergänzung“ (füllt eine Lücke), „Abweichung“ (widerspricht dem Stammbaum) oder „Hinweis“
  (nur zum Ansehen), daneben „Fund sicher“, „Fund wahrscheinlich“ oder „Fund unsicher“.
- Je Fund eine Karte: wer es ist, wo er im Stammbaum stünde (kleine Skizze), was eingetragen würde, was passt und was abweicht,
  Quelle mit Link, eingestuft als sicher, wahrscheinlich oder unsicher.
- **Bild aus dem Kirchenbuch:** Liegt eines dabei, steht unter der Quelle eine Vorschau. „Eintrag mit Abschrift ansehen“ zeigt ihn groß mit
  nummerierten Feldern, dem Widerspruch zum Stammbaum, heutigem Deutsch und der Abschrift; ein Tipp auf eine Zeile holt die Stelle heran.
  Unsicher Gelesenes trägt [?]. Bearbeiter und Gäste sehen die Bilder nie, beim Übernehmen kommen sie nicht in den Stammbaum.
- **Text aus dem Kirchenbuch:** Beim Übernehmen kommt der Text in heutigem Deutsch in die Lebensgeschichte, davor der Titel der Quelle.
  Und zwar zu der Person, von der er handelt: der Taufeintrag des Sohnes zum Sohn, auch wenn daraus der Vater übernommen wird; der
  Hochzeitseintrag zu beiden Brautleuten. Die Zeile nennt die Person, ist angehakt und abwählbar; steht der Text dort schon, fehlt sie.
  Handelt er von jemand anderem (Hochzeit einer Schwester), bleibt er beim Bild. Lädt er gerade nicht, wird nichts übernommen.
- **„Übernehmen“, „Später“ oder „Verwerfen“.** Vorher kommt nichts in den Stammbaum. Vorgewählt ist nur, was eine Lücke füllt; sonst steht
  der bisherige Wert daneben. Verworfenes kommt nicht wieder, lässt sich aber noch einmal vorlegen.
- **Links gesammelt:** Kommt zu jemandem im Stammbaum nur ein Link zum Kirchenbuch dazu, steht oben „… Links zum Kirchenbuch“ mit
  „Alle Links übernehmen“; „Links ansehen“ zeigt, welche. „Rückgängig“ nimmt alle zurück, danach stehen sie wieder zur Wahl. Nicht dabei, sondern
  einzeln: alles mit weiteren Angaben, mit einem Widerspruch, nicht sicher Eingestuftes und Personen, die nicht eindeutig feststehen.
- Ganze Ketten: Die Eltern eines Gefundenen kommen erst dran, wenn er übernommen ist, und entfallen, wenn er verworfen wird.
- Ist nicht eindeutig, wer im Stammbaum gemeint ist, fragt die App. Mögliche Doppelte nennt sie; ist ein Vater oder eine Mutter schon
  eingetragen, kommt kein zweiter dazu.
- Von WikiTree nur Hinweise mit Link. Wer noch leben könnte, wird nicht angenommen.
- **An der Lücke:** Fehlt ein Elternteil und gibt es einen Fund dazu, steht genau dort ein gestricheltes Feld („Mögliche Mutter“, Name,
  Jahre, wie sicher, „Prüfen“): im Baum, unter „Familie“, auf der Personenseite und in den Details neben dem ganzen Stammbaum. „Prüfen“
  öffnet dieselbe Karte in einem Fenster, dazu „Andere Person eintragen“; „Übernehmen“, „Später“ und „Verwerfen“ bleiben beim Rollen unten stehen. Nach dem Übernehmen kommen die Eltern des Neuen an die Reihe.
- „Später“ und „Verwerfen“ machen die Stelle wieder frei; Zurückgestelltes bleibt in der Liste. Im Baum enden Zweige mit Vorschlägen
  am Bildrand mit „mögliche Vorfahren“ zum Aufklappen. Gedruckt bleibt das Feld leer. Gäste und Bearbeiter sehen keine Vorschläge.

### Sicherung
- Beim Start prüfen: letzte Sicherung älter als 7 Tage → neue Sicherung (`Sicherungen/` in Drive, GEDCOM +
  JSON, die letzten 12 behalten). Zusätzlich „Jetzt sichern“ und „Sicherung wiederherstellen“.
- Muss zwischen zwei ganzen Fassungen gewählt werden, kommt die nicht gewählte vorher zu den Sicherungen.
- **Sicherung auf diesem Gerät:** „Alles herunterladen“ packt Stammbaum (GEDCOM und JSON), Fotos und Dokumente in eine
  ZIP-Datei und nennt, was fehlt. Alle 30 Tage erinnert die Startseite daran, je Gerät abschaltbar.
- **„Sicherung zurückspielen“** („Einstellungen“ und Willkommensseite) liest diese ZIP-Datei wieder ein: Stammbaum, Verlauf, Fotos und
  Dokumente, auch in ein anderes Google-Konto. Zuerst eine Vorschau samt fehlender Dateien, dann die Rückfrage; mit Google
  verbunden wird der jetzige Stand vorher gesichert. Nicht dabei sind Bilder aus dem Papierkorb, Prüfliste, Bearbeiter,
  Familien-Links und offene Ergänzungen.
- Drive-Versionsverlauf ist eine zusätzliche, keine alleinige Sicherung.

### Gemeinsam bearbeiten
- „Teilen und mitarbeiten“ → „Bearbeiter einladen“: Der Eigentümer gibt die E-Mail-Adresse eines Google-Kontos ein und verschickt danach
  den Link. Eingeladene sehen und ändern alles. „Ausladen“ sperrt weitere Änderungen.
- Eingeladene öffnen den Link, melden sich an und wählen die angezeigten 9 Dateien einmal in der Dateiauswahl von Google.
- Auf einem Gerät liegen der eigene und ein geteilter Stammbaum getrennt nebeneinander, gewechselt wird in den „Einstellungen“.
- Einlesen, Sicherungen, Familien-Link, Ergänzungen und Einladen bleiben dem Eigentümer vorbehalten.
- Fotos in voller Größe legt die App beim Bearbeiter in dessen eigenes Drive. PDF und Ton gehen dort nur bis 2 MB.
- **„Von diesem Gerät entfernen“** löscht den geöffneten Stammbaum aus dem Browser, aber nur, wenn alles davon in
  Google Drive liegt.
- Änderungsverlauf („Einstellungen“, je Person auf der Personenseite): wer hat wann was geändert, mit altem und neuem Wert.
  „Zurück zu diesem Stand“ nimmt alles Spätere zurück; auch das steht im Verlauf und ist umkehrbar. Seither
  Hinzugefügtes kommt in den Papierkorb.

## Bewusst nicht enthalten
Aufnehmen von Ton in der App (Dateien ablegen geht), Rezepte, Quellenverwaltung, DNA, Forschungsaufgaben, Abgleich mit Online-Datenbanken,
Kommentare/Anfragen, Benutzerkonten außerhalb von Google.
