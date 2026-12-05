import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * Design routes, steps 2 to 4: a course opens on the design, a lesson is a card that saves
 * itself, moves to another week by keyboard and takes a method by goal. A new lesson opens to
 * edit; after a reload its card is closed to read and opens with Bewerken (stuk 8). axe finds nothing,
 * 320px does not scroll, no CSP errors.
 */
test("a lesson card saves itself, moves to a week and takes a method by goal", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Ontwerp (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  const url = page.url();
  const tabs = page.getByRole("navigation", { name: "Onderdelen van de cursus" });
  await expect(tabs.getByRole("link", { name: "Ontwerp" })).toHaveAttribute("aria-current", "page");

  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Normaliseren");
  await add.click();
  const card = page.locator("li[id^=item-]").filter({
    has: page.getByRole("heading", { level: 4, name: "Normaliseren" }),
  });
  const details = card.getByRole("form", { name: "Gegevens van Normaliseren" });
  await expect(details).toBeVisible();

  const goal = details.getByLabel("Lesdoel");
  await goal.fill("De student normaliseert een datamodel tot 3NF.");
  await goal.blur();
  await expect(page.getByText("Opgeslagen.").first()).toBeVisible();

  const week = details.getByLabel("Verplaats naar week");
  await week.focus();
  await week.selectOption("1");
  await expect(page.getByRole("heading", { level: 3, name: "Week 1" })).toBeVisible();
  // Moved to another week, the card stays open.
  await details.getByRole("radio", { name: "Online" }).check();
  await expect(card.locator("span", { hasText: /^Online$/ })).toBeVisible();

  await card.locator("summary", { hasText: "Kies een werkvorm bij een doel" }).click();
  await card.getByLabel("Doel of leerstrategie").selectOption({ label: "Kennis toepassen" });
  await card.getByRole("button", { name: /^Voeg toe\W+Casusbespreking$/ }).click();
  await expect(
    card.getByRole("list", { name: "Werkvormen" }).getByText("Casusbespreking"),
  ).toBeVisible();

  // After a reload the card is closed to read; Bewerken opens it by keyboard.
  await page.goto(url);
  const closed = page.locator("li[id^=item-]").filter({
    has: page.getByRole("heading", { level: 4, name: "Normaliseren" }),
  });
  await expect(
    closed.locator("p", { hasText: "De student normaliseert een datamodel tot 3NF." }),
  ).toBeVisible();
  const edit = closed.getByRole("button", { name: /^Bewerken\W+Normaliseren$/ });
  await expect(edit).toHaveAttribute("aria-expanded", "false");
  await expectNoAxeViolations(page);
  await edit.focus();
  await page.keyboard.press("Enter");
  await expect(closed.getByRole("button", { name: /^Sluiten\W+Normaliseren$/ })).toBeFocused();
  await expect(
    page.getByRole("form", { name: "Gegevens van Normaliseren" }).getByLabel("Lesdoel"),
  ).toHaveValue("De student normaliseert een datamodel tot 3NF.");
  const meter = page.getByRole("region", { name: "Leerstrategieën in je ontwerp" });
  await expect(meter.getByText(/1 online/)).toBeVisible();
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});
