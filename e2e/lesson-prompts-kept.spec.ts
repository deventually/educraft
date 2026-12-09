import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * Statements prepared before the lesson are kept with the lesson: after a reload and for
 * another group they are ready again. axe finds nothing, no CSP errors.
 */
test("a prepared statement is there every time the lesson is given", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Stellingen (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  await page.goto(`${page.url()}?tab=plan`);
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Normaliseren");
  await add.click();
  const lesson = page.locator("li", { hasText: "Normaliseren" }).first();
  const select = lesson.getByLabel("Werkvorm", { exact: true });
  if (!(await select.isVisible()))
    await lesson.locator("summary", { hasText: "Zelf een werkvorm toevoegen" }).click();
  await select.selectOption("lecture");
  await lesson.getByLabel("Minuten", { exact: true }).fill("20");
  await lesson.getByRole("button", { name: "Werkvorm toevoegen" }).click();
  await lesson.getByRole("link", { name: /Geef deze les/ }).click();

  await page.getByText("Stellingen klaarzetten (0)").click();
  await page.getByLabel("Stelling of vraag").fill("Een sleutel is altijd uniek.");
  await page.getByRole("button", { name: "Toevoegen" }).click();
  await expect(page.getByText("Bewaard bij de les.")).toBeVisible();
  await expectNoAxeViolations(page);

  await page.reload();
  await expect(page.getByText("Stellingen klaarzetten (1)")).toBeVisible();
  await page.goto(`${page.url()}?label=batch+2`);
  await expect(page.getByText("Stellingen klaarzetten (1)")).toBeVisible();
  await page.getByRole("button", { name: "Start de les" }).click();
  await expect(page.getByText("1. Een sleutel is altijd uniek.")).toBeVisible();
  expect(csp).toEqual([]);
});
