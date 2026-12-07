import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * A blended lesson: the teacher adds a preparation with a knowledge clip online and a follow-up;
 * the closed card and lesson mode show them. No AI.
 */
test("a lesson gets a preparation and a follow-up", async ({ page }) => {
  const csp = watchCsp(page);
  const name = `Flipped ${Date.now()}`;
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByRole("radio", { name: "Een losse les" }).check();
  await page.getByLabel("Naam", { exact: true }).fill(name);
  await page.getByLabel("Begin met een werkvorm (niet verplicht)").selectOption("guided-practice");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);

  await page.getByRole("button", { name: `Bewerken : ${name}` }).click();
  await page.getByRole("button", { name: "Voorbereiding toevoegen" }).click();
  const prepare = page.getByRole("region", { name: "Voorbereiding" });
  await expect(prepare).toBeVisible();
  await prepare.getByRole("radio", { name: "Online" }).check();
  await expect(page.getByText("Opgeslagen.").first()).toBeVisible();
  await prepare.getByText("Zelf een werkvorm toevoegen").click();
  await prepare.getByLabel("Werkvorm", { exact: true }).selectOption("lecture");
  await prepare.getByLabel("Minuten").fill("15");
  await prepare.getByLabel("Waarover (optioneel)").fill("kennisclip over normaliseren");
  await prepare.getByRole("button", { name: /^Werkvorm toevoegen\W+Voorbereiding$/ }).click();
  await expect(prepare.getByText("kennisclip over normaliseren")).toBeVisible();
  await page.getByRole("button", { name: "Verwerking toevoegen" }).click();
  await expect(page.getByRole("region", { name: "Verwerking" })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByRole("link", { name: `Geef deze les : ${name}` }).click();
  const before = page.getByRole("region", { name: "Vooraf gedaan door studenten" });
  await expect(before).toContainText("kennisclip over normaliseren");
  await expectNoAxeViolations(page);
  expect(csp).toEqual([]);
});
