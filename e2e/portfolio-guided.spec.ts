import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";
import { E2E_DOSSIER } from "./seedDossier";
import { storageStateOf } from "./users";

test.use({ storageState: storageStateOf("admin") });

/**
 * Telling per part on the worksheet (BDB/BKE step 2): every part with its questions, answer
 * fields reachable by keyboard and labelled by their question, an empty part that begins with the
 * coach's questions, the all-at-once buttons under one fold, axe finds nothing, and nothing
 * scrolls sideways at 320px. The chapter saves itself, with the answer typed beside it.
 */
test("the worksheet guides writing part by part, by keyboard", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/portfolio");
  await page.getByRole("link", { name: E2E_DOSSIER, exact: true }).first().click();
  await page.waitForURL(/\/portfolio\/[^/?]+$/);
  await page.goto(`${new URL(page.url()).pathname}/outcome/e2e-lu1`);

  // What the anchored lesson's course already says, read only, with the way to the course.
  const facts = page.getByRole("region", { name: "Uit je cursus" });
  await expect(facts.getByText("De student berekent een dosis met breuken.")).toBeVisible();
  await expect(
    facts.getByRole("link", { name: "Klopt iets niet meer? Pas het aan in Rekenen (e2e)" }),
  ).toBeVisible();

  const guided = page.getByRole("region", { name: "Vertel per onderdeel" });
  await expect(guided.getByRole("heading", { name: "Beginsituatie" })).toBeVisible();
  await expect(
    guided.getByRole("button", {
      name: "Begin met de vragen van de coach: Opbouw van de les",
    }),
  ).toBeVisible();
  await expect(
    guided.getByRole("button", { name: "Maak hier een eerste versie van: Beginsituatie" }),
  ).toBeVisible();
  // The whole chapter at once is one fold away: every question, Grill me, the whole chapter.
  await expect(guided.getByRole("button", { name: "Stel alle vragen" })).toBeHidden();
  await guided.getByText("Alle onderdelen tegelijk").click();
  await expect(guided.getByRole("button", { name: "Stel alle vragen" })).toBeVisible();
  await expect(guided.getByRole("button", { name: "Stel het hoofdstuk op" })).toBeVisible();

  const first = page.getByRole("textbox", { name: "Welke groep had je, en wat konden ze al?" });
  await expect(first).toHaveValue("Een tweedejaars klas.");
  await first.focus();
  await page.keyboard.press("Tab");
  const second = page.getByRole("textbox", { name: "Hoe bracht je dat in kaart?" });
  await expect(second).toBeFocused();
  await page.keyboard.type("Met de toets van week 1.");

  await expectNoAxeViolations(page);

  // The chapter saves itself, the answer beside it too: no button, and the cursor stays put.
  const text = page.getByRole("textbox", { name: "Je tekst bij deze leeruitkomst" });
  await text.fill("Mijn groep was een tweedejaars klas.");
  await expect(page.getByText("Nog niet bewaard.")).toBeVisible();
  await expect(page.getByText("Alles is bewaard.")).toBeVisible();
  await expect(text).toBeFocused();
  await page.reload();
  await expect(text).toHaveValue("Mijn groep was een tweedejaars klas.");
  await expect(page.getByRole("textbox", { name: "Hoe bracht je dat in kaart?" })).toHaveValue(
    "Met de toets van week 1.",
  );

  await page.setViewportSize({ width: 320, height: 800 });
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(sideways).toBe(false);
  expect(csp).toEqual([]);
});
