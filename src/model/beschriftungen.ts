/**
 * Feste Beschriftungen von Feldern, Bereichen und Meldungen, als Ergänzung zu den Knöpfen in src/model/knoepfe.ts. Auch
 * hier gilt: Ins Nutzungsprotokoll kommt nur, was wörtlich im Code steht. Neue Felder und Fenster hier ergänzen.
 */
export const BESCHRIFTUNGEN: ReadonlySet<string> = new Set([
  // Felder
  "Vorname", "Nachname", "Nachname bei Geburt", "Nachname bei der Geburt", "Geschlecht", "Geburtsdatum", "Geburtsort", "Sterbedatum", "Sterbeort", "Datum", "Ort",
  "Datum der Hochzeit", "Ort der Hochzeit", "Datum der Scheidung", "Ort der Scheidung", "Datum des Begräbnisses", "Ort des Begräbnisses", "Geschieden von", "Beruf", "Religion", "Hobby", "Ausbildung", "Vulgoname (Hofname)", "Vulgoname (Hof)", "Vermögen", "Vertrauliche Notiz",
  "Notiz zur Familie", "Neuer Nachname", "Rufname", "Paten", "Todesursache", "Beruf von", "Beruf bis", "Anlass", "Hochzeit mit wem?", "Link", "Bezeichnung", "Titel", "Art", "Weitere Namen", "Von", "Bis", "Hofname", "Lage", "Besitz", "Quelle", "Woher", "Umfang", "Generationen",
  "Geschichte und Notizen", "Wie übernommen?", "Wie sicher?", "Kurzer Hinweis", "Aufgenommen", "Dein Name", "Woher weißt du das?", "Woher weißt du das? (freiwillig)", "Vertraulich dazu",
  "Verstorben", "Inzwischen geschieden", "Geschieden von (Vorname)", "Geschieden von (Nachname)", "Sind oder waren die beiden verheiratet?", "Dein Nachname danach", "Dein Nachname nach der Hochzeit", "Wie soll der Stammbaum heißen?", "Name des Stammbaums",
  "Zu wem gehört die neue Person?", "Wer kommt dazu?", "Wer sind die Eltern?", "Wer ist der Vater dazu?", "Wer ist die Mutter dazu?", "Der andere Elternteil ist", "Zweiter Elternteil fehlt", "Name suchen", "Eintragen als", "Verhältnis zum Kind", "Anderer Elternteil", "Jemand anderer", "Vorname der Mutter", "Nachname der Mutter", "Vorname des Vaters", "Nachname des Vaters", "Vorname des anderen Elternteils", "Nachname des anderen Elternteils", "Schon eingetragenes Paar", "Getrennt", "Was könnte einfacher oder besser sein?", "Code des Briefkastens",
  "Neue Frage", "Datei", "Fotos auswählen", "Zeitraum", "Aufteilung", "Papier", "Schrift", "Alter", "Gerät", "Wer steht im Baum?", "Bei wem soll der Stammbaum beginnen?",
  "Gäste dürfen es im Familien-Link sehen", "Gäste mit dem Familien-Link sehen diese Person", "Gäste können Ergänzungen vorschlagen", "Auf diesem Gerät merken", "Auf diesem Gerät ohne Internet öffnen",
  "Auf diesem Gerät alle 30 Tage erinnern", "Bedienung wird aufgezeichnet", "Bedienung wird nicht aufgezeichnet", "Datei mit den Funden", "Link zur Seite im Kirchenbuch (freiwillig)",
  "Nach welchem Ort soll gesucht werden?", "Welcher Name ist falsch geschrieben?", "Richtig heißt es", "E-Mail-Adresse des Google-Kontos", "Wer ist das?", "Wer ist zu sehen?", "Zu wem gehört es?",
  // Bereiche und Fenster
  "Hauptmenü", "Weg", "Schritte", "Ansicht", "Darstellung", "Lebensweg", "Wen trägst du ein?", "Wer bist du?", "Dein Stammbaum wächst", "Hier beginnt dein Stammbaum", "Willkommen",
  "Hinweis zur Nutzung", "Vorschläge", "Gefundene Personen", "Wer hatte den Hof", "Am Hof", "Weitere Eltern", "Weitere Eltern: Vater hinzufügen", "Weitere Eltern: Mutter hinzufügen", "Schon als Elternteil eingetragen", "Heute in der Familie", "In den nächsten Tagen", "Lebt oder verstorben?", "Schon im Stammbaum?", "Angaben zum Tod entfernen?", "Dokument löschen?", "Foto löschen?",
  "Alles löschen?", "Briefkasten verbinden", "Was soll gelten?", "Bitte prüfen", "Da fehlt noch jemand?", "Orte zuordnen", "Prüfliste", "Auswertung", "Bedienung aufzeichnen", "Fortschritt",
 "Hast du Partner und Kinder?", "Wer sind deine Eltern?", "Hast du Geschwister?", "Wer sind deine Großeltern?", "Das bist du",
  "Stammbaum, mit der Maus oder dem Finger verschiebbar", "Ganzer Stammbaum, mit der Maus oder dem Finger verschiebbar",
  // Meldungen
  "Person ohne Namen", "Ohne Namen lässt sich die Person nicht speichern.", "Bitte wähle noch, wer der andere Elternteil ist.", "Bitte zumindest einen Vornamen oder Nachnamen eingeben.", "Bitte den neuen Namen eingeben oder die Zeile entfernen.", "Bitte eine Person wählen oder einen Namen eingeben.", "Bitte einen Hofnamen eingeben.",
  "Bitte bei jedem Eintrag die ganze Internetadresse einfügen, zum Beispiel https://data.matricula-online.eu/…, oder ihn entfernen.", "Bitte gib die ganze E-Mail-Adresse ein.", "Bitte wähle noch, wer das ist.", "Bitte wähle noch das Verhältnis zum Kind.", "Bitte wähle noch, wer der Vater dazu ist.", "Bitte wähle noch, wer die Mutter dazu ist.",
  "Das hat nicht geklappt. Bitte versuche es noch einmal.", "Das hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.", "Das ist kein Bild, das die App lesen kann.",
  "Der Link sieht nicht wie eine Internetadresse aus. Du kannst das Feld auch leer lassen.", "Google Drive ist gerade nicht erreichbar. Bitte versuche es noch einmal.", "In dieser Datei stehen keine Personen.",
  // Knöpfe, die bisher fehlten
  "Großeltern", "Partner und Kinder", "Eltern und Geschwister", "Seite des Vaters", "Seite der Mutter", "Person ausnehmen", "Nur eine Familie", "Eltern und Kinder vertauscht", "Unklare Daten", "Ohne Verbindung zur Familie", "Seite neu laden", "Neu laden", "Kopiert", "Datenschutz", "Bei mir ausblenden", "Stiefeltern usw.", "Zu den Ergänzungen", "Im Bild zeigen", "Stimmt", "Stimmt nicht", "Noch einmal fragen",
  "Änderungen übernehmen", "Jetzt aktualisieren", "Bitte zuerst zuordnen", "Poster", "Zum Familien-Link", "Geschichte erzählen", "Etwas ergänzen oder berichtigen", "Trotzdem übernehmen",
  "Jetzt öffnen", "Noch etwas vorschlagen", "Für die Analyse herunterladen",
]);

