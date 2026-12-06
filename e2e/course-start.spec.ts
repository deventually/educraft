import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * A new course opens on "how do you want to start": reachable by keyboard, the design form opens
 * from its summary, axe finds nothing with it open, and nothing scrolls sideways at 320px.
 */
test("a new course asks how to start, and the design form works by keyboard", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Databases (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);

  const start = page.getByRole("region", { name: "Hoe wil je beginnen?" });
  await expect(start).toBeVisible();
  await expect(start.getByRole("link", { name: "Naar importeren" })).toBeVisible();
  await expect(start.getByRole("link", { name: "Naar leeruitkomsten" })).toBeVisible();

  // The design choice is a disclosure: focus its summary and open it with Enter.
  const summary = start.locator("summary").first();
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  const description = page.getByLabel("Waar gaat de cursus over?");
  await expect(description).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(description).toBeFocused();
  await expect(page.getByRole("button", { name: "Leeruitkomsten voorstellen" })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});

/**
 * Step 2: once the course has a learning outcome and no tests, the design offers the test
 * programme; the form is reachable by keyboard, axe finds nothing and 320px does not scroll.
 */
test("a course with outcomes and no tests offers the test programme", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Toetsprogramma (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  const url = page.url();

  await page.goto(url);
  await page.getByLabel("Leeruitkomst", { exact: true }).fill("De student ontwerpt een datamodel.");
  await page.getByRole("button", { name: "Leeruitkomst toevoegen" }).click();
  await expect(page.getByText("De student ontwerpt een datamodel.").first()).toBeVisible();

  await page.goto(url);
  const step = page.getByRole("region", { name: "Volgende stap: het toetsprogramma" });
  await expect(step).toBeVisible();
  const forms = step.getByLabel("Toetsvormen die jullie gebruiken");
  await forms.focus();
  await expect(forms).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(step.getByRole("button", { name: "Toetsprogramma voorstellen" })).toBeFocused();
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});

/**
 * Step 3: once the course has outcomes and tests and no lessons, the design offers the lesson
 * series; it asks for the weeks and sessions while the timetable has none, the form is reachable
 * by keyboard, axe finds nothing and 320px does not scroll.
 */
test("a course with outcomes and tests offers the lesson series", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Lessenreeks (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  const url = page.url();

  await page.goto(url);
  await page.getByLabel("Leeruitkomst", { exact: true }).fill("De student ontwerpt een datamodel.");
  await page.getByRole("button", { name: "Leeruitkomst toevoegen" }).click();
  await expect(page.getByText("De student ontwerpt een datamodel.").first()).toBeVisible();

  await page.goto(url);
  const addTest = page.getByRole("button", { name: "Toets toevoegen" });
  const testForm = page.locator("form", { has: addTest });
  await testForm.getByLabel("Titel").fill("Beroepsproduct");
  await addTest.click();
  await expect(page.getByRole("heading", { level: 4, name: "Beroepsproduct" })).toBeVisible();

  await page.goto(url);
  const step = page.getByRole("region", { name: "Volgende stap: de lessenreeks" });
  await expect(step).toBeVisible();
  await expect(step.getByLabel("Aantal weken")).toBeVisible();
  await expect(step.getByLabel("Lesmomenten per week")).toBeVisible();
  const wishes = step.getByLabel("Wensen voor de planning");
  await wishes.focus();
  await expect(wishes).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(step.getByRole("button", { name: "Lessenreeks voorstellen" })).toBeFocused();
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});

/**
 * Ontwerp per vorm, deel 2: "Nieuw ontwerp" opens on "Wat maak je?". By keyboard a teacher
 * picks a single lesson, sees only its fields, and lands on a design with its one lesson card
 * and no button for a second. axe finds nothing in the dialog, nothing is cut off at 200% text
 * size, and 320px does not scroll sideways.
 */
test("a single lesson starts by keyboard with only its fields and its one card", async ({
  page,
}) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  const dialog = page.getByRole("dialog");
  const course = dialog.getByRole("radio", { name: "Een cursus" });
  await expect(course).toBeFocused();
  await expect(dialog.getByLabel("Duur van een lesmoment (minuten)")).toHaveCount(0);

  // Arrow keys move through a radio group: workshop, then single lesson.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(dialog.getByRole("radio", { name: "Een losse les" })).toBeChecked();
  await expect(dialog.getByRole("group", { name: "Contactvorm" })).toHaveCount(0);
  await expect(dialog.getByRole("group", { name: "Waar" })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel("Naam", { exact: true })).toBeFocused();
  await page.keyboard.type("Normaliseren (e2e)");
  await dialog.getByLabel("Duur van een lesmoment (minuten)").fill("90");
  await dialog.getByRole("radio", { name: "Fysiek" }).check();

  // At 200% text size nothing in the dialog is cut off (1.4.4); 320px does not scroll (1.4.10).
  const bigText = await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  await bigText.evaluate((style) => (style as HTMLStyleElement).remove());
  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });

  await dialog.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  await expect(page.getByText("Normaliseren (e2e)").first()).toBeVisible();
  await expect(page.getByText("Fysiek").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Activiteit toevoegen" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Hoe wil je beginnen?" })).toBeVisible();
  expect(csp).toEqual([]);
});
