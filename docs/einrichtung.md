# Einrichtung (einmalig)

Schritte für den Betreuer. Bildschirmtexte bei Google ändern sich gelegentlich – bei Abweichungen sinngemäß
vorgehen und diese Datei nachziehen.

## 1. GitHub
1. Repository `stammbaum` (privat) anlegen, diese Dateien als ersten Commit.
2. *GitHub → Settings → Billing and licensing:* Zahlungsmittel hinterlegen und unter *Budgets and alerts* für Actions ein
   Monatslimit setzen, derzeit 10 $, mit „Stop usage when budget limit is reached“. Gratis sind 12 $ im Monat, etwa 2.000
   Minuten für alle privaten Repositories zusammen ([Preise](https://docs.github.com/en/billing/reference/actions-runner-pricing)).
   Ist beides verbraucht, läuft keine Prüfung mehr und nichts Neues geht online; die App selbst läuft weiter.
3. Cloudflare → *Workers & Pages → alois-ahnenbuch → Settings → Build → Branch control:* Production branch `live`,
   Preview branch „None“. `live` schiebt GitHub nach bestandener Prüfung weiter (`.github/workflows/pages.yml`, `freigeben`).
4. Adresse der App: `https://alois-ahnenbuch.pages.dev`. Hängt dort ein Bau: in der obersten Production-Zeile
   *Retry deployment*. Zurück zu einer früheren Version: bei dieser *Rollback to this deployment*.

## 2. Google Cloud (mit dem Konto des Betreuers)
1. [console.cloud.google.com](https://console.cloud.google.com) → neues Projekt „Stammbaum“.
2. *APIs & Dienste → Bibliothek:* **Google Drive API** und **Google Picker API** aktivieren.
3. *OAuth-Zustimmungsbildschirm:*
   - Nutzertyp „Extern“, App-Name „Stammbaum“, Support- und Entwickler-E-Mail eintragen, **kein Logo**
     (ein Logo löst eine Markenprüfung aus).
   - Scope: `https://www.googleapis.com/auth/drive.file` (nicht sensibel).
   - *Branding:* Startseite `https://alois-ahnenbuch.pages.dev`, Datenschutz
     `https://alois-ahnenbuch.pages.dev/datenschutz`, autorisierte Domain `alois-ahnenbuch.pages.dev`. Nutzungsbedingungen
     sind freiwillig ([Google-Doku](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)).
   - Veröffentlichungsstatus auf **„In Produktion“** setzen. Im Status „Testen“ dürfen nur eingetragene Testnutzer
     (höchstens 100), und ihre Zustimmung läuft nach 7 Tagen ab
     ([Google-Doku](https://support.google.com/cloud/answer/15549945)). `drive.file` gilt als nicht sensibel und braucht
     nur die einfache Prüfung ([Google-Doku](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)).
4. *Anmeldedaten → OAuth-Client-ID:* Typ „Webanwendung“,
   autorisierte JavaScript-Quellen: `https://alois-ahnenbuch.pages.dev`, `https://<github-name>.github.io` und `http://localhost:5173`.
   Autorisierte Weiterleitungs-URI: `https://alois-ahnenbuch.pages.dev/api/anmeldung/zurueck` (für 2b).
5. *Anmeldedaten → API-Schlüssel* (für den Picker und den Familien-Link): einschränken auf HTTP-Referrer
   `https://alois-ahnenbuch.pages.dev/*`, `https://<github-name>.github.io/*`, `http://localhost:5173/*` und `https://docs.google.com/*`, API-Einschränkung
   „Google Picker API“ und „Google Drive API“ (Letztere, damit Gäste den Familien-Link ohne Anmeldung lesen). Ohne den dritten Eintrag meldet die Dateiauswahl „Der API-Entwicklerschlüssel ist ungültig“
   ([Google-Doku](https://developers.google.com/workspace/drive/picker/guides/web-picker)).
6. Projektnummer (*Projekteinstellungen*) notieren – der Picker braucht sie als `appId`.
7. Client-ID, API-Schlüssel und Projektnummer in `src/config.ts` eintragen (öffentlich, siehe CLAUDE.md).

## 2a. Briefkasten für Ergänzungen (Cloudflare)
Nur an der Adresse bei Cloudflare Pages, im kostenlosen Tarif. Grenzen laut
[Cloudflare-Doku](https://developers.cloudflare.com/kv/platform/limits/): 1.000 Schreibzugriffe und 100.000
Lesezugriffe am Tag, 1 GB Speicher.
1. *Workers KV → Create instance*, Name `ahnenbuch-briefkasten`.
2. *Workers & Pages → Projekt → Settings → Bindings → Add → KV namespace:* Variable `BRIEFKASTEN`, eben angelegter Speicher.
3. *Settings → Variables and Secrets → Add:* `BRIEFKASTEN_CODE`, verschlüsselt (*Encrypt*), selbst gewählt, mindestens
   20 Zeichen. Nie ins Repo oder in einen Chat.
4. Projekt neu veröffentlichen, erst dann gelten die Einstellungen.
   Die Einträge müssen für „Production“ gesetzt sein.
5. In der App unter „Ergänzungen“ oder „Familien-Link“ einmal denselben Code eingeben. Er gilt je Stammbaum, nicht je Gerät:
   Wer den Stammbaum in einem anderen Google-Konto neu anlegt, gibt ihn dort noch einmal ein. Fehlt noch etwas, sagt die App was; ebenso der Kopf
   `X-Briefkasten-Fehlt` der Adresse `/api/briefkasten` (`speicher`, `code`, `code-zu-kurz`).

## 2b. Dauerhaft angemeldet bleiben (Google und Cloudflare)
Ohne diese Schritte fragt die App wie bisher nach etwa einer Stunde wieder nach der Anmeldung.
1. Google Cloud → *Google Auth Platform → Clients* → die Webanwendung öffnen.
2. *Autorisierte Weiterleitungs-URIs → URI hinzufügen:* `https://alois-ahnenbuch.pages.dev/api/anmeldung/zurueck` → Speichern.
3. Dort unter *Clientschlüssel* („Client secrets“) einen Schlüssel anlegen und gleich kopieren. Google zeigt ihn später nicht mehr.
4. Cloudflare → *Workers & Pages → Projekt → Settings → Variables and Secrets → Add:* `GOOGLE_GEHEIMNIS`, verschlüsselt, für
   „Production“, Wert ist der Schlüssel. Nie ins Repo oder in einen Chat.
5. Projekt neu veröffentlichen. Prüfen: `/api/anmeldung` antwortet danach mit 204 statt 503.
6. An jedem Gerät einmal „Verbindung trennen“ und neu anmelden, oder warten, bis die App das nächste Mal danach fragt.
7. Solange die App bei Google auf „Testen“ steht, endet jede Anmeldung nach 7 Tagen (2., Punkt 3: veröffentlichen).

Wird der Schlüssel ersetzt, müssen sich alle einmal neu anmelden. Einzelne Zugriffe beendet jeder selbst im Google-Konto.

## 2c. Einträge aus Kirchenbüchern vorlesen (Cloudflare und Vorleser)
Setzt 2a voraus. Der Vorleser ist eine geplante Aufgabe außerhalb der App, die zweimal am Tag nachsieht.
1. Einen neuen Code mit mindestens 20 Zeichen wählen, **nicht** den des Briefkastens. Er öffnet nur die Leseaufträge.
2. Cloudflare → *Workers & Pages → Projekt → Settings → Variables and Secrets → Add:* `LESE_CODE`, verschlüsselt, für „Production“.
3. Projekt neu veröffentlichen. Prüfen: `/api/lesen` antwortet danach mit 401 statt 503; der Kopf `X-Lesen-Fehlt` nennt, was fehlt
   (`speicher`, `code`, `lese-code`, `lese-code-zu-kurz`, `lese-code-gleich`).
4. Denselben Code beim Vorleser als geheimen Zugang für `alois-ahnenbuch.pages.dev` hinterlegen (Kopf `Authorization`, davor `Bearer`).
   Nie ins Repo oder in einen Chat.

## 3. Erster Start beim Hauptnutzer
1. App-Link am PC öffnen, mit **seinem** Google-Konto anmelden, Zugriff erlauben.
2. Mit dem ersten Speichern legt die App in seinem Drive den Ordner `Stammbaum` an.
3. *Aus WinAhnen einlesen:* bereinigte GEDCOM-Datei wählen → Vorschau und Prüfliste ansehen → übernehmen.
4. *Fotos importieren:* Ordner `Ahnenfotos` wählen → Zuordnung prüfen → hochladen.
5. Lesezeichen bzw. „App installieren“ im Browser, Verknüpfung auf den Desktop.

## 4. Bearbeiter hinzufügen
1. Betreuer: Solange die App bei Google im Status „Testen“ ist, die Adresse in Google Cloud als Testnutzer eintragen.
2. Hauptnutzer: „Teilen und mitarbeiten“ → „Bearbeiter einladen“ → E-Mail-Adresse eingeben → den angezeigten Link verschicken.
3. Bearbeiter: Link öffnen → mit dem eingeladenen Google-Konto anmelden → „Dateien auswählen“ → alle 9 Dateien markieren
   → bestätigen. Das ist je Gerät einmal nötig.
