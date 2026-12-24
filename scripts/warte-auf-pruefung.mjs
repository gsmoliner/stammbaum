// Cloudflare baut jeden Stand von `main` sofort, unabhängig von der Prüfung bei GitHub. Der Bau wartet deshalb hier,
// bis die Prüfung diesen Stand mit der Marke `geprueft` versehen hat. Kommt sie nicht, bricht er ab, und die Adresse
// zeigt weiter die vorige Version. Überall sonst (GitHub, eigener Rechner, Vorschau) geschieht nichts.
import { execFile } from "node:child_process";
import { setTimeout as warte } from "node:timers/promises";
import { promisify } from "node:util";

const { CF_PAGES, CF_PAGES_BRANCH, CF_PAGES_COMMIT_SHA: stand, PRUEFUNG_QUELLE = "https://github.com/gsmoliner/stammbaum.git" } = process.env;
/** Cloudflare beendet einen Bau nach 20 Minuten; der eigentliche Bau braucht davon etwa eine. */
const HOECHSTENS = Number(process.env.PRUEFUNG_WARTEN ?? 17 * 60_000);
const ABSTAND = Math.min(10_000, HOECHSTENS);

/** @returns {Promise<Map<string, string> | undefined>} `undefined`, wenn GitHub gerade nicht antwortet */
async function marken() {
  try {
    const { stdout } = await promisify(execFile)("git", ["ls-remote", PRUEFUNG_QUELLE, "refs/heads/main", "refs/tags/geprueft"], { timeout: 30_000 });
    return new Map(stdout.trim().split("\n").map((zeile) => /** @type {[string, string]} */ (zeile.split("\t").reverse())));
  } catch {
    return undefined;
  }
}

if (CF_PAGES && CF_PAGES_BRANCH === "main") {
  if (!stand) throw new Error("CF_PAGES_COMMIT_SHA fehlt, ohne sie lässt sich die Prüfung nicht zuordnen.");
  const ende = Date.now() + HOECHSTENS;
  console.log(`Warte auf die fertige Prüfung von ${stand} …`);
  for (;;) {
    const da = await marken();
    if (da?.get("refs/tags/geprueft") === stand) break;
    if (da?.has("refs/heads/main") && da.get("refs/heads/main") !== stand) {
      console.error("Inzwischen gibt es einen neueren Stand. Dieser geht nicht online.");
      process.exit(1);
    }
    if (Date.now() >= ende) {
      console.error("Die Prüfung ist nicht rechtzeitig fertig geworden oder fehlgeschlagen. Dieser Stand geht nicht online.");
      process.exit(1);
    }
    await warte(ABSTAND);
  }
  console.log("Geprüft, der Bau beginnt.");
}
