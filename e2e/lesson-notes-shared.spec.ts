import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * BESLUIT-2026-12-09-1: after the lesson the teacher ticks which notes colleagues of the course
 * see; none by default. Next time, "De vorige keer" says which are shared and can take one
 * back. axe finds nothing, no CSP errors.
 */
test("a teacher shares one note of a lesson and takes it back later", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Notities delen (e2e)");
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

  await page.getByRole("button", { name: "Start de les" }).click();
  await page.getByRole("button", { name: "Ging te snel" }).click();
  await page
    .getByRole("textbox", { name: "Notitie" })
    .fill("Het voorbeeld met de bibliotheek werkte goed");
  await page.getByRole("button", { name: "Bewaar", exact: true }).click();
  await page.getByRole("button", { name: "Rond de les af" }).click();

  const share = page.getByRole("group", { name: "Deel met collega's" });
  await expect(share.getByRole("checkbox")).toHaveCount(2);
  await share.getByRole("checkbox", { name: /bibliotheek/ }).check();
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Bewaar bij de les" }).click();
  await expect(page.getByText("Bewaard bij de les.")).toBeVisible();

  const last = page.getByRole("region", { name: /De vorige keer/ });
  await expect(last.getByText("Gedeeld met collega's")).toHaveCount(1);
  await expectNoAxeViolations(page);
  await last
    .getByRole("button", {
      name: "Niet meer delen: Het voorbeeld met de bibliotheek werkte goed",
    })
    .click();
  await expect(page.getByText("Niet meer gedeeld.")).toBeVisible();
  await page.reload();
  await expect(last.getByText("Gedeeld met collega's")).toHaveCount(0);
  expect(csp).toEqual([]);
});
