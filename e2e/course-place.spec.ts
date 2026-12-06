import { expect, type Page, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/** A new design of the given form ("Een cursus", "Een workshop"…). Returns its URL. */
async function newDesign(page: Page, name: string, form: string) {
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill(name);
  await page.getByRole("radio", { name: form }).check();
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  return page.url();
}

/**
 * Ontwerpen per vorm, deel 6: a workshop with one lesson moves into a course as a block, and
 * "Workshop losmaken" takes it out again. axe finds nothing, 320px does not scroll, no CSP errors.
 */
test("a workshop moves into a course as a block and is taken out again", async ({ page }) => {
  const csp = watchCsp(page);
  const stamp = Date.now();
  const course = `Cursus ${stamp}`;
  const workshop = `Workshop ${stamp}`;
  await newDesign(page, course, "Een cursus");
  const source = await newDesign(page, workshop, "Een workshop");
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Pitchen");
  await add.click();
  await expect(page.getByRole("heading", { level: 4, name: "Pitchen", exact: true })).toBeVisible();

  await page.goto(`${source}?tab=settings`);
  const place = page.getByRole("region", { name: "Onderbrengen bij een cursus" });
  await place.getByLabel("Cursus", { exact: true }).selectOption({ label: course });
  await place.getByLabel("In week").fill("2");
  await expect(place.getByRole("radio", { name: /Verplaatsen/ })).toBeChecked();
  await expectNoAxeViolations(page);
  await place.getByRole("button", { name: "Onderbrengen" }).click();

  await page.waitForURL(/\/courses\/[^/?]+$/);
  await expect(page.getByRole("heading", { level: 1, name: course })).toBeVisible();
  const card = page.locator("li[id^=item-]").filter({
    has: page.getByRole("heading", { level: 4, name: "Pitchen", exact: true }),
  });
  await expect(card.getByText(`Workshop: ${workshop}`)).toBeVisible();

  await card.getByRole("button", { name: /^Bewerken\W+Pitchen$/ }).click();
  await card.getByRole("button", { name: /^Workshop losmaken\W+Pitchen$/ }).click();
  await expect(page.getByText(`${workshop} staat nu los.`, { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 4, name: "Pitchen", exact: true })).toHaveCount(
    0,
  );

  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/courses?size=workshop");
  await expect(page.getByRole("link", { name: workshop, exact: true })).toBeVisible();
  await page.getByRole("link", { name: workshop, exact: true }).click();
  await page.goto(`${page.url()}?tab=settings`);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await expectNoAxeViolations(page);
  expect(csp).toEqual([]);
});
