import type { Page } from "@playwright/test";
import path from "node:path";
import { DarkMode } from "@/services/theme";
import { test as base } from "../fixtures";

/** Where the PNGs go: $SHOT_DIR, else screenshots/ (not committed). */
const OUT = path.resolve(process.env.SHOT_DIR ?? path.join(import.meta.dirname, "../../screenshots"));

export const POPUP = { width: 320, height: 560 };
export const CONFIG = { width: 1280, height: 800 };

export type ShotOptions = { theme: "light" | "dark" };
export type ShotWorkerOptions = { scale: number | undefined };

type ShotFixtures = ShotOptions & {
  /** Save `page` at `size` as `<name>-<theme>.png`, `-<language>` added if $SHOT_LANG is set. */
  shot: (page: Page, name: string, size: typeof POPUP) => Promise<void>;
};

/** The e2e fixtures, with the project's theme and $SHOT_LANG applied. */
export const test = base.extend<ShotFixtures>({
  theme: ["light", { option: true }],

  sw: async ({ sw, theme }, use) => {
    await sw.eval((items) => chrome.storage.local.set(items), {
      "theme.darkmode": theme === "dark" ? DarkMode.Dark : DarkMode.Light,
      ...(process.env.SHOT_LANG && { "ui.language": process.env.SHOT_LANG }),
    });
    await use(sw);
  },

  shot: async ({ theme }, use) => {
    await use(async (page, name, size) => {
      await page.setViewportSize(size);
      await page.bringToFront();
      const suffix = process.env.SHOT_LANG ? `-${process.env.SHOT_LANG}` : "";
      await page.screenshot({
        path: path.join(OUT, `${name}-${theme}${suffix}.png`),
        animations: "disabled",
      });
    });
  },
});

export { expect } from "../fixtures";