/** Davor oder danach steht ein Name; ins Protokoll kommt nur der feste Teil. */
export const VORNE: readonly string[] = [
  "Großvater", "Großmutter", "Vater", "Mutter", "Kind", "Partner/in",
  "2× im Bild,", "Vater hinzufügen", "Mutter hinzufügen", "Kind hinzufügen", "Partner/in hinzufügen",
  "Eltern anzeigen", "Alle Kinder anzeigen", "Partner anzeigen", "Geschwister anzeigen", "Geschwister ausblenden", "Partner und Kinder anzeigen", "Partner und Kinder ausblenden", "Zweig zeigen", "Weitere Vorfahren", "Mögliche Vorfahren", "Möglicher Vater", "Mögliche Mutter", "Alter heute", "Schaubild wählen",
  "Details zu", "Eintrag mit Abschrift ansehen", "Text in heutigem Deutsch in die Lebensgeschichte mitnehmen", "Mehr Angaben", "Erste Person", "Zweite Person", "Zurück zu", "Zurück zum", "Zurück zur", "Zum Stammbaum von", "Verknüpfung mit", "Stimmt so", "Eintragen", "Ändern", "Neues von", "Neu von", "Antwort zu", "Bitte an", "Eintrag von", "Sicherung vom",
  "Neue Fassung von", "Geschichte von", "Kinder von", "Weitere Ehe mit", "Weitere Partnerschaft mit", "Andere Person für", "Person wählen für", "Zurück zu diesem Stand", "Zurücknehmen bei",
  "Zu wem gehört", "Wer kommt bei", "Partner von", "Partnerin von", "Sind oder waren", "Mit wem hat", "Wer sind die Eltern von", "Eltern ändern bei", "Wie hieß", "Auch den Namen nach der Hochzeit entfernen", "Nachname von", "Änderungen bei", "Weißt du etwas über", "Eltern von", "Partner und Kinder von", "Geschwister von", "Großeltern von", "Mitbau-Link für", "Familie von", "Wer war das für", "Geburt von", "Tod und Begräbnis von", "Tod von",
  "Älteste Vorfahren von", "Zeitleiste von", "Stammbaum von", "Wohnort",
];
export const HINTEN: readonly string[] = ["bearbeiten", "entfernen", "ausladen", "ansehen", "nach oben", "nach unten", "doch behalten", "wiederherstellen", "überspringen", "löschen?", "hinzugefügt", "übernehmen", "liegt woanders"];
