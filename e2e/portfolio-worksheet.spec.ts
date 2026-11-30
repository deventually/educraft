import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { E2E_DOSSIER } from "./seedDossier";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("admin") });

/**
 * The worksheet of a learning outcome: the chapter beside every criterion as the assessor reads
 * it. The teacher's own tick saves itself by keyboard and stays after a reload; axe finds
 * nothing, and nothing scrolls sideways at 320px.
 */
test("the worksheet shows the criteria beside the chapter and saves a tick by keyboard", async ({
  page,
}) => {
  const csp = watchCsp(page);
  await page.goto("/portfolio");
  await page.getByRole("link", { name: E2E_DOSSIER, exact: true }).first().click();
  await page.waitForURL(/\/portfolio\/[^/?]+$/);
  await page.goto(`${new URL(page.url()).pathname}/outcome/e2e-lu1`);

  await expect(page.getByRole("textbox", { name: "Je tekst bij deze leeruitkomst" })).toBeVisible();
  const rail = page.getByRole("region", { name: "Door de bril van je assessor" });
  await expect(rail.getByText("0 van 2 aangetoond")).toBeVisible();
  await expectNoAxeViolations(page);

  const tick = rail.getByRole("checkbox", { name: "Ik vind dit aangetoond: criterium 1" });
  await tick.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("Opgeslagen.")).toBeVisible();
  await page.reload();
  await expect(tick).toBeChecked();
  await expect(rail.getByText("1 van 2 aangetoond")).toBeVisible();

  // Back as it was, so other specs find the dossier unchanged.
  await tick.focus();
  await page.keyboard.press("Space");
  await expect(tick).not.toBeChecked();
  await expect(rail.getByText("0 van 2 aangetoond")).toBeVisible();

  await page.setViewportSize({ width: 320, height: 800 });
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(sideways).toBe(false);
  expect(csp).toEqual([]);
});
