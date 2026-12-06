import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/** A new course with one lesson; its card is open to edit. Returns the course's URL. */
async function courseWithLesson(page: import("@playwright/test").Page, name: string) {
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Normaliseren");
  await add.click();
  await expect(
    page.getByRole("heading", { level: 4, name: "Normaliseren", exact: true }),
  ).toBeVisible();
  return page.url();
}

/**
 * Ontwerpen per vorm, deel 5: a card is duplicated, switched off and on by keyboard, and copied
 * into another design. axe finds nothing, 320px does not scroll, no CSP errors.
 */
test("a card duplicates, switches off by keyboard and copies to another design", async ({
  page,
}) => {
  const csp = watchCsp(page);
  await courseWithLesson(page, "Doel (e2e kaarten)");
  const source = await courseWithLesson(page, "Bron (e2e kaarten)");
  const card = page.locator("li[id^=item-]").filter({
    has: page.getByRole("heading", { level: 4, name: "Normaliseren", exact: true }),
  });

  // Switch off by keyboard: the card turns grey, says why, and focus stays on its button.
  const off = card.getByRole("button", { name: /^Zet op niet actief\W+Normaliseren$/ });
  await off.focus();
  await page.keyboard.press("Enter");
  await expect(card.getByText("Niet actief", { exact: true })).toBeVisible();
  await expect(card.getByText(/Telt niet mee in de controle/)).toBeVisible();
  await expect(
    card.getByRole("button", { name: /^Zet weer op actief\W+Normaliseren$/ }),
  ).toBeFocused();
  await expectNoAxeViolations(page);

  await card.getByRole("button", { name: /^Zet weer op actief\W+Normaliseren$/ }).click();
  await expect(card.getByText("Niet actief", { exact: true })).toHaveCount(0);

  await card.getByRole("button", { name: /^Dupliceren\W+Normaliseren$/ }).click();
  await expect(page.getByRole("heading", { level: 4, name: "Normaliseren (kopie)" })).toBeVisible();

  const copy = card.getByRole("group", { name: "Kopiëren naar een ander ontwerp" });
  await copy.getByLabel("Naar ontwerp").selectOption({ label: "Doel (e2e kaarten)" });
  await copy.getByRole("button", { name: /^Kopiëren\W+Normaliseren$/ }).click();
  await expect(page.getByText("Gekopieerd naar Doel (e2e kaarten).").first()).toBeVisible();

  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(source);
  await page
    .getByRole("button", { name: /^Bewerken\W+Normaliseren$/ })
    .first()
    .click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await expectNoAxeViolations(page);
  expect(csp).toEqual([]);
});
