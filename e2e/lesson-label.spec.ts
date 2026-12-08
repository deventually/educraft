import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * One lesson given for two groups side by side (BESLUIT-2026-12-08-1): each label has its own
 * run, and the other one is a tap away. axe finds nothing, no CSP errors.
 */
test("a lesson runs for batch 1 and batch 2 side by side", async ({ page, context }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Groepen (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  await page.goto(`${page.url()}?tab=plan`);
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Joins");
  await add.click();
  const lesson = page.locator("li", { hasText: "Joins" }).first();
  const select = lesson.getByLabel("Werkvorm", { exact: true });
  if (!(await select.isVisible()))
    await lesson.locator("summary", { hasText: "Zelf een werkvorm toevoegen" }).click();
  await select.selectOption("lecture");
  await lesson.getByLabel("Minuten", { exact: true }).fill("20");
  await lesson.getByRole("button", { name: "Werkvorm toevoegen" }).click();
  await lesson.getByRole("link", { name: /Geef deze les/ }).click();

  await page.getByLabel("Groep of batch (optioneel)").fill("batch 1");
  await page.getByRole("button", { name: "Kies" }).click();
  await expect(page).toHaveURL(/label=batch\+1/);
  await expect(page.getByRole("heading", { level: 1, name: "Joins · batch 1" })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Start de les" }).click();

  const second = await context.newPage();
  await second.goto(page.url().replace("batch+1", "batch+2"));
  await expect(second.getByRole("heading", { level: 1, name: "Joins · batch 2" })).toBeVisible();
  await expect(
    second.getByRole("list", { name: "Loopt nu ook in deze browser" }).getByRole("link"),
  ).toHaveText(["batch 1"]);
  await second.getByRole("button", { name: "Start de les" }).click();
  await second.getByRole("button", { name: "Pauze" }).click();

  // The first group's lesson runs on, untouched by the second.
  await expect(page.getByRole("button", { name: "Pauze" })).toBeVisible();
  expect(csp).toEqual([]);
});
