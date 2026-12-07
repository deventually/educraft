import { expect, test } from "@playwright/test";
import { storageStateOf } from "./users";

// The shell scrolls its own region (not the window), so a tool you are sent to used to open at
// the old scroll position. A new page now opens at the top; Back brings the old position back.

test.use({ storageState: storageStateOf("teacher") });

test("a tool you are sent to opens at the top, and Back returns to where you were", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/tools");
  const region = page.locator("main#top").locator("xpath=..");
  const top = () => region.evaluate((el) => el.scrollTop);

  // Scroll down to the last tool link, far below the fold, and follow it.
  const link = page.locator('main a[href^="/tools/"]').last();
  await link.scrollIntoViewIfNeeded();
  const before = await top();
  expect(before).toBeGreaterThan(200);
  await link.click();
  await expect(page).toHaveURL(/\/tools\/[^/]+/);
  await expect.poll(top).toBe(0);
  await expect(page.locator("main#top")).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL(/\/tools$/);
  await expect.poll(top).toBe(before);
});
