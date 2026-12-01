import { describe, it, expect } from "vitest";
import type { ComponentProps } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import Projects from "~/routes/projects._index";

// "Mijn werk" (new design "Helder", piece 2; formerly "Eerder gemaakt", P27.3): search,
// a filter per kind, groups per period, and a preview beside the list with every action.

const gen = {
  id: "abcdef12-3456-7890-abcd-ef1234567890",
  toolSlug: "guided-reflection-backward-design",
  toolName: { nl: "Begeleide Reflectie", en: "Guided Reflection" },
  kind: "lessons" as string | null,
  resumable: true,
  stageId: null,
  model: "claude-sonnet-4-6",
  outputLanguage: "nl",
  outputMarkdown: "# Hallo\n\nInhoud.",
  createdAt: new Date("2026-12-01T09:51:00Z"),
  day: "2026-12-01",
};

type Gen = typeof gen & {
  label?: string;
  entryId?: string;
  earlier?: { id: string; createdAt: Date }[];
  courseLinks?: { courseId: string; courseName: string; itemTitle: string | null }[];
};
type Target = { courseId: string; courseName: string; items: { id: string; title: string }[] };

function renderProjects(
  generations: Gen[],
  dossiers: { id: string; name: string }[] = [],
  courses: Target[] = [],
) {
  // createRoutesStub renders route components without injecting the loaderData
  // prop (that's framework-mode behaviour), so we pass it via a wrapper while
  // still rendering inside the stub's data router (needed for Form/useNavigation).
  const props = {
    loaderData: {
      generations,
      dossiers,
      courses,
      today: "2026-12-01",
      timeZone: "Europe/Amsterdam",
    },
  } as unknown as ComponentProps<typeof Projects>;
  const Stub = createRoutesStub([{ path: "/", Component: () => <Projects {...props} /> }]);
  return render(<Stub initialEntries={["/"]} />);
}

const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const list = () => screen.getByRole("region", { name: "Je werk" });
const preview = () => screen.getByRole("region", { name: (name) => name !== "Je werk" });
const rows = () => within(list()).getAllByRole("button");

const library: Gen[] = [
  { ...gen, id: "a", label: "Lesplan SQL-joins" },
  {
    ...gen,
    id: "b",
    label: "Toetsvragen week 4",
    kind: "tests",
    toolName: { nl: "Toetsvragen maken", en: "Write test items" },
    createdAt: new Date("2026-11-30T08:00:00Z"),
    day: "2026-11-30",
    courseLinks: [{ courseId: "c1", courseName: "Databases 1", itemTitle: null }],
  },
  {
    ...gen,
    id: "c",
    label: "Gesprek over een beoordeling",
    kind: "chats",
    toolName: { nl: "Lastig gesprek oefenen", en: "Practise a hard conversation" },
    outputMarkdown: "Het gesprek.",
    createdAt: new Date("2026-11-02T10:00:00Z"),
    day: "2026-11-02",
  },
];

