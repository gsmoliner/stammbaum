import { defineConfig, devices } from "@playwright/test";

const adresse = "http://localhost:4173/stammbaum/";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: adresse, locale: "de-AT" },
  // Geprüft wird der gebaute Stand, also genau das, was veröffentlicht wird.
  webServer: {
    command: "npm run build && npm run preview -- --port 4173 --strictPort",
    url: adresse,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "pc", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "handy", use: { ...devices["Pixel 7"] } },
  ],
});
