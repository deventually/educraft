import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import CourseList from "~/routes/courses._index";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

// createRoutesStub doesn't inject loaderData in library mode; pass it through a wrapper.
// biome-ignore lint/suspicious/noExplicitAny: route components take framework-typed props
function renderRoute(Component: ComponentType<any>, loaderData: unknown, entry = "/courses") {
  const Stub = createRoutesStub([
    { path: "/courses", Component: () => <Component loaderData={loaderData} /> },
  ]);
  return render(<Stub initialEntries={[entry]} />);
}

type Size = "course" | "workshop" | "lesson" | "test";
const row = (id: string, name: string, size: Size, more: Record<string, unknown> = {}) => ({
  id,
  name,
  size,
  ownerName: null,
  role: "owner",
  manage: true,
  outcomes: 2,
  findings: 0,
  progress: { complete: 1, total: 3, next: null },
  ...more,
});

const data = (archived: unknown[] = []) => ({
  courses: [
    row("c1", "Databases 1", "course"),
    row("c2", "Klantgesprek voeren", "workshop"),
    row("c3", "Normaliseren", "lesson", {
      ownerName: "Bram",
      role: "co-owner",
    }),
    row("c4", "Eindopdracht", "test", { ownerName: "Bram", role: "editor", manage: false }),
  ],
  archived,
  profiles: [],
});

const list = () => screen.getByRole("list", { name: "Jouw ontwerpen" });
const names = () =>
  within(list())
    .getAllByRole("listitem")
    .map((li) => within(li).getAllByRole("link")[0]!.textContent);

const List = CourseList as unknown as ComponentType<{ loaderData: unknown }>;

/** The list with an action that answers like the real one, for where focus goes afterwards. */
function renderWithAction(loaderData: unknown, answer: (intent: string) => unknown) {
  const Stub = createRoutesStub([
    {
      path: "/courses",
      Component: () => <List loaderData={loaderData} />,
      action: async ({ request }) => answer(String((await request.formData()).get("intent"))),
    },
  ]);
  return render(<Stub initialEntries={["/courses"]} />);
}

// Seam: the rendered list at a URL; rows, filter and actions by role and name (design routes, part 4).
describe("the list of designs (/courses)", () => {
  it("is called Ontwerpen and shows the size of each design", async () => {
    const { container } = renderRoute(CourseList, data());
    expect(screen.getByRole("heading", { level: 1, name: "Ontwerpen" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Nieuw ontwerp" })).toBeVisible();
    const workshop = within(list()).getAllByRole("listitem")[1]!;
    expect(
      within(workshop).getByText("Workshop · 2 leeruitkomsten · 0 aandachtspunten"),
    ).toBeVisible();
    expect(
      within(list()).getByText("Losse les · 2 leeruitkomsten · 0 aandachtspunten"),
    ).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("filters on size with links, the current one marked", async () => {
    const { container } = renderRoute(CourseList, data(), "/courses?size=workshop");
    const filter = screen.getByRole("list", { name: "Toon" });
    const links = within(filter).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Alle (4)",
      "Cursussen (1)",
      "Workshops (1)",
      "Lessen (1)",
      "Toetsen (1)",
    ]);
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/courses",
      "/courses?size=course",
      "/courses?size=workshop",
      "/courses?size=lesson",
      "/courses?size=test",
    ]);
    expect(within(filter).getByRole("link", { name: "Workshops (1)" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(names()).toEqual(["Klantgesprek voeren"]);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows all designs without a filter, and says so when a size has none", async () => {
    renderRoute(CourseList, data());
    expect(names()).toEqual(["Databases 1", "Klantgesprek voeren", "Normaliseren", "Eindopdracht"]);
    expect(screen.getByRole("link", { name: "Alle (4)" })).toHaveAttribute("aria-current", "true");

    const one = { ...data(), courses: [row("c1", "Databases 1", "course")] };
    renderRoute(CourseList, one, "/courses?size=test");
    expect(screen.getByText("Je hebt geen losse toetsen in je lijst.")).toBeVisible();
  });

  it("offers duplicate, archive and delete per row, as far as the viewer may", async () => {
    renderRoute(CourseList, data());
    const actions = (name: string) => {
      const li = within(list())
        .getAllByRole("listitem")
        .find((l) => within(l).queryByRole("link", { name }))!;
      return within(li)
        .queryAllByRole("button")
        .map((b) => b.getAttribute("aria-label"));
    };
    expect(actions("Databases 1")).toEqual([
      "Dupliceren: Databases 1",
      "Archiveren: Databases 1",
      "Verwijderen: Databases 1",
    ]);
    // A co-owner duplicates and archives; only the owner deletes.
    expect(actions("Normaliseren")).toEqual([
      "Dupliceren: Normaliseren",
      "Archiveren: Normaliseren",
    ]);
    // An editor does none of it.
    expect(actions("Eindopdracht")).toEqual([]);
  });

  it("asks before it deletes, and points to archiving instead", async () => {
    const user = userEvent.setup();
    renderRoute(CourseList, data());
    await user.click(screen.getByRole("button", { name: "Verwijderen: Databases 1" }));
    const dialog = screen.getByRole("dialog", { name: "Ontwerp verwijderen?" });
    expect(within(dialog).getByText(/Kies dan Archiveren/)).toBeVisible();
  });

  it("lists archived designs apart, to open, restore or delete", async () => {
    const { container } = renderRoute(
      CourseList,
      data([
        { id: "a1", name: "Oude workshop", size: "workshop", owner: true, manage: true },
        { id: "a2", name: "Van Bram", size: "course", owner: false, manage: true },
      ]),
    );
    const archive = screen.getByRole("region", { name: "Archief (2)" });
    expect(within(archive).getByRole("link", { name: "Oude workshop" })).toHaveAttribute(
      "href",
      "/courses/a1",
    );
    expect(within(archive).getByText("Workshop")).toBeVisible();
    expect(
      within(archive)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual([
      "Terugzetten: Oude workshop",
      "Verwijderen: Oude workshop",
      "Terugzetten: Van Bram",
    ]);
    expect(names()).not.toContain("Oude workshop");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("puts focus on the list heading after archiving or restoring, not on the page (WCAG 2.4.3)", async () => {
    const user = userEvent.setup();
    const archived = [{ id: "a1", name: "Oud", size: "course", owner: true, manage: true }];
    renderWithAction(data(archived), (intent) => ({ ok: true, intent, message: "Klaar." }));
    await user.click(screen.getByRole("button", { name: "Archiveren: Databases 1" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 2, name: "Jouw ontwerpen" })).toHaveFocus(),
    );
    await user.click(screen.getByRole("button", { name: "Terugzetten: Oud" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 2, name: "Jouw ontwerpen" })).toHaveFocus(),
    );
  });

  it("puts focus on the archive heading when the last design was archived", async () => {
    const user = userEvent.setup();
    const one = {
      ...data([{ id: "a1", name: "Oud", size: "course", owner: true, manage: true }]),
      courses: [],
    };
    renderWithAction(one, (intent) => ({ ok: true, intent: intent, message: "Klaar." }));
    await user.click(screen.getByRole("button", { name: "Verwijderen: Oud" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Ontwerp verwijderen?" })).getByRole("button", {
        name: "Verwijderen",
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 2, name: "Archief (1)" })).toHaveFocus(),
    );
  });
});
