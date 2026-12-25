import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"], ["junit", { outputFile: "../reports/e2e/TEST-journey.xml" }]],
  // Serves the built page, so build it first.
  webServer: {
    command: "npm --prefix ../frontend run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173",
  },
  use: {
    baseURL: "http://localhost:4173",
    // A browser that is already on the machine, if the one Playwright fetches can't be.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
});
