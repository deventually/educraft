import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers";
import { storageStateOf } from "./users";

/**
 * The help panel on a tool page (new design, stuk 3), in the real build: open with the
 * keyboard, a step lights up its field without taking the focus, axe finds nothing with the
 * panel open, and at 320 CSS pixels nothing scrolls sideways (WCAG 1.4.10).
 */
test.use({ storageState: storageStateOf("teacher") });

const TOOL = "/tools/stage-assessment";

test("opens with the keyboard, lights a field up and keeps the focus on the step", async ({
  page,
}) => {
  await page.goto(TOOL);
  const open = page.getByRole("button", { name: "Hoe werkt dit?" });
  await open.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("region", { name: "Hoe werkt dit?" });
  await expect(panel).toBeVisible();

  const step = panel.getByRole("button", { name: /Geef eventueel een toelichting/ });
  await step.focus();
  await page.keyboard.press("Enter");
  await expect(step).toBeFocused();
  await expect(page.locator('[data-help-field="submissionNotes"]')).toHaveAttribute(
    "data-help-lit",
    "true",
  );
  await expectNoAxeViolations(page);
  // WCAG 2.5.8: every target in the panel is at least 24 by 24.
  const small = await panel
    .locator("button, a, summary")
    .evaluateAll((els) =>
      els
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 0 && (r.width < 24 || r.height < 24)),
    );
  expect(small).toEqual([]);
  // The link's name reads as one sentence.
  await expect(panel.getByRole("link")).toHaveAccessibleName(
    "Hele helppagina, opent in een nieuw tabblad",
  );

  await panel.getByRole("button", { name: "Sluit de help" }).click();
  await expect(open).toBeFocused();
});

for (const tab of ["Wel en niet", "Onderbouwing"]) {
  test(`the tab ${tab} is accessible`, async ({ page }) => {
    await page.goto(TOOL);
    await page.getByRole("button", { name: "Hoe werkt dit?" }).click();
    await page
      .getByRole("region", { name: "Hoe werkt dit?" })
      .getByRole("button", { name: tab })
      .click();
    await expectNoAxeViolations(page);
  });
}

test.describe(() => {
  test.use({ viewport: { width: 320, height: 800 } });

  for (const path of [TOOL, "/tools/mentorai"]) {
    test(`${path}: the open help does not scroll sideways at 320px`, async ({ page }) => {
      await page.goto(path);
      await page.getByRole("button", { name: "Hoe werkt dit?" }).click();
      await expect(page.getByRole("region", { name: "Hoe werkt dit?" })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
