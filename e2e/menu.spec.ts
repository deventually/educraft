import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers";
import { storageStateOf } from "./users";

// The main menu with its submenus (plan "eenvoudiger beheer en navigatie"): a lay user finds
// programmes under Onderwijs, and an admin finds the setup list under Beheer, with its own menu on the side (stuk 11).

test.describe("as a teacher", () => {
  test.use({ storageState: storageStateOf("teacher") });

  test("Onderwijs opens on a click and leads to the programmes", async ({ page }) => {
    await page.goto("/start");
    const nav = page.getByRole("navigation", { name: "Hoofdnavigatie" });
    await nav.getByRole("button", { name: "Onderwijs" }).click();
    await expectNoAxeViolations(page);
    await nav.getByRole("link", { name: "Opleidingen" }).click();
    await expect(page).toHaveURL(/\/programmes$/);
    await expect(nav.getByRole("button", { name: "Onderwijs" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});

test.describe("as an admin", () => {
  test.use({ storageState: storageStateOf("admin") });

  test("Beheer is one link to the overview; the sidebar is its menu", async ({ page }) => {
    await page.goto("/start");
    const nav = page.getByRole("navigation", { name: "Hoofdnavigatie" });
    await nav.getByRole("link", { name: "Beheer" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("list", { name: "Inrichten" })).toBeVisible();
    const side = page.getByRole("navigation", { name: "Beheersecties" });
    await side.getByRole("link", { name: "Tools en modellen" }).click();
    await expect(page).toHaveURL(/\/admin\/tools$/);
    await expect(page.getByRole("heading", { level: 1, name: "Tools en modellen" })).toBeVisible();
    await expect(side.getByRole("link", { name: "Tools en modellen" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expectNoAxeViolations(page);
  });
});
