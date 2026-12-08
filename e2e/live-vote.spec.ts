import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * Live voting (BESLUIT-2026-12-08-1): a statement on the screen shows a code and QR, a student
 * without an account votes on their phone, the teacher sees it and puts the results on the
 * screen. axe finds nothing on the three screens, no CSP errors.
 */
test("a class votes live on a statement", async ({ page, context, browser }) => {
  const csp = watchCsp(page);
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Live stemmen (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  await page.goto(`${page.url()}?tab=plan`);
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Sleutels");
  await add.click();
  const lesson = page.locator("li", { hasText: "Sleutels" }).first();
  const select = lesson.getByLabel("Werkvorm", { exact: true });
  if (!(await select.isVisible()))
    await lesson.locator("summary", { hasText: "Zelf een werkvorm toevoegen" }).click();
  await select.selectOption("lecture");
  await lesson.getByLabel("Minuten", { exact: true }).fill("20");
  await lesson.getByRole("button", { name: "Werkvorm toevoegen" }).click();
  await lesson.getByRole("link", { name: /Geef deze les/ }).click();

  const [screen] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: /Open presenteerscherm/ }).click(),
  ]);
  await page.getByRole("button", { name: "Start de les" }).click();
  await page.getByLabel("Stelling of vraag").fill("Een primaire sleutel mag twee keer voorkomen.");
  await page.getByRole("button", { name: "Toevoegen" }).click();
  await page.getByRole("button", { name: /^Op het scherm/ }).click();

  const code = (await page.getByText(/^Live stemmen · code /).textContent())?.slice(-6) ?? "";
  expect(code).toMatch(/^[A-Z2-9]{6}$/);
  await expect(screen.getByRole("img", { name: "QR-code naar de stempagina" })).toBeVisible();
  await expect(screen.getByText(code, { exact: true })).toBeVisible();

  const phone = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const student = await phone.newPage();
  const studentCsp = watchCsp(student);
  await student.goto(`/vote/${code}`);
  await student.getByRole("button", { name: "Twijfel" }).click();
  await expect(student.getByRole("status")).toContainText("Je stem is binnen.");
  await expectNoAxeViolations(student);

  await expect(page.getByText("Twijfel: 1")).toBeVisible();
  await expect(screen.getByText("1 stem", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Uitslag op het scherm" }).click();
  await expect(screen.getByRole("list", { name: "Uitslag" })).toContainText("Twijfel: 1 (100%)");
  await expect(student.getByRole("list", { name: "Uitslag" })).toContainText("Twijfel: 1 (100%)");
  await page.getByRole("button", { name: /Neem over: Gemengd/ }).click();
  await expect(page.getByText(/laat ze twee minuten overleggen/)).toBeVisible();
  await expectNoAxeViolations(page);
  await expectNoAxeViolations(screen);

  // Only the totals go with the lesson; the next time shows them.
  await page.getByRole("button", { name: "Rond de les af" }).click();
  await page.getByRole("button", { name: "Bewaar bij de les" }).click();
  await expect(page.getByRole("button", { name: "Start de les" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("list", { name: "Wat de klas stemde" })).toContainText(
    "0% eens, 1 stem",
  );
  expect(csp).toEqual([]);
  expect(studentCsp).toEqual([]);
  await phone.close();
});

/** The colours stay the default; a statement can have its own answers, such as Ja / Nee. */
test("a class votes on a statement with its own answers", async ({ page, context, browser }) => {
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill("Eigen antwoorden (e2e)");
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  await page.goto(`${page.url()}?tab=plan`);
  const add = page.getByRole("button", { name: "Activiteit toevoegen" });
  await page.locator("form", { has: add }).getByLabel("Titel").fill("Normaalvormen");
  await add.click();
  const lesson = page.locator("li", { hasText: "Normaalvormen" }).first();
  const select = lesson.getByLabel("Werkvorm", { exact: true });
  if (!(await select.isVisible()))
    await lesson.locator("summary", { hasText: "Zelf een werkvorm toevoegen" }).click();
  await select.selectOption("lecture");
  await lesson.getByLabel("Minuten", { exact: true }).fill("20");
  await lesson.getByRole("button", { name: "Werkvorm toevoegen" }).click();
  await lesson.getByRole("link", { name: /Geef deze les/ }).click();

  const [screen] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: /Open presenteerscherm/ }).click(),
  ]);
  await page.getByRole("button", { name: "Start de les" }).click();
  await page.getByLabel("Stelling of vraag").fill("Welke normaalvorm is dit?");
  await page.getByText("Eigen antwoorden in plaats van kleuren").click();
  await page.getByLabel("Antwoorden, één per regel").fill("1NF\n2NF\n3NF");
  await page.getByRole("button", { name: "Toevoegen" }).click();
  await page.getByRole("button", { name: /^Op het scherm/ }).click();
  await expect(screen.getByText("3NF", { exact: false }).first()).toBeVisible();
  const code = (await page.getByText(/^Live stemmen · code /).textContent())?.slice(-6) ?? "";

  const phone = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const student = await phone.newPage();
  await student.goto(`/vote/${code}`);
  await student.getByRole("button", { name: "2NF" }).click();
  await expect(student.getByRole("status")).toContainText("Je stem is binnen.");
  await expectNoAxeViolations(student);
  await expect(page.getByText("B. 2NF: 1")).toBeVisible();
  await page.getByRole("button", { name: "Uitslag op het scherm" }).click();
  await expect(screen.getByRole("list", { name: "Uitslag" })).toContainText("B. 2NF: 1 (100%)");
  await expectNoAxeViolations(page);
  await expectNoAxeViolations(screen);
  await phone.close();
});
