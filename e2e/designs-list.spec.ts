import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("teacher") });

/**
 * The list of designs (design routes, part 4): a workshop shows its size and can be filtered,
 * duplicated, archived, restored and deleted after a confirmation; axe finds nothing and nothing
 * scrolls sideways at 320px.
 */
test("a design in the list is duplicated, archived, restored and deleted", async ({ page }) => {
  const csp = watchCsp(page);
  const name = `Pitchen ${Date.now()}`;
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill(name);
  await page.getByRole("radio", { name: "Een workshop" }).check();
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);

  await page.goto("/courses?size=workshop");
  const list = page.getByRole("list", { name: "Jouw ontwerpen" });
  const rowOf = (design: string) =>
    list
      .getByRole("listitem")
      .filter({ has: page.getByRole("link", { name: design, exact: true }) });
  const row = rowOf(name);
  await expect(row.getByText(/^Workshop · /)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Workshops \(\d+\)$/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expectNoAxeViolations(page);

  await row.getByRole("button", { name: `Dupliceren: ${name}`, exact: true }).click();
  const copy = `${name} (kopie)`;
  await expect(list.getByRole("link", { name: copy })).toBeVisible();

  await row.getByRole("button", { name: `Archiveren: ${name}`, exact: true }).click();
  const archive = page.getByRole("region", { name: /^Archief \(\d+\)$/ });
  await expect(archive.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(list.getByRole("link", { name, exact: true })).toHaveCount(0);
  await expectNoAxeViolations(page);

  await archive.getByRole("button", { name: `Terugzetten: ${name}`, exact: true }).click();
  await expect(list.getByRole("link", { name, exact: true })).toBeVisible();

  await rowOf(copy)
    .getByRole("button", { name: `Verwijderen: ${copy}` })
    .click();
  const dialog = page.getByRole("dialog", { name: "Ontwerp verwijderen?" });
  await dialog.getByRole("button", { name: "Verwijderen" }).click();
  await expect(list.getByRole("link", { name: copy })).toHaveCount(0);

  await page.setViewportSize({ width: 320, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
});

/** An archived design says so on its own page, and goes back to the list from there. */
test("an archived design is put back from its own page", async ({ page }) => {
  const name = `Archief ${Date.now()}`;
  await page.goto("/courses");
  await page.getByRole("button", { name: "Nieuw ontwerp" }).first().click();
  await page.getByLabel("Naam", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Ontwerp aanmaken" }).click();
  await page.waitForURL(/\/courses\/[^/?]+$/);
  await page.goto("/courses");
  await page.getByRole("button", { name: `Archiveren: ${name}`, exact: true }).click();
  const archive = page.getByRole("region", { name: /^Archief \(\d+\)$/ });
  await archive.getByRole("link", { name, exact: true }).click();

  const notice = page.getByRole("region", { name: "Dit ontwerp staat in het archief" });
  await expect(notice).toBeVisible();
  await expectNoAxeViolations(page);
  await notice.getByRole("button", { name: "Terugzetten" }).click();
  await expect(notice).toHaveCount(0);

  await page.goto("/courses");
  const list = page.getByRole("list", { name: "Jouw ontwerpen" });
  await expect(list.getByRole("link", { name, exact: true })).toBeVisible();
});
