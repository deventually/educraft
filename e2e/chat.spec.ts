import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers";
import { storageStateOf } from "./users";

/** Opens a chat tool past its one-time setup card. */
async function openChat(page: Page) {
  await page.goto("/tools/mentorai");
  await page.getByRole("textbox", { name: /Vakgebied|Subject/ }).fill("Programmeren");
  await page.getByRole("textbox", { name: /achtergrond|background/ }).fill("Eerstejaars");
  await page.getByRole("textbox", { name: /vandaag leren|learn today/ }).fill("Recursie");
  await page.getByRole("button", { name: /Doorgaan|Continue/ }).click();
  return page.getByRole("textbox", { name: /Jouw bericht|Your message/ });
}

/** The chat (Helder, stuk 5): the message box stays at the bottom, the turns scroll above it. */
test.describe(() => {
  test.use({ storageState: storageStateOf("teacher") });

  test("on a wide screen the message box is in view and the conversation scrolls in its card", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const box = await openChat(page);
    await expect(box).toBeInViewport({ ratio: 1 });
    const log = page.getByRole("log");
    expect(await log.evaluate((el) => getComputedStyle(el).overflowY)).toBe("auto");
    await expectNoAxeViolations(page);
  });

  test("at 320px nothing scrolls sideways and the message box fits", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const box = await openChat(page);
    await box.focus();
    await expect(box).toBeInViewport({ ratio: 1 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
