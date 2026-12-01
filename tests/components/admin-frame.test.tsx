import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import AdminFrame from "~/routes/adminFrame";
import type { RouteConfigEntry } from "@react-router/dev/routes";
import routes from "~/routes";

// Teams and AI-gebruik en kosten are in the menu of Beheer but live outside /admin, because
// teachers use them too. For an admin they keep the Beheer menu on the left (stuk 11);
// a teacher sees the page as before.

const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const health = {
  backup: { state: "off" as const },
  databaseBytes: null,
  freeDiskBytes: null,
  version: "1.2.3",
};

async function renderAt(at: string, admin: object | null) {
  const Stub = createRoutesStub([
    {
      id: "frame",
      Component: AdminFrame,
      loader: () => ({ admin }),
      children: [
        { path: "/teams", Component: () => <h1>Teams</h1> },
        { path: "/usage", Component: () => <h1>AI-gebruik</h1> },
      ],
    },
  ]);
  const view = render(<Stub initialEntries={[at]} />);
  await screen.findByRole("heading", { level: 1 });
  return view;
}

describe("the Beheer menu around Teams and AI use", () => {
  it("keeps the menu of Beheer for an admin, with the page marked current", async () => {
    await renderAt("/teams", { isOwner: false, health, gate: undefined });
    const nav = screen.getByRole("navigation", { name: "Beheersecties" });
    expect(within(nav).getByRole("link", { name: "Teams" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      within(nav).getByRole("link", { name: "Alles werkt · versie 1.2.3" }),
    ).toBeInTheDocument();
  });

  it("does the same on AI use", async () => {
    await renderAt("/usage", { isOwner: false, health, gate: undefined });
    const nav = screen.getByRole("navigation", { name: "Beheersecties" });
    expect(within(nav).getByRole("link", { name: "AI-gebruik en kosten" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("shows a teacher the page alone", async () => {
    await renderAt("/teams", null);
    expect(screen.queryByRole("navigation", { name: "Beheersecties" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Teams" })).toBeInTheDocument();
  });

  it("has no a11y violations", async () => {
    const { container } = await renderAt("/teams", { isOwner: true, health, gate: undefined });
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("the routes", () => {
  it("put the team pages and AI use inside the frame", () => {
    const frames: RouteConfigEntry[] = [];
    const walk = (entries: RouteConfigEntry[]) => {
      for (const e of entries) {
        if (e.file === "routes/adminFrame.tsx") frames.push(e);
        if (e.children) walk(e.children);
      }
    };
    walk(routes);
    const inside = frames.flatMap((f) => (f.children ?? []).map((c) => c.file));
    expect(inside).toEqual(
      expect.arrayContaining([
        "routes/teams._index.tsx",
        "routes/teams.$id.tsx",
        "routes/usage.tsx",
      ]),
    );
  });
});
