import { describe, expect, it } from "vitest";
import type { ComponentProps } from "react";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import Start from "~/routes/start";

type Data = ComponentProps<typeof Start>["loaderData"];

const base: Data = {
  begin: { canDesign: true, tools: {} },
  query: "",
  course: null,
  results: [],
  courses: [],
  week: { findings: [], recent: [] },
  teacherWeek: null,
  startDateHint: null,
  checkin: false,
  supervision: null,
};

const full: Data = {
  ...base,
  courses: [
    { id: "c1", name: "Databases", size: "course", findings: 2 },
    { id: "c2", name: "Klantgesprek", size: "workshop", findings: 0 },
  ],
  week: {
    findings: [
      { courseId: "c1", courseName: "Databases", text: "Leeruitkomst 1 wordt niet getoetst." },
    ],
    recent: [
      {
        id: "g1",
        toolName: { nl: "Rubric maken", en: "Build a rubric" },
        createdAt: new Date("2026-11-04T10:00:00Z"),
      },
    ],
  },
};

function renderStart(data: Data, locale: "nl" | "en" = "nl") {
  const props = { loaderData: data } as unknown as ComponentProps<typeof Start>;
  const Stub = createRoutesStub([
    {
      id: "root",
      path: "/",
      loader: () => ({ locale, user: null }),
      children: [{ path: "start", Component: () => <Start {...props} /> }],
    },
  ]);
  return render(<Stub initialEntries={["/start"]} />);
}

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

