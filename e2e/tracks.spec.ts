import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * The internship and thesis track (P38.2): open a track under a code, walk its milestones by
 * keyboard, set the start milestone done, every screen without axe violations, no sideways
 * scroll at 320px, and wipe it again.
 */
test("open a track, set a milestone and wipe it", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/tracks");
  await expectNoAxeViolations(page);
  await page.getByLabel("Code van de student").fill("S-E2E");
  await page.getByLabel("Afstuderen").check();
  await page.getByRole("button", { name: "Traject openen" }).click();
  await page.waitForURL(/\/tracks\/[^/?]+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Traject S-E2E" })).toBeVisible();
  await expectNoAxeViolations(page);

  // One route: the next step on top, the milestones beside the open one.
  await expect(page.getByRole("region", { name: /^Volgende/ })).toContainText("Start");
  const route = page.getByRole("navigation", { name: "Mijlpalen van het traject" });
  await expect(route.getByRole("link", { name: /Start/ })).toHaveAttribute("aria-current", "page");
  await route.getByRole("link", { name: /Bezoeken/ }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/tab=visits/);
  // Choosing a milestone moves the focus to what changed.
  await expect(page.getByRole("heading", { level: 2, name: "Bezoeken" })).toBeFocused();
  await expectNoAxeViolations(page);

  await route.getByRole("link", { name: /Start/ }).click();
  await page.waitForURL(/tab=start/);
  await expect(page.getByRole("link", { name: /Plan van aanpak toetsen/ }).first()).toBeVisible();
  await page.getByLabel("Klaar", { exact: true }).check();
  await page.getByRole("button", { name: "Bewaren" }).click();
  await expect(page.getByText("Mijlpaal bewaard.")).toBeVisible();
  await expect(route.getByText("1 van 6 mijlpalen klaar")).toBeVisible();
  await expect(page.getByRole("region", { name: /^Volgende/ })).toContainText("Bezoeken");
  await expectNoAxeViolations(page);
  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.goto("/tracks");
  await page.getByRole("button", { name: "Nu wissen: S-E2E" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Nu wissen" }).click();
  await expect(page.getByText("Nog geen trajecten")).toBeVisible();
  expect(csp).toEqual([]);
});
