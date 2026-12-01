import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { E2E_DOSSIER } from "./seedDossier";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("admin") });

/**
 * The dossier in the Helder design (stuk 10): Vandaag as a dark block whose button shows a
 * visible focus ring on ink, the learning outcomes as one card, More folded away. axe (with real
 * contrast) finds nothing, and at 320 px nothing scrolls sideways.
 */
test("the dossier: Vandaag by keyboard, axe clean, reflow at 320 px", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/portfolio");
  await page.getByRole("link", { name: E2E_DOSSIER, exact: true }).first().click();
  await page.waitForURL(/\/portfolio\/[^/?]+$/);

  const today = page.getByRole("region").filter({ hasText: /Vandaag · ongeveer/ });
  const go = today.getByRole("link").first();
  // Reach the button by keyboard, as a keyboard user does.
  for (let i = 0; i < 40 && !(await go.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(go).toBeFocused();
  // The focus ring is lime on ink, not the evergreen that would vanish on the dark block.
  const ring = await go.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, color: s.outlineColor };
  });
  expect(ring).toEqual({ style: "solid", color: "rgb(196, 238, 79)" });
  await expectNoAxeViolations(page);

  const more = page.getByText("Meer: alles wat je zelden nodig hebt");
  await more.click();
  await expect(page.getByRole("radio").first()).toBeVisible();
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});