describe("Start (P27.3)", () => {
  it("shows the pilot check-in right under the question box, only when it is due", async () => {
    const { unmount } = renderStart(base);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("region", { name: /hoe gaat de pilot/i })).toBeNull();
    unmount();
    renderStart({ ...base, checkin: true });
    expect(await screen.findByRole("region", { name: /hoe gaat de pilot/i })).toBeInTheDocument();
  });

  it("shows the blocks in order: the doors, the question box, this week, your courses", async () => {
    renderStart(full);
    await screen.findByRole("heading", { level: 1, name: "Waar begin je mee?" });
    const headings = [
      ...screen.getAllByRole("heading", { level: 1 }),
      ...screen.getAllByRole("heading", { level: 2 }),
    ]
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      .map((h) => h.textContent);
    expect(headings.slice(0, 4)).toEqual([
      "Waar begin je mee?",
      "Waar wil je mee aan de slag?",
      "Deze week",
      "Mijn ontwerpen",
    ]);
  });

  it("asks with a GET form whose field is labelled, with an optional course", async () => {
    renderStart(full);
    const field = await screen.findByLabelText("Waar wil je mee aan de slag?");
    expect(field).toHaveAttribute("name", "q");
    const form = field.closest("form");
    expect(form).toHaveAttribute("method", "get");
    const course = screen.getByLabelText("Voor cursus (optioneel)");
    expect(
      within(course)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Geen cursus", "Databases", "Klantgesprek"]);
  });

  it("links each result with the chosen course", async () => {
    renderStart({
      ...full,
      query: "rubric",
      course: "c1",
      results: [
        {
          slug: "rubric-builder",
          name: { nl: "Rubric maken", en: "Build a rubric" },
          tagline: { nl: "Een rubric.", en: "A rubric." },
          icon: "grid",
        },
      ],
    });
    const link = await screen.findByRole("link", { name: /Een rubric\./ });
    expect(link).toHaveAttribute("href", "/tools/rubric-builder?course=c1");
  });

  it("says so when nothing matches, with a way to all tools", async () => {
    renderStart({ ...full, query: "xyzzy" });
    expect(await screen.findByText(/Geen tool gevonden/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Alle tools" })[0]).toHaveAttribute(
      "href",
      "/tools",
    );
  });

  it("lists open findings and recent work this week, and each course with its findings", async () => {
    renderStart(full);
    const week = await screen.findByRole("region", { name: "Deze week" });
    expect(
      within(week).getByRole("link", { name: /Leeruitkomst 1 wordt niet getoetst/ }),
    ).toHaveAttribute("href", "/courses/c1?tab=check");
    expect(within(week).getByRole("link", { name: /Rubric maken/ })).toHaveAttribute(
      "href",
      "/projects",
    );
    const list = screen.getByRole("region", { name: "Mijn ontwerpen" });
    expect(within(list).getByRole("link", { name: /Databases/ })).toHaveAttribute(
      "href",
      "/courses/c1",
    );
    expect(within(list).getByText("2 aandachtspunten")).toBeInTheDocument();
    // Each design says what it is (design routes, part 4), and the list leads to all of them.
    expect(within(list).getByRole("link", { name: /Klantgesprek/ })).toHaveTextContent("Workshop");
    expect(within(list).getByRole("link", { name: "Alle ontwerpen" })).toHaveAttribute(
      "href",
      "/courses",
    );
  });

  it("offers 'Mijn werk' and all tools from Start", async () => {
    renderStart(full);
    expect(await screen.findByRole("link", { name: "Mijn werk" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(screen.getAllByRole("link", { name: "Alle tools" })[0]).toHaveAttribute(
      "href",
      "/tools",
    );
  });

  it("shows only the question box and 'Maak je eerste cursus' without a course", async () => {
    renderStart(base);
    expect(await screen.findByRole("link", { name: "Maak je eerste cursus" })).toHaveAttribute(
      "href",
      "/courses",
    );
    expect(screen.getByText(/OER/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Deze week" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Mijn ontwerpen" })).toBeNull();
    expect(screen.queryByLabelText("Voor cursus (optioneel)")).toBeNull();
  });

  it("shows no course invitation when courses are switched off", async () => {
    renderStart({ ...base, courses: null });
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("link", { name: "Maak je eerste cursus" })).toBeNull();
  });

  it("renders in English", async () => {
    renderStart(full, "en");
    expect(
      await screen.findByRole("heading", { level: 2, name: "What do you want to work on?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "This week" })).toBeInTheDocument();
  });

  it("has no a11y violations, full and empty", async () => {
    const { container, unmount } = renderStart({
      ...full,
      query: "rubric",
      results: [
        {
          slug: "rubric-builder",
          name: { nl: "Rubric", en: "Rubric" },
          tagline: { nl: "x", en: "x" },
          icon: undefined,
        },
      ],
    });
    await screen.findByRole("heading", { level: 1 });
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    unmount();
    const empty = renderStart(base);
    await screen.findByRole("heading", { level: 1 });
    expect((await axe(empty.container, axeOpts)).violations).toEqual([]);
  });

  it("searches with a placeholder that says what the field is for", async () => {
    renderStart(full);
    expect(await screen.findByLabelText("Waar wil je mee aan de slag?")).toHaveAttribute(
      "placeholder",
      "Zoek een tool",
    );
  });

  it("dates recent work briefly and leads from it to all saved work (Helder)", async () => {
    renderStart(full);
    const week = await screen.findByRole("region", { name: "Deze week" });
    expect(within(week).getByText("4 nov")).toHaveAttribute("datetime", "2026-11-04T10:00:00.000Z");
    expect(within(week).getByRole("link", { name: "Alles in Mijn werk" })).toHaveAttribute(
      "href",
      "/projects",
    );
  });

  it("says in words whether a course has findings, not only in colour (Helder)", async () => {
    renderStart(full);
    const list = await screen.findByRole("region", { name: "Mijn ontwerpen" });
    expect(within(list).getByRole("link", { name: /Klantgesprek/ })).toHaveTextContent(
      "Geen aandachtspunten",
    );
  });

  it("hints at a start date when no course has one (P22.3)", async () => {
    renderStart({ ...full, startDateHint: { courseId: "c1" } });
    const week = await screen.findByRole("region", { name: "Deze week" });
    expect(within(week).getByText(/Zet een startdatum bij je cursus/)).toBeInTheDocument();
    expect(within(week).getByRole("link", { name: "Naar je cursus" })).toHaveAttribute(
      "href",
      "/courses/c1",
    );
  });

  it("shows the teacher's week in place of the findings once a course has dates (P22.3)", async () => {
    renderStart({
      ...full,
      teacherWeek: {
        now: { monday: "2026-11-16", isoWeek: 47, courses: [], undated: [] },
        next: null,
        tools: { outcome: [], activity: [], assessment: [], findings: {} },
      },
    });
    expect(await screen.findByRole("region", { name: "Deze week · week 47" })).toBeInTheDocument();
    expect(screen.getByText("Niets gepland deze week.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Deze week" })).toBeNull();
    expect(screen.getByRole("region", { name: "Mijn ontwerpen" })).toBeInTheDocument();
  });
});

describe("Mijn begeleiding on Start (P38.2)", () => {
  it("shows the block only when the part is on", async () => {
    const { unmount } = renderStart(full);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("heading", { name: "Mijn begeleiding" })).toBeNull();
    unmount();
    renderStart({ ...full, supervision: { tracks: [] } });
    expect(await screen.findByRole("heading", { name: "Mijn begeleiding" })).toBeTruthy();
  });
});
