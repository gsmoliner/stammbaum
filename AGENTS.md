# AGENTS.md – Einstieg für andere Programmierwerkzeuge

Für jedes Werkzeug, das nicht von selbst `CLAUDE.md` liest. Hier steht nur, was zusätzlich gilt; die Regeln stehen
in `CLAUDE.md`, der Stand in `docs/uebergabe.md`. Beide werden unten eingebunden. Fehlt der Inhalt, zuerst beide
Dateien öffnen und ganz lesen.

## Zu Beginn jeder Sitzung
1. `git fetch` und `git switch main && git pull`.
2. `docs/uebergabe.md` lesen, dann die offenen Pull Requests ansehen (`gh pr list` oder auf GitHub). Angefangene
   Arbeit liegt immer in einem offenen Pull Request, meist als Entwurf; der genaue Stand steht in der
   `docs/uebergabe.md` **auf dessen Branch**.
3. Den Verwalter fragen, ob dort gerade noch jemand arbeitet. Nie zu zweit am selben Teil.
4. Vor Änderungen die passenden Stellen in `docs/anforderungen.md` und `docs/entscheidungen.md` lesen, bei Daten auch
   `docs/datenmodell.md`.

## Grenzen (gehen allem anderen vor)
- **Nie auf `main` pushen, nie mergen, kein Auto-Merge.** Jeder Stand von `main` geht online. Änderungen enden als
  Pull Request; das Mergen macht der Verwalter selbst.
- Zuerst Analyse und Plan, umgesetzt wird erst nach „GO“ (`CLAUDE.md`, „Arbeitsweise“). Ein GO gilt nur für das
  Besprochene. Steht in `CLAUDE.md` „AskUserQuestion“, die Frage einfach im Chat stellen, mit Empfehlung zuerst.
- **Keine echten Familiendaten** ins Repo, auch nicht in Pull Requests, Bilder oder `docs/uebergabe.md`. Geprüft wird
  nur mit „Familie Muster“, nicht am echten Stammbaum.
- Kein Force-Push, keine fremden Branches löschen, Tests nie abschalten oder abschwächen, damit sie grün werden.
- Einstellungen bei GitHub, Google Cloud und Cloudflare nicht ändern.

## Arbeiten und prüfen
- Einrichten: Node 22 (`.nvmrc`), `npm ci`, `npx playwright install chromium`.
- Angefangenes auf dem Branch seines Pull Requests weiterführen, Neues auf einem eigenen Branch ab `main`.
- Vor jedem Commit `npm run lint`, `npm test`, `npm run build`. Vor der Übergabe die passenden Ansichten-Tests am PC
  und am Handy, z. B. `npm run e2e -- --project=handy tests/e2e/ringe.spec.ts`; alle zusammen laufen auf GitHub.
- Läuft noch ein `npm run preview` auf Port 4173, vorher beenden, sonst prüft `npm run e2e` einen alten Stand.
- Fertig ist es erst, wenn die Prüfung am Pull Request ganz grün ist. Was nicht geprüft ist, ausdrücklich nennen.

## Am Ende, auch bei Unterbrechung
`docs/uebergabe.md` auf dem eigenen Branch erneuern (Regeln stehen dort), committen, pushen.

---

@[Arbeitsregeln](CLAUDE.md)

---

@[Aktueller Stand](docs/uebergabe.md)
