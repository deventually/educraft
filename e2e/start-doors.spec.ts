import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * Design routes, step 5: Start asks where you begin. The doors work by keyboard (one tab stop,
 * arrow keys between them), a door names its tools, axe finds nothing, 320px does not scroll
 * sideways, and the story starts a course with the story as its description.
 */
test("a story told on Start becomes a course to design", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/start");
  await expect(page.getByRole("heading", { level: 1, name: "Waar begin je mee?" })).toBeVisible();

  const doors = page.getByRole("group", { name: "Kies een deur" });
  await doors.getByRole("radio", { name: /Ik weet wat ze moeten leren/ }).focus();
  await page.keyboard.press("ArrowRight");
  const doDoor = doors.getByRole("radio", { name: /Ik weet wat ik wil doen/ });
  await expect(doDoor).toBeFocused();
  await expect(doDoor).toBeChecked();
  await expect(page.getByRole("navigation", { name: "Of begin met een tool" })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });

  await doors.getByRole("radio", { name: /Ik weet wat ze moeten leren/ }).check();
  const story = "Deuren (e2e) voor jaar 1. Studenten ontwerpen een datamodel.";
  await page.getByLabel("Vertel wat je wilt maken").fill(story);
  await page.getByRole("button", { name: "Doe een voorstel" }).click();
  await page.waitForURL(/\/courses\/[^/?#]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Deuren (e2e) voor jaar 1" }),
  ).toBeVisible();
  await expect(page.getByLabel("Waar gaat de cursus over?")).toHaveValue(story);
  expect(csp).toEqual([]);
});
