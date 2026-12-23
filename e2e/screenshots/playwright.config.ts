import { defineConfig } from "@playwright/test";
import type { ShotOptions, ShotWorkerOptions } from "./fixtures";

// Screenshots of the extension's screens, for people to look at:
// `npm run screenshots`. Nothing is compared, so it's not part of
// `npm run test:e2e` or CI.
export default defineConfig<ShotOptions, ShotWorkerOptions>({
  testMatch: "**/*.shots.ts",
  globalSetup: "../global-setup.ts",
  outputDir: "../../test-results/screenshots",
  timeout: 45_000,
  fullyParallel: true,
  workers: 2,
  reporter: [["list"]],
  projects: [
    { name: "light", use: { theme: "light", scale: 2 } },
    { name: "dark", use: { theme: "dark", scale: 2 } },
  ],
});
