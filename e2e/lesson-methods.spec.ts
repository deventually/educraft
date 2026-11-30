import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

// Proposing methods is on request until measured (BESLUIT-2026-11-30-5): the admin has it.
test.use({ storageState: storageStateOf("admin") });

/**
 * A lesson offers to propose its methods: the disclosure opens by keyboard, the form asks the
 * lesson length while the timetable has none, axe finds nothing and 320px does not scroll.
 */
test("a lesson offers its methods by keyboard", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuwe cursus" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Werkvormen (e2e)");
  await page.getByRole("button", { name: "Cursus aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  const url = page.url();

  await page.goto(`${url}?tab=plan`);
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Normaliseren");
  await add.click();
  const lesson = page.locator("li", { hasText: "Normaliseren" }).first();
  await expect(lesson).toBeVisible();

  const summary = lesson.locator("summary", { hasText: "Werkvormen laten voorstellen" });
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  const minutes = lesson.getByLabel("Hoe lang duurt de les? (minuten)");
  await expect(minutes).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(minutes).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(lesson.getByLabel("Wensen voor deze les")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(lesson.getByRole("button", { name: "Werkvormen voorstellen" })).toBeFocused();
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});
