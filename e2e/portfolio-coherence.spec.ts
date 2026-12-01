import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

// The dossier is off by default for a teacher; an admin always has it.
test.use({ storageState: storageStateOf("admin") });

/**
 * De rode draad (BDB/BKE step 7) sits in Inleveren. A new dossier has no chapters yet, so the
 * button waits and says why; axe finds nothing.
 */
test("Inleveren offers de rode draad, which waits for two chapters", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/portfolio");
  await page.getByLabel("Naam", { exact: true }).fill("Rode draad (e2e)");
  await page.getByRole("button", { name: "Dossier aanmaken" }).click();
  await page.waitForURL(/\/portfolio\/([^/]+)\/start/);
  const id = new URL(page.url()).pathname.split("/")[2];

  await page.goto(`/portfolio/${id}?tab=finish`);
  const region = page.getByRole("region", { name: "De rode draad", exact: true });
  await expect(region).toBeVisible();
  await expect(region.getByRole("button", { name: "Zoek tegenstrijdigheden" })).toBeDisabled();
  await expect(region.getByText(/zodra minstens twee hoofdstukken tekst hebben/)).toBeVisible();
  await expectNoAxeViolations(page);
  expect(csp).toEqual([]);
});