describe("Mijn werk", () => {
  it("is titled 'Mijn werk' and offers to make something new", () => {
    renderProjects([gen]);
    expect(screen.getByRole("heading", { level: 1, name: "Mijn werk" })).toBeInTheDocument();
    expect(
      screen.getByText("Alles wat je met een tool maakt, staat hier vanzelf."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Iets nieuws maken" })).toHaveAttribute(
      "href",
      "/tools",
    );
  });

  it("links to the help on saved work", () => {
    renderProjects([gen]);
    expect(screen.getByRole("link", { name: "Hoe werkt dit?" })).toHaveAttribute(
      "href",
      "/help/saved-work",
    );
  });

  it("groups the work per period, newest first, with the time or the date on each row", () => {
    renderProjects(library);
    expect(
      within(list())
        .getAllByRole("heading", { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(["Vandaag", "Deze week", "Eerder"]);
    const [a, b, c] = rows();
    expect(a).toHaveTextContent("Lesplan SQL-joins");
    expect(a).toHaveTextContent("Begeleide Reflectie");
    expect(a).toHaveTextContent("10:51");
    expect(b).toHaveTextContent("Toetsvragen maken · Databases 1");
    expect(b).toHaveTextContent(/ma 30 nov/);
    expect(c).toHaveTextContent(/2 nov/);
  });

  it("shows the tool name as the title when a result has no label", () => {
    renderProjects([gen]);
    expect(rows()[0]).toHaveTextContent("Begeleide Reflectie");
  });

  it("previews the newest work beside the list, and the work you pick", async () => {
    const user = userEvent.setup();
    renderProjects(library);
    expect(rows()[0]).toHaveAttribute("aria-current", "true");
    expect(within(preview()).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Lesplan SQL-joins",
    );
    await user.click(rows()[2]!);
    expect(rows()[2]).toHaveAttribute("aria-current", "true");
    expect(rows()[0]).not.toHaveAttribute("aria-current");
    expect(within(preview()).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Gesprek over een beoordeling",
    );
    expect(within(preview()).getByText("Het gesprek.")).toBeInTheDocument();
  });

  it("searches on title, tool and course, and says how many are shown", async () => {
    const user = userEvent.setup();
    renderProjects(library);
    const search = screen.getByRole("searchbox", { name: "Zoek in je werk" });
    await user.type(search, "databases");
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent("Toetsvragen week 4");
    expect(within(list()).getByRole("status")).toHaveTextContent("1 van 3 getoond");
    // The preview follows what is shown.
    expect(within(preview()).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Toetsvragen week 4",
    );
  });

  it("filters on a kind of work with radio pills in a fieldset", async () => {
    const user = userEvent.setup();
    renderProjects(library);
    const filters = screen.getByRole("group", { name: "Toon" });
    expect(within(filters).getByRole("radio", { name: "Alles" })).toBeChecked();
    expect(
      within(filters)
        .getAllByRole("radio")
        .map((r) => r.getAttribute("value")),
    ).toEqual(["all", "lessons", "tests", "reviews", "chats"]);
    await user.click(within(filters).getByRole("radio", { name: "Gesprekken" }));
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent("Gesprek over een beoordeling");
  });

  it("says when nothing is found and shows everything again", async () => {
    const user = userEvent.setup();
    renderProjects(library);
    await user.type(screen.getByRole("searchbox", { name: "Zoek in je werk" }), "xyz");
    expect(screen.getByText("Niets gevonden")).toBeInTheDocument();
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(within(list()).getByRole("status")).toHaveTextContent("0 van 3 getoond");
    await user.click(screen.getByRole("button", { name: "Toon alles" }));
    expect(rows()).toHaveLength(3);
    expect(screen.getByRole("searchbox", { name: "Zoek in je werk" })).toHaveValue("");
  });

  it("offers the export menu, the model and a delete control in the preview (P30.2)", () => {
    renderProjects([gen]);
    expect(within(preview()).getByText("Exporteer")).toBeInTheDocument();
    expect(within(preview()).getByText(/claude-sonnet-4-6/)).toBeInTheDocument();
    expect(within(preview()).getByRole("button", { name: /verwijder/i })).toBeInTheDocument();
  });

  it("offers 'Toevoegen aan dossier' only when the teacher has a dossier (P25)", async () => {
    renderProjects([gen]);
    expect(screen.queryByRole("button", { name: "Toevoegen aan dossier" })).toBeNull();
    const { container } = renderProjects([gen], [{ id: "d1", name: "Mijn BDB" }]);
    expect(screen.getByRole("button", { name: "Toevoegen aan dossier" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Mijn BDB" })).toHaveValue("d1");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("has no a11y violations", async () => {
    // color-contrast is disabled: happy-dom loads no stylesheet, so axe can't compute it.
    const { container } = renderProjects(library);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("has no a11y violations when nothing is found", async () => {
    const user = userEvent.setup();
    const { container } = renderProjects(library);
    await user.type(screen.getByRole("searchbox", { name: "Zoek in je werk" }), "xyz");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Mijn werk — verder gaan", () => {
  it("goes on in the tool the work came from, where it was left", () => {
    renderProjects([gen]);
    expect(within(preview()).getByRole("link", { name: "Ga verder in de tool" })).toHaveAttribute(
      "href",
      `/tools/${gen.toolSlug}?resume=${gen.id}`,
    );
  });

  it("offers no way back when the tool is gone or switched off", () => {
    renderProjects([{ ...gen, resumable: false }]);
    expect(within(preview()).queryByRole("link", { name: "Ga verder in de tool" })).toBeNull();
  });
});

describe("Mijn werk — versies", () => {
  const versioned = {
    ...gen,
    entryId: "v1",
    earlier: [
      { id: "v2", createdAt: new Date("2026-12-01T08:00:00Z") },
      { id: "v1", createdAt: new Date("2026-11-30T08:00:00Z") },
    ],
  };

  it("keeps the versions of one piece of work together, the newest in front", async () => {
    const user = userEvent.setup();
    const { container } = renderProjects([versioned]);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent("3 versies");
    expect(within(preview()).getByText("Versie 3, de nieuwste")).toBeInTheDocument();
    // The earlier versions are folded away under the work they belong to.
    const earlier = within(preview()).getByText("Eerdere versies (2)");
    expect(earlier.closest("details")).not.toHaveAttribute("open");
    await user.click(earlier);
    const v2 = within(preview()).getByRole("listitem", { name: /Versie 2/ });
    expect(within(v2).getByRole("link", { name: "Ga verder vanaf versie 2" })).toHaveAttribute(
      "href",
      `/tools/${gen.toolSlug}?resume=v2`,
    );
    expect(within(v2).getByRole("button", { name: "Verwijder versie 2" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("deletes the whole piece of work with all its versions, after asking", async () => {
    const user = userEvent.setup();
    renderProjects([versioned]);
    await user.click(within(preview()).getByRole("button", { name: "Verwijderen" }));
    expect(
      screen.getByText("Dit werk en alle 3 versies worden definitief verwijderd."),
    ).toBeInTheDocument();
  });

  it("says nothing about versions for work with only one", () => {
    renderProjects([gen]);
    expect(rows()[0]).not.toHaveTextContent(/versies/);
    expect(within(preview()).queryByText(/Eerdere versies/)).toBeNull();
  });
});

describe("Mijn werk — een eigen titel", () => {
  it("lets the teacher give the work a title of their own", async () => {
    const user = userEvent.setup();
    const { container } = renderProjects([{ ...gen, label: "Lesplan SQL-joins", entryId: gen.id }]);
    await user.click(within(preview()).getByRole("button", { name: "Wijzig titel" }));
    const field = within(preview()).getByRole("textbox", { name: "Titel" });
    expect(field).toHaveValue("Lesplan SQL-joins");
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription("Leeg laten: LimeOnIt kiest de titel.");
    expect(within(preview()).getByRole("button", { name: "Bewaar titel" })).toHaveAttribute(
      "type",
      "submit",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    await user.click(within(preview()).getByRole("button", { name: "Annuleer" }));
    expect(within(preview()).queryByRole("textbox", { name: "Titel" })).toBeNull();
    expect(within(preview()).getByRole("button", { name: "Wijzig titel" })).toHaveFocus();
  });
});

describe("Mijn werk — empty", () => {
  it("guides an empty page to the tools, without search or delete", () => {
    renderProjects([]);
    expect(screen.getByRole("heading", { level: 2, name: "Nog geen werk bewaard" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Kies een tool" })).toHaveAttribute("href", "/tools");
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /verwijder/i })).toBeNull();
  });

  it("has no a11y violations on the empty page", async () => {
    const { container } = renderProjects([]);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Mijn werk — course links (P20, 20.4)", () => {
  const courses: Target[] = [
    { courseId: "c1", courseName: "SE jaar 2", items: [{ id: "t1", title: "Eindopdracht" }] },
  ];

  it("offers the link form only when the teacher has a course", () => {
    renderProjects([gen]);
    expect(screen.queryByRole("button", { name: "Koppelen" })).toBeNull();
  });

  it("offers each course, and each of its items, as a link target", async () => {
    const { container } = renderProjects([gen], [], courses);
    const select = screen.getByRole("combobox", { name: "Koppel aan cursus" });
    expect(select).toHaveAttribute("name", "target");
    expect(screen.getByRole("option", { name: "SE jaar 2 — hele cursus" })).toHaveValue("c1");
    expect(screen.getByRole("option", { name: "Eindopdracht" })).toHaveValue("c1::t1");
    expect(screen.getByRole("button", { name: "Koppelen" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows a badge per linked course in the preview, and an unlink button", async () => {
    const linked = {
      ...gen,
      courseLinks: [{ courseId: "c1", courseName: "SE jaar 2", itemTitle: "Eindopdracht" }],
    };
    const { container } = renderProjects([linked], [], courses);
    expect(within(preview()).getByText("SE jaar 2 · Eindopdracht")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ontkoppel van SE jaar 2" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});
