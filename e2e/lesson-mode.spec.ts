import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * Lesson mode: a lesson with methods is given phase by phase, and the presenter screen in a
 * second window follows the teacher page. axe finds nothing, 320px does not scroll, no CSP errors.
 */
test("a lesson is given with a presenter screen that follows", async ({ page, context }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Lesmodus (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  await page.goto(`${page.url()}?tab=plan`);
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Normaliseren");
  await add.click();
  const lesson = page.locator("li", { hasText: "Normaliseren" }).first();
  for (const [method, minutes] of [
    ["retrieval-quiz", "10"],
    ["exit-ticket", "5"],
  ] as const) {
    const select = lesson.getByLabel("Werkvorm", { exact: true });
    // The form stays open after the first method.
    if (!(await select.isVisible()))
      await lesson.locator("summary", { hasText: "Zelf een werkvorm toevoegen" }).click();
    await select.selectOption(method);
    await lesson.getByLabel("Minuten", { exact: true }).fill(minutes);
    await lesson.getByRole("button", { name: "Werkvorm toevoegen" }).click();
    await expect(lesson.getByRole("button", { name: /^Verwijderen: / })).toHaveCount(
      method === "retrieval-quiz" ? 1 : 2,
    );
  }

  await lesson.getByRole("link", { name: /Geef deze les/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Normaliseren" })).toBeVisible();
  await expectNoAxeViolations(page);

  const [screen] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: /Open presenteerscherm/ }).click(),
  ]);
  await expect(
    screen.getByRole("heading", { name: "Start de les op je docentscherm." }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Start de les" }).click();
  await expect(page.getByText("Nu · fase 1 van 2")).toBeVisible();
  await expect(screen.getByRole("heading", { level: 1, name: "Ophaalquiz" })).toBeVisible();
  await expect(screen.getByRole("timer")).toBeVisible();
  await expectNoAxeViolations(page);
  await expectNoAxeViolations(screen);

  // A statement with colours goes on the screen.
  await page.getByLabel("Stelling of vraag").fill("Een sleutel is altijd uniek.");
  await page.getByRole("button", { name: "Toevoegen" }).click();
  await page.getByRole("button", { name: /^Op het scherm/ }).click();
  await expect(screen.getByText("Een sleutel is altijd uniek.")).toBeVisible();
  await expect(screen.getByText("Oranje: twijfel")).toBeVisible();
  await page.getByText("Gemengd", { exact: true }).click();
  await expect(page.getByText(/laat ze twee minuten overleggen/)).toBeVisible();
  await expectNoAxeViolations(page);
  await expectNoAxeViolations(screen);

  // The class does not have to see the time.
  await page.getByRole("button", { name: "Klok op het scherm" }).click();
  await expect(screen.getByRole("timer")).toHaveCount(0);
  await page.getByRole("button", { name: "Klok op het scherm" }).click();
  await expect(screen.getByRole("timer")).toBeVisible();

  // The floating timer: a small window above the teacher's own presentation, the same run.
  const [small] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("button", { name: /Zwevende timer/ }).click(),
  ]);
  await expect(small.getByRole("timer")).toBeVisible();
  await expectNoAxeViolations(small);
  await small.getByRole("button", { name: /Volgende: Exit ticket/ }).click();
  await expect(screen.getByRole("heading", { level: 1, name: /Exit ticket/ })).toBeVisible();
  await expect(page.getByText("Nu · fase 2 van 2")).toBeVisible();

  // A reload keeps the lesson, paused.
  await page.reload();
  await expect(page.getByText("Nu · fase 2 van 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Verder" })).toBeVisible();

  // Kept with the lesson, it shows the next time.
  await page.getByRole("button", { name: "Rond de les af" }).click();
  await page.getByRole("button", { name: "Bewaar bij de les" }).click();
  await expect(page.getByRole("heading", { name: "De les staat klaar" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: /De vorige keer/ })).toContainText("min gebruikt");
  await expectNoAxeViolations(page);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});
