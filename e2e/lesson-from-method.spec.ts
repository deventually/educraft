import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * Ontwerpen vanuit werkvormen, deel 3: a single lesson starts from a method of the fixed list;
 * the dialog says what the method is, and the new lesson has it on its card.
 */
test("a single lesson starts from a method", async ({ page }) => {
  const csp = watchCsp(page);
  const name = `Klantgesprek ${Date.now()}`;
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByRole("radio", { name: "Een losse les" }).check();
  await page.getByLabel("Naam", { exact: true }).fill(name);
  const method = page.getByLabel("Begin met een werkvorm (niet verplicht)");
  await method.selectOption("role-play");
  await expect(page.getByText("Een situatie oefenen vanuit een toegewezen rol.")).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  // "Geef deze les" is there because the lesson has a method; the open card lists it.
  await expect(page.getByRole("link", { name: `Geef deze les : ${name}` })).toBeVisible();
  await page.getByRole("button", { name: `Bewerken : ${name}` }).click();
  await expect(page.getByText("Rollenspel", { exact: true }).first()).toBeVisible();
  expect(csp).toEqual([]);
});
