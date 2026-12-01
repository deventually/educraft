import { expect, test } from "@playwright/test";
import { storageStateOf } from "./users";

// The admin's seeded course has a lesson without an outcome: one open finding on Start.
test.use({ storageState: storageStateOf("admin"), viewport: { width: 320, height: 800 } });

/**
 * Helder (Start): the arrow at the end of a row in *Deze week* stays on the line of its text,
 * also at 320px, instead of wrapping below it (Bastiaan's canvas comment).
 */
test("the arrow of a finding stays beside its text at 320px", async ({ page }) => {
  await page.goto("/start");
  const week = page.getByRole("region", { name: "Deze week" });
  const row = week.getByRole("link", { name: /Rekenen \(e2e\)/ }).first();
  await expect(row).toBeVisible();
  const text = await row.locator("span").filter({ hasText: "Rekenen (e2e)" }).last().boundingBox();
  const arrow = await row.locator("svg").last().boundingBox();
  expect(text && arrow).toBeTruthy();
  if (!text || !arrow) return;
  // Right of the text column, not below it.
  expect(arrow.x).toBeGreaterThanOrEqual(text.x + text.width - 1);
  expect(arrow.y + arrow.height).toBeLessThanOrEqual(text.y + text.height + 24);
});
