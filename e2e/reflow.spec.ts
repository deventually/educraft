import { expect, test } from "@playwright/test";
import { storageStateOf } from "./users";

/**
 * Reflow (WCAG 1.4.10): at 320 CSS pixels wide the header still fits, so the menu button is
 * fully on screen and nothing scrolls sideways.
 */
for (const as of ["teacher", "admin"] as const) {
  test.describe(() => {
    test.use({ storageState: storageStateOf(as), viewport: { width: 320, height: 800 } });

    test(`/start as ${as}: no sideways scroll at 320px`, async ({ page }) => {
      await page.goto("/start");
      await page.locator("main").first().waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

/**
 * Resize text (WCAG 1.4.4) at 200%: every control in the header stays on screen, both when the
 * browser's own text size is doubled (the default font size, which also moves the breakpoints)
 * and when only the text is zoomed (the root font size, breakpoints stay put).
 */
const TEXT_200 = [
  { how: "browser text size", width: 320 },
  { how: "browser text size", width: 1280 },
  { how: "text-only zoom", width: 1280 },
] as const;

for (const as of ["teacher", "admin"] as const) {
  for (const { how, width } of TEXT_200) {
    test.describe(() => {
      test.use({ storageState: storageStateOf(as), viewport: { width, height: 800 } });

      test(`header as ${as}: on screen at 200% text (${how}, ${width}px)`, async ({ page }) => {
        if (how === "browser text size") {
          // Chrome's "font size" setting: 32px is twice the 16px default.
          const cdp = await page.context().newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } });
        }
        await page.goto("/start");
        await page.locator("main").first().waitFor();
        if (how === "text-only zoom") {
          await page.addStyleTag({ content: "html { font-size: 200%; }" });
        }
        const offscreen = await page.evaluate(() =>
          [...document.querySelectorAll("header a, header button, header summary")]
            .filter((el) => el.checkVisibility())
            .map((el) => ({ el, box: el.getBoundingClientRect() }))
            .filter(({ box }) => box.left < 0 || box.right > window.innerWidth)
            .map(
              ({ el, box }) =>
                `${el.getAttribute("aria-label") ?? el.textContent?.trim()} (${Math.round(box.right - window.innerWidth)}px)`,
            ),
        );
        expect(offscreen).toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    });
  }
}
