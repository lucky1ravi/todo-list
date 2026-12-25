import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: "jsdom",
    setupFiles: "src/test/setup.ts",
    css: false,
    // One place for all test results.
    reporters: ["default", "junit"],
    outputFile: { junit: "../reports/frontend/TEST-screens.xml" },
  },
});
