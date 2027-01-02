import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const pfad = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** Die Gesichtssuche ist groß, und viele brauchen sie nie: Sie kommt erst beim ersten Gebrauch aufs Gerät. */
const SPAETER = /\/(gesichtswerker|face-api|face_landmark|tiny_face)/;

/** Schreibt sw.js mit der Liste aller Dateien, die die App ohne Internet braucht. */
function offline(): Plugin {
  return {
    name: "offline",
    apply: "build",
    generateBundle(_, bundle) {
      // Eigene Seiten öffnen nur mit Internet; Cloudflare leitet sie außerdem auf eine Adresse ohne Endung um.
      // `_headers` liest nur Cloudflare und liefert es nicht aus.
      const statisch = readdirSync(pfad("public")).filter((d) => !d.endsWith(".html") && d !== "_headers");
      // Schriftzeichen, die hier niemand braucht, holt der Browser bei Bedarf aus dem Netz.
      const gebaut = Object.keys(bundle).filter((d) => d.startsWith("assets/") && !/-(greek|cyrillic|vietnamese)/.test(d));
      const fassung = createHash("sha256").update(gebaut.join());
      for (const d of [...statisch.map((s) => `public/${s}`), "index.html", "offline/sw.js"]) fassung.update(readFileSync(pfad(d)));
      const spaeter = gebaut.filter((d) => SPAETER.test(d));
      // Fehlt eine, hieße sie jetzt anders und läge still wieder bei allen auf dem Gerät.
      if (spaeter.length !== 4) this.error(`Gesichtssuche: 4 Dateien erwartet, gefunden: ${spaeter.join(", ")}`);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: readFileSync(pfad("offline/sw.js"), "utf8")
          .replace("__DATEIEN__", JSON.stringify(["./", ...statisch, ...gebaut.filter((d) => !SPAETER.test(d))]))
          .replace("__SPAETER__", JSON.stringify(spaeter))
          .replace("__FASSUNG__", JSON.stringify(fassung.digest("hex").slice(0, 12))),
      });
    },
  };
}

/** Die Kopfzeilen von Cloudflare auch in der Vorschau, die nur meldenden Regeln dort durchgesetzt: So fällt ein Verstoß in den Tests auf. */
const kopfzeilen = Object.fromEntries(
  readFileSync(pfad("public/_headers"), "utf8")
    .split("\n")
    .flatMap((zeile) => {
      const [, name, wert] = /^ {2}([\w-]+): (.+)$/.exec(zeile) ?? [];
      return name && wert ? [[name.replace("-Report-Only", ""), wert]] : [];
    }),
);

export default defineConfig({
  // Cloudflare Pages (setzt CF_PAGES) liefert die App direkt unter der Adresse aus. Die Tests prüfen sie in einem
  // Unterordner, damit kein Pfad fest auf „/“ steht.
  base: process.env.CF_PAGES ? "/" : "/stammbaum/",
  plugins: [react(), tailwindcss(), offline()],
  // Der Hintergrund der Gesichtssuche ist ein Modul wie der Rest der App.
  worker: { format: "es" },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  preview: { headers: kopfzeilen },
  test: {
    environment: "jsdom",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/unit/setup.ts"],
  },
});
