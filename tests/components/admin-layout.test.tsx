import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import AdminLayout from "~/routes/admin";
import type { AdminHealth } from "~/lib/health";

// Beheer in één lijn (stuk 11): every admin page has the same frame. Left the one menu of
// Beheer, right a title with one line on what the page is for, then the page. The health
// panel lives on the overview only; under the menu one line says whether all is well.

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const fresh: AdminHealth = {
  backup: { state: "ok", at: "2026-12-01T02:00:00.000Z", ageHours: 3 },
  databaseBytes: null,
  freeDiskBytes: null,
  version: "1.2.3",
};

async function renderLayout({
  isOwner = false,
  at = "/admin/users",
  health = fresh,
}: {
  isOwner?: boolean;
  at?: string;
  health?: AdminHealth;
} = {}) {
  const Stub = createRoutesStub([
    {
      path: "/admin",
      Component: AdminLayout,
      loader: () => ({ health, gate: undefined, isOwner }),
      children: [
        { index: true, Component: () => <p>overview</p> },
        { path: "users", Component: () => <p>child</p> },
        { path: "users/:id", Component: () => <h1>Ada</h1> },
      ],
    },
  ]);
  const view = render(<Stub initialEntries={[at]} />);
  await screen.findByRole("navigation", { name: /beheersecties|admin sections/i });
  return view;
}

const sideNav = () => screen.getByRole("navigation", { name: /beheersecties|admin sections/i });

describe("Admin layout: the menu", () => {
  it("opens on the overview, then the sections in four groups", async () => {
    await renderLayout();
    const nav = sideNav();
    expect(within(nav).getByRole("link", { name: "Overzicht en inrichten" })).toHaveAttribute(
      "href",
      "/admin",
    );
    const group = (name: string) =>
      within(within(nav).getByRole("list", { name }))
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(group("Mensen")).toEqual([
      ["Gebruikers", "/admin/users"],
      ["Teams", "/teams"],
    ]);
    expect(group("Organisatie")).toEqual([
      ["Faculteiten en opleidingen", "/admin/organisation"],
      ["Onderwijscontext instelling", "/admin/context"],
    ]);
    expect(group("AI")).toEqual([
      ["Tools en modellen", "/admin/tools"],
      ["Reviewteam", "/admin/agents"],
      ["Anonimiseren", "/admin/privacy"],
      ["AI-gebruik en kosten", "/usage"],
    ]);
    expect(group("Controle")).toEqual([
      ["Mededelingen", "/admin/announcements"],
      ["Feedback en pilot", "/admin/usage"],
      ["Logboek", "/admin/audit"],
    ]);
  });

  it("adds 'Recente fouten' last, for the owner only", async () => {
    await renderLayout({ isOwner: true });
    const links = within(within(sideNav()).getByRole("list", { name: "Controle" })).getAllByRole(
      "link",
    );
    expect(links.at(-1)).toHaveTextContent("Recente fouten");
    expect(links.at(-1)).toHaveAttribute("href", "/admin/errors");
  });

  it("marks only the overview current on the overview, not every admin page", async () => {
    await renderLayout({ at: "/admin" });
    expect(
      within(sideNav())
        .getAllByRole("link")
        .filter((a) => a.getAttribute("aria-current")),
    ).toEqual([within(sideNav()).getByRole("link", { name: "Overzicht en inrichten" })]);
  });

  it("marks the current section", async () => {
    await renderLayout();
    expect(within(sideNav()).getByRole("link", { name: "Gebruikers" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("Admin layout: the status line under the menu", () => {
  it("says in words that all is well, with the version, and links to the overview", async () => {
    await renderLayout();
    expect(
      within(sideNav()).getByRole("link", { name: "Alles werkt · versie 1.2.3" }),
    ).toHaveAttribute("href", "/admin");
  });

  it("says what needs attention when the backup is stale", async () => {
    await renderLayout({ health: { ...fresh, backup: { state: "none" } } });
    expect(
      within(sideNav()).getByRole("link", { name: "Back-up vraagt aandacht · versie 1.2.3" }),
    ).toHaveAttribute("href", "/admin");
  });

  it("no longer puts the health panel above every page", async () => {
    await renderLayout({ health: { ...fresh, backup: { state: "none" } } });
    expect(screen.queryByRole("heading", { name: "Gezondheid" })).toBeNull();
    expect(screen.queryByText(/ouder dan 36 uur/)).toBeNull();
  });
});

describe("Admin layout: the page head", () => {
  it("titles each menu page after its menu item, with its line of explanation", async () => {
    await renderLayout();
    expect(screen.getByRole("heading", { level: 1, name: "Gebruikers" })).toBeInTheDocument();
    expect(screen.getByText("Accounts, rollen en uitnodigingen.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "Beheer" })).toBeNull();
  });

  it("titles the overview too", async () => {
    await renderLayout({ at: "/admin" });
    expect(
      screen.getByRole("heading", { level: 1, name: "Overzicht en inrichten" }),
    ).toBeInTheDocument();
  });

  it("leaves the head to a page below the menu, such as one person", async () => {
    await renderLayout({ at: "/admin/users/u1" });
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Ada"]);
  });

  it("links to the help for administrators", async () => {
    await renderLayout();
    expect(screen.getByRole("link", { name: "Hoe werkt dit?" })).toHaveAttribute(
      "href",
      "/help/admin",
    );
  });

  it("has no a11y violations", async () => {
    const { container } = await renderLayout();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});
