import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const pfad = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** Schreibt sw.js mit der Liste aller Dateien, die die App ohne Internet braucht. */
function offline(): Plugin {
  return {
    name: "offline",
    apply: "build",
    generateBundle(_, bundle) {
      // Eigene Seiten öffnen nur mit Internet; Cloudflare leitet sie außerdem auf eine Adresse ohne Endung um.
      const statisch = readdirSync(pfad("public")).filter((d) => !d.endsWith(".html"));
      // Schriftzeichen, die hier niemand braucht, holt der Browser bei Bedarf aus dem Netz.
      const gebaut = Object.keys(bundle).filter((d) => d.startsWith("assets/") && !/-(greek|cyrillic|vietnamese)/.test(d));
      const fassung = createHash("sha256").update(gebaut.join());
      for (const d of [...statisch.map((s) => `public/${s}`), "index.html", "offline/sw.js"]) fassung.update(readFileSync(pfad(d)));
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: readFileSync(pfad("offline/sw.js"), "utf8")
          .replace("__DATEIEN__", JSON.stringify(["./", ...statisch, ...gebaut]))
          .replace("__FASSUNG__", JSON.stringify(fassung.digest("hex").slice(0, 12))),
      });
    },
  };
}

export default defineConfig({
  // GitHub Pages liefert die App unter dem Repo-Namen aus, Cloudflare Pages (setzt CF_PAGES) direkt unter der Adresse.
  base: process.env.CF_PAGES ? "/" : "/stammbaum/",
  plugins: [react(), tailwindcss(), offline()],
  // Der Hintergrund der Gesichtssuche ist ein Modul wie der Rest der App.
  worker: { format: "es" },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/unit/setup.ts"],
  },
});
