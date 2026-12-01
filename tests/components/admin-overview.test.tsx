import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import AdminOverview from "~/routes/admin._index";
import { setupSteps } from "~/lib/admin/setup";
import type { AdminHealth } from "~/lib/health";

// Beheer → Overzicht en inrichten: where a lay admin starts. On top the next setup step, below it
// the setup list (in which order, what is done), the key numbers and the health of the instance.

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const steps = setupSteps({
  kindChosen: false,
  divisions: 2,
  users: 5,
  teams: 1,
  teamsWithoutMembers: 1,
  programmes: 0,
  programmesWithoutDivision: 0,
  programmesWithoutTeam: 0,
});

const counts = { users: 5, teams: 1, programmes: 0, divisions: 2 };
const health: AdminHealth = {
  backup: { state: "none" },
  databaseBytes: null,
  freeDiskBytes: null,
  version: "1.2.3",
};

function page(stepsShown = steps) {
  const Stub = createRoutesStub([
    {
      path: "/admin",
      Component: () => (
        <AdminOverview
          {...({ loaderData: { steps: stepsShown, counts, health } } as object as Parameters<
            typeof AdminOverview
          >[0])}
        />
      ),
    },
  ]);
  return render(<Stub initialEntries={["/admin"]} />);
}

describe("Beheer overview", () => {
  it("lists the six setup steps in order, each with where to do it", () => {
    page();
    const list = screen.getByRole("list", { name: "Inrichten" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(6);
    expect(items[0]).toHaveTextContent("Kies het woord");
    expect(items[2]).toHaveTextContent("Maak de opleidingen aan");
    // With faculties, a programme is made in its faculty.
    expect(within(items[2]!).getByRole("link")).toHaveAttribute("href", "/admin/organisation");
    expect(items[5]).toHaveTextContent("Koppel elk team aan zijn opleidingen");
  });

  it("gives every step a heading, so a screen reader can jump from step to step", () => {
    page();
    const list = screen.getByRole("list", { name: "Inrichten" });
    expect(within(list).getAllByRole("heading", { level: 3 })).toHaveLength(6);
  });

  it("says per step whether it is done, still to do, or optional", () => {
    page();
    const items = within(screen.getByRole("list", { name: "Inrichten" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Optioneel");
    expect(items[1]).toHaveTextContent("Klaar");
    expect(items[3]).toHaveTextContent("Klaar");
    expect(items[4]).toHaveTextContent("Nog te doen");
  });

  it("puts the next required step on top, with where to do it", () => {
    page();
    const next = screen.getByRole("region", { name: "Maak de opleidingen aan" });
    expect(within(next).getByText("Inrichten · 1 van 4 vaste stappen klaar")).toBeInTheDocument();
    expect(
      within(next).getByRole("link", { name: "Naar Faculteiten en opleidingen" }),
    ).toHaveAttribute("href", "/admin/organisation");
  });

  it("marks that step in the list in words, not by colour alone", () => {
    page();
    const items = within(screen.getByRole("list", { name: "Inrichten" })).getAllByRole("listitem");
    expect(items[2]).toHaveAttribute("aria-current", "step");
    expect(items[2]).toHaveTextContent("Nu aan de beurt");
    expect(items.filter((li) => li.getAttribute("aria-current"))).toHaveLength(1);
  });

  it("says setup is done when every required step is", () => {
    page(steps.map((step) => ({ ...step, done: true })));
    expect(screen.getByRole("region", { name: "Klaar met inrichten" })).toBeInTheDocument();
    expect(screen.queryByText("Nu aan de beurt")).toBeNull();
  });

  it("no longer repeats the menu of Beheer", () => {
    page();
    expect(screen.queryByRole("region", { name: "Alles van Beheer" })).toBeNull();
  });

  it("shows the health of the instance, only here", () => {
    page();
    expect(screen.getByRole("heading", { name: "Gezondheid" })).toBeInTheDocument();
    expect(screen.getByText(/nog geen back-up gemaakt/)).toBeInTheDocument();
  });

  it("starts with the key numbers, each a link to its page", () => {
    page();
    const numbers = screen.getByRole("region", { name: "In cijfers" });
    expect(within(numbers).getByRole("link", { name: "5 gebruikers" })).toHaveAttribute(
      "href",
      "/admin/users",
    );
    expect(within(numbers).getByRole("link", { name: "1 team" })).toHaveAttribute("href", "/teams");
    expect(within(numbers).getByRole("link", { name: "0 opleidingen" })).toHaveAttribute(
      "href",
      "/programmes",
    );
    expect(within(numbers).getByRole("link", { name: "2 faculteiten" })).toHaveAttribute(
      "href",
      "/admin/organisation",
    );
  });

  it("has no a11y violations", async () => {
    const { container } = page();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});
