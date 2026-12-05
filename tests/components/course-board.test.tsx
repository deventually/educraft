import { describe, expect, it } from "vitest";
import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { ActivitiesSection } from "~/components/courses/ActivitiesSection";
import type { CourseTools } from "~/lib/registry/courseActions";
import { alignedCourse, ACT1, ACT2, QUIZ, TEST1 } from "../courses/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const REGION = "Lessen en toetsen per week";
/** The week headings of the board, without the headings of the forms below it. */
const weekHeadings = (region: HTMLElement) =>
  within(region.querySelector("ol") as HTMLElement)
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);

const tools: CourseTools = {
  outcome: [],
  activity: [{ slug: "lesson-plan", name: { nl: "Les voorbereiden", en: "Prepare a lesson" } }],
  assessment: [
    { slug: "test-items", name: { nl: "Toetsvragen maken", en: "Write test questions" } },
    { slug: "rubric-builder", name: { nl: "Beoordelingsmodel maken", en: "Create a rubric" } },
  ],
  findings: {},
};

const work = [
  {
    generationId: "g1",
    itemId: QUIZ,
    toolName: { nl: "Toetsvragen maken", en: "Write test questions" },
    itemTitle: "Oefentoets",
    createdAt: "2026-11-02T10:00:00Z",
  },
  {
    generationId: "g2",
    itemId: null,
    toolName: { nl: "Les voorbereiden", en: "Prepare a lesson" },
    itemTitle: null,
    createdAt: "2026-11-03T10:00:00Z",
  },
];

function renderWeek(
  data = alignedCourse(),
  locale = "nl",
  weekDates: string[] | null = null,
  currentWeek: number | null = null,
) {
  const Stub = createRoutesStub([
    {
      id: "root",
      path: "/",
      loader: () => ({ locale, user: null }),
      children: [
        {
          path: "courses/c1",
          Component: () => (
            <ActivitiesSection
              courseId="c1"
              data={data}
              tools={tools}
              work={work}
              weekDates={weekDates}
              currentWeek={currentWeek}
            />
          ),
        },
      ],
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1"]} />);
}

describe("The design board: lessons and tests per week as cards (P27.4, steps 2 and 3)", () => {
  it("shows the course per week, each item with the tools for its kind", async () => {
    renderWeek();
    const region = await screen.findByRole("region", { name: REGION });
    for (const [id, title] of [
      [ACT1, "Les normaliseren"],
      [TEST1, "Eindopdracht"],
      [QUIZ, "Oefentoets"],
    ] as const)
      await openCard(id, title);
    const week2 = within(region).getByRole("heading", { level: 3, name: /Week 2/ });
    expect(week2).toBeInTheDocument();
    expect(
      within(region).getByRole("link", { name: "Les voorbereiden: Les normaliseren" }),
    ).toHaveAttribute("href", `/tools/lesson-plan?course=c1&item=${ACT1}`);
    expect(
      within(region).getByRole("link", { name: "Toetsvragen maken: Eindopdracht" }),
    ).toHaveAttribute("href", `/tools/test-items?course=c1&item=${TEST1}`);
    expect(
      within(region).getByRole("link", { name: "Beoordelingsmodel maken: Oefentoets" }),
    ).toHaveAttribute("href", `/tools/rubric-builder?course=c1&item=${QUIZ}`);
  });

  it("shows linked work at the item it belongs to", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    const quiz = document.getElementById(`item-${QUIZ}`) as HTMLElement;
    expect(within(quiz).queryByText(/Toetsvragen maken · /)).toBeNull();
    const lesson = document.getElementById(`item-${ACT1}`) as HTMLElement;
    expect(within(lesson).queryByText(/Les voorbereiden · /)).toBeNull();
  });

  it("puts items without a week at the bottom", async () => {
    const d = alignedCourse();
    d.assessments[1]!.week = undefined;
    renderWeek(d);
    const region = await screen.findByRole("region", { name: REGION });
    const headings = weekHeadings(region);
    expect(headings.at(-1)).toBe("Zonder week");
  });

  it("says so when no item has a week", async () => {
    renderWeek({ outcomes: [], activities: [], assessments: [] });
    const region = await screen.findByRole("region", { name: REGION });
    expect(within(region).getByText(/Nog geen lessen of toetsen\./)).toBeInTheDocument();
  });

  it("shows the dates of a week when the course has a start date", async () => {
    renderWeek(alignedCourse(), "nl", ["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]);
    const region = await screen.findByRole("region", { name: REGION });
    expect(
      within(region).getByRole("heading", { level: 3, name: /Week 1 · 16.22 nov/ }),
    ).toBeInTheDocument();
  });

  it("marks the current course week", async () => {
    renderWeek(alignedCourse(), "nl", null, 2);
    const region = await screen.findByRole("region", { name: REGION });
    const current = within(region).getByText("Deze week").closest("li") as HTMLElement;
    expect(current).toHaveAttribute("aria-current", "date");
    expect(within(current).getByRole("heading", { level: 3, name: /Week 2/ })).toBeInTheDocument();
  });

  it("marks no week without a current week", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    expect(screen.queryByText("Deze week")).toBeNull();
  });

  it("speaks English", async () => {
    renderWeek(alignedCourse(), "en");
    expect(
      await screen.findByRole("region", { name: "Lessons and tests by week" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Edit\W+Les normaliseren$/ }));
    expect(
      screen.getByRole("link", { name: "Prepare a lesson: Les normaliseren" }),
    ).toBeInTheDocument();
  });

  it("has no a11y violations", async () => {
    const { container } = renderWeek();
    await screen.findByRole("region", { name: REGION });
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("The design board — per discipline (step D)", () => {
  function withDisciplines() {
    const d = alignedCourse();
    d.disciplines = [
      { id: "web", name: "Webtech" },
      { id: "hw", name: "Hardware" },
    ];
    d.activities[0]!.disciplineId = "web";
    d.activities[1]!.disciplineId = "hw";
    return d;
  }

  it("offers no discipline filter when the course has no disciplines", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    expect(screen.queryByRole("combobox", { name: "Toon discipline" })).toBeNull();
  });

  it("shows all disciplines first, and the discipline at each lesson", async () => {
    renderWeek(withDisciplines());
    const filter = await screen.findByRole("combobox", { name: "Toon discipline" });
    expect(filter).toHaveValue("");
    expect(
      within(filter)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Alle disciplines", "Webtech", "Hardware"]);
    const lesson = document.getElementById(`item-${ACT1}`) as HTMLElement;
    expect(within(lesson).getByText("Webtech", { selector: "span" })).toBeVisible();
  });

  it("shows only that discipline's lessons, with the tests, after choosing one", async () => {
    renderWeek(withDisciplines());
    const filter = await screen.findByRole("combobox", { name: "Toon discipline" });
    await userEvent.selectOptions(filter, "Hardware");
    const region = screen.getByRole("region", { name: REGION });
    expect(document.getElementById(`item-${ACT1}`)).toBeNull();
    expect(document.getElementById(`item-${ACT2}`)).not.toBeNull();
    expect(document.getElementById(`item-${QUIZ}`)).not.toBeNull();
    expect(weekHeadings(region)).toEqual(["Week 2", "Week 4"]);
    await userEvent.selectOptions(filter, "Alle disciplines");
    expect(document.getElementById(`item-${ACT1}`)).not.toBeNull();
  });

  it("speaks English", async () => {
    renderWeek(withDisciplines(), "en");
    const filter = await screen.findByRole("combobox", { name: "Show discipline" });
    expect(within(filter).getByRole("option", { name: "All disciplines" })).toBeInTheDocument();
  });

  it("has no a11y violations with the filter", async () => {
    const { container } = renderWeek(withDisciplines());
    await screen.findByRole("combobox", { name: "Toon discipline" });
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("OutcomesSection — tool buttons per outcome (P27.4)", () => {
  it("opens an outcome tool for the course, without an item", async () => {
    const { OutcomesSection } = await import("~/components/courses/OutcomesSection");
    const Stub = createRoutesStub([
      {
        id: "root",
        path: "/",
        loader: () => ({ locale: "nl", user: null }),
        Component: () => (
          <OutcomesSection
            data={alignedCourse()}
            courseId="c1"
            tools={[{ slug: "bloom-by-design", name: { nl: "Technologie kiezen", en: "Choose" } }]}
          />
        ),
      },
    ]);
    const { container } = render(<Stub initialEntries={["/"]} />);
    const links = await screen.findAllByRole("link", { name: /^Technologie kiezen: LU/ });
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "/tools/bloom-by-design?course=c1");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

/** The card of one lesson (step 3), found by its anchor. */
const cardOf = (id: string) => document.getElementById(`item-${id}`) as HTMLElement;
/** Opens a closed card with its own "Bewerken" button. */
async function openCard(id: string, title: string) {
  await userEvent.click(within(cardOf(id)).getByRole("button", { name: named("Bewerken", title) }));
}
/** A button or link named "<action>: <title>" (the title is visually hidden). */
const named = (action: string, title: string) => new RegExp(`^${action}\\W+${title}$`);

describe("A card is closed to read and opens to edit (new design, stuk 8)", () => {
  it("shows a lesson closed: what it is, its goal and where, and a named Bewerken", async () => {
    const d = alignedCourse();
    d.activities[0] = { ...d.activities[0]!, goal: "Je legt 3NF uit.", place: "on-site" };
    const { container } = renderWeek(d);
    await screen.findByRole("region", { name: REGION });
    const card = cardOf(ACT1);
    expect(within(card).getByRole("heading", { level: 4, name: "Les normaliseren" })).toBeVisible();
    expect(within(card).getByText("Je legt 3NF uit.", { selector: "p" })).toBeVisible();
    expect(within(card).getByText("Fysiek", { selector: "span" })).toBeVisible();
    expect(within(card).getByText("LU2", { selector: "span" })).toBeVisible();
    const edit = within(card).getByRole("button", { name: named("Bewerken", "Les normaliseren") });
    expect(edit).toHaveAttribute("aria-expanded", "false");
    expect(within(card).queryByRole("form", { name: "Gegevens van Les normaliseren" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("opens with Bewerken and closes again with Sluiten, as a disclosure", async () => {
    const { container } = renderWeek();
    await screen.findByRole("region", { name: REGION });
    await openCard(ACT1, "Les normaliseren");
    const card = cardOf(ACT1);
    const close = within(card).getByRole("button", { name: named("Sluiten", "Les normaliseren") });
    expect(close).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(close.getAttribute("aria-controls") ?? "");
    expect(panel).toBeVisible();
    expect(
      within(panel as HTMLElement).getByRole("form", { name: "Gegevens van Les normaliseren" }),
    ).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    await userEvent.click(close);
    expect(
      within(card).getByRole("button", { name: named("Bewerken", "Les normaliseren") }),
    ).toHaveFocus();
    expect(panel).not.toBeVisible();
  });

  it("draws the build-up of a lesson as a time bar, with what is still open", async () => {
    const d = alignedCourse();
    d.schedule = { sessionMinutes: 90 };
    d.activities[0] = {
      ...d.activities[0]!,
      methods: [
        { methodId: "retrieval-quiz", minutes: 20 },
        { methodId: "guided-practice", minutes: 40 },
        { methodId: "exit-ticket", minutes: 10 },
      ],
    };
    const { container } = renderWeek(d);
    await screen.findByRole("region", { name: REGION });
    const bar = within(cardOf(ACT1)).getByRole("list", { name: "Opbouw van Les normaliseren" });
    expect(
      within(bar)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      "Ophaalquiz20 min",
      "Begeleid oefenen40 min",
      "Exit ticket / éénminuutbriefje10 min",
      "Nog open20 min",
    ]);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says how far a lesson runs over its length", async () => {
    const d = alignedCourse();
    d.schedule = { sessionMinutes: 45 };
    d.activities[0] = {
      ...d.activities[0]!,
      methods: [{ methodId: "guided-practice", minutes: 50 }],
    };
    renderWeek(d);
    await screen.findByRole("region", { name: REGION });
    expect(within(cardOf(ACT1)).getByText("5 min langer dan de les")).toBeVisible();
  });

  it("has no time bar while no method has minutes", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    expect(within(cardOf(ACT1)).queryByRole("list", { name: /^Opbouw/ })).toBeNull();
  });

  it("offers Geef deze les on a closed lesson with methods", async () => {
    const d = alignedCourse();
    d.activities[0] = { ...d.activities[0]!, methods: [{ methodId: "retrieval-quiz" }] };
    renderWeek(d);
    await screen.findByRole("region", { name: REGION });
    expect(
      within(cardOf(ACT1)).getByRole("link", { name: named("Geef deze les", "Les normaliseren") }),
    ).toHaveAttribute("href", `/courses/c1/lessons/${ACT1}/teach`);
    expect(within(cardOf(ACT2)).queryByRole("link", { name: /Geef deze les/ })).toBeNull();
  });

  it("opens the card the address points at", async () => {
    const Stub = createRoutesStub([
      {
        path: "/courses/c1",
        Component: () => <ActivitiesSection courseId="c1" data={alignedCourse()} tools={tools} />,
      },
    ]);
    render(<Stub initialEntries={[`/courses/c1#item-${TEST1}`]} />);
    await screen.findByRole("region", { name: REGION });
    await waitFor(() =>
      expect(
        within(cardOf(TEST1)).getByRole("button", { name: named("Sluiten", "Eindopdracht") }),
      ).toHaveAttribute("aria-expanded", "true"),
    );
    expect(
      within(cardOf(ACT1)).getByRole("button", { name: named("Bewerken", "Les normaliseren") }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("opens a lesson that was just added, and keeps a card open when it moves to another week", async () => {
    function Board() {
      const [data, setData] = useState(alignedCourse());
      return (
        <>
          <button
            type="button"
            onClick={() =>
              setData((d) => ({
                ...d,
                activities: [
                  ...d.activities.map((a) => (a.id === ACT1 ? { ...a, week: 3 } : a)),
                  { id: "act-new", title: "Nieuwe les", kind: "lesson", outcomeIds: [] },
                ],
              }))
            }
          >
            simulate
          </button>
          <ActivitiesSection courseId="c1" data={data} tools={tools} />
        </>
      );
    }
    const Stub = createRoutesStub([{ path: "/courses/c1", Component: Board }]);
    render(<Stub initialEntries={["/courses/c1"]} />);
    await screen.findByRole("region", { name: REGION });
    await openCard(ACT1, "Les normaliseren");
    await userEvent.click(screen.getByRole("button", { name: "simulate" }));
    expect(
      within(cardOf("act-new")).getByRole("button", { name: named("Sluiten", "Nieuwe les") }),
    ).toBeVisible();
    expect(
      within(cardOf(ACT1)).getByRole("button", { name: named("Sluiten", "Les normaliseren") }),
    ).toBeVisible();
  });

  it("shows a test closed with its kind, weight and what it tests, and opens to its form", async () => {
    const { container } = renderWeek();
    await screen.findByRole("region", { name: REGION });
    const card = cardOf(TEST1);
    expect(within(card).getByText("Summatief", { selector: "span" })).toBeVisible();
    expect(within(card).getByText("100%")).toBeVisible();
    expect(within(card).getByText("LU1 · creëren")).toBeVisible();
    expect(within(card).queryAllByRole("button", { name: "Opslaan" })).toHaveLength(0);
    await openCard(TEST1, "Eindopdracht");
    const save = within(card).getAllByRole("button", { name: "Opslaan" })[0]!;
    expect(save).toBeVisible();
    expect(save.closest("form")?.querySelector('input[name="intent"]')).toHaveValue(
      "update-assessment",
    );
    expect(
      within(card).getByRole("button", { name: /^Verwijderen\W+Eindopdracht$/ }),
    ).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("counts what each week holds next to its heading", async () => {
    renderWeek();
    const region = await screen.findByRole("region", { name: REGION });
    const week2 = within(region).getByRole("heading", { level: 3, name: "Week 2" });
    expect(week2.parentElement).toHaveTextContent("1 opdracht · 1 toets");
    const week1 = within(region).getByRole("heading", { level: 3, name: "Week 1" });
    expect(week1.parentElement).toHaveTextContent("1 les");
  });
});

describe("The lesson as a card (design routes, step 3)", () => {
  it("edits the goal, the week, the place and the outcomes in one form that saves itself", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    await openCard(ACT1, "Les normaliseren");
    const form = within(cardOf(ACT1)).getByRole("form", {
      name: "Gegevens van Les normaliseren",
    });
    expect(within(form).getByText("Wat je hier verandert, slaat vanzelf op.")).toBeVisible();
    expect(form.querySelector('input[name="intent"]')).toHaveValue("update-activity");
    expect(form.querySelector('input[name="id"]')).toHaveValue(ACT1);
    expect(within(form).getByLabelText("Lesdoel")).toHaveAttribute("name", "goal");
    const week = within(form).getByRole("combobox", { name: "Verplaats naar week" });
    expect(week).toHaveValue("1");
    expect(
      within(week)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Zonder week", "Week 1", "Week 2", "Week 3", "Week 4", "Week 5"]);
    const where = within(form).getByRole("group", { name: "Waar" });
    expect(within(where).getByRole("radio", { name: "Niet gezegd" })).toBeChecked();
    expect(within(where).getByRole("radio", { name: "Fysiek" })).toHaveAttribute(
      "value",
      "on-site",
    );
    expect(within(where).getByRole("radio", { name: "Online" })).toHaveAttribute("value", "online");
    const outcomes = within(form).getByRole("group", { name: "Draagt bij aan" });
    expect(
      within(outcomes)
        .getAllByRole("checkbox")
        .map((c) => (c as HTMLInputElement).checked),
    ).toEqual([false, true]);
  });

  it("keeps the title, the kind and the hours under Meer, in the same form", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    await openCard(ACT1, "Les normaliseren");
    const form = within(cardOf(ACT1)).getByRole("form", {
      name: "Gegevens van Les normaliseren",
    });
    const more = within(form).getByText("Meer: titel, soort, uren en vakgebied", { exact: false });
    expect(more.closest("details")).not.toHaveAttribute("open");
    expect(within(form).getByLabelText("Titel")).toHaveValue("Les normaliseren");
    expect(within(form).getByLabelText("Soort")).toHaveValue("lesson");
  });

  it("shows where the lesson is, and the methods, on the card itself", async () => {
    const d = alignedCourse();
    d.activities[0] = {
      ...d.activities[0]!,
      place: "online",
      methods: [{ methodId: "retrieval-quiz", minutes: 10 }],
    };
    renderWeek(d);
    await screen.findByRole("region", { name: REGION });
    expect(within(cardOf(ACT1)).getByText("Online", { selector: "span" })).toBeVisible();
    expect(within(cardOf(ACT1)).getByText("LU2", { selector: "span" })).toBeVisible();
    expect(
      within(within(cardOf(ACT1)).getByRole("list", { name: /^Opbouw/ })).getByText("Ophaalquiz"),
    ).toBeVisible();
    await openCard(ACT1, "Les normaliseren");
    expect(within(cardOf(ACT1)).getByRole("radio", { name: "Online" })).toBeChecked();
  });

  it("puts the tools under Verdiep met, and the made work under Materiaal", async () => {
    const withWork = [
      {
        generationId: "g3",
        itemId: ACT1,
        toolName: { nl: "Les voorbereiden", en: "Prepare a lesson" },
        createdAt: "2026-11-02T10:00:00Z",
      },
    ];
    const Stub = createRoutesStub([
      {
        path: "/courses/c1",
        Component: () => (
          <ActivitiesSection courseId="c1" data={alignedCourse()} tools={tools} work={withWork} />
        ),
      },
    ]);
    const { container } = render(<Stub initialEntries={["/courses/c1"]} />);
    const card = cardOf(ACT1);
    expect(within(card).getByText("Materiaal")).toBeVisible();
    expect(within(card).getByText(/Les voorbereiden · /)).toBeVisible();
    await openCard(ACT1, "Les normaliseren");
    expect(within(card).getByText("Verdiep met:")).toBeVisible();
    await openCard(TEST1, "Eindopdracht");
    expect(within(cardOf(TEST1)).getByText("Verdiep met:")).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("removes a lesson with its own named button", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    await openCard(ACT1, "Les normaliseren");
    const remove = within(cardOf(ACT1)).getByRole("button", {
      name: /^Verwijderen\W+Les normaliseren$/,
    });
    const form = remove.closest("form") as HTMLFormElement;
    expect(form.querySelector('input[name="intent"]')).toHaveValue("remove-activity");
  });

  it("adds a lesson and a test below the weeks", async () => {
    renderWeek();
    const region = await screen.findByRole("region", { name: REGION });
    expect(
      within(region).getByRole("heading", { name: "Les of opdracht toevoegen" }),
    ).toBeVisible();
    expect(within(region).getByRole("heading", { name: "Toets toevoegen" })).toBeVisible();
    expect(within(region).getByRole("button", { name: "Activiteit toevoegen" })).toBeVisible();
  });
});

describe("A method by goal or learning strategy (design routes, step 4)", () => {
  it("offers methods from the catalogue for what the teacher wants to reach, to add in one click", async () => {
    const user = userEvent.setup();
    const { container } = renderWeek();
    await screen.findByRole("region", { name: REGION });
    await openCard(ACT1, "Les normaliseren");
    const card = cardOf(ACT1);
    await user.click(within(card).getByText("Kies een werkvorm bij een doel"));
    const choice = within(card).getByRole("combobox", { name: "Doel of leerstrategie" });
    expect(within(choice).getByRole("group", { name: "Wat wil je bereiken?" })).toBeInTheDocument();
    expect(within(choice).getByRole("group", { name: "Welke leerstrategie?" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /^Voeg toe\W+Demonstratie$/ })).toBeVisible();
    const add = within(card).getByRole("button", { name: /^Voeg toe\W+Begeleid oefenen$/ });
    const form = add.closest("form") as HTMLFormElement;
    expect(form.querySelector('input[name="intent"]')).toHaveValue("add-method");
    expect(form.querySelector('input[name="id"]')).toHaveValue(ACT1);
    expect(form.querySelector('input[name="method"]')).toHaveValue("guided-practice");
    await user.selectOptions(choice, "Ophalen uit het geheugen");
    expect(within(card).getByRole("button", { name: /^Voeg toe\W+Ophaalquiz$/ })).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says that spaced practice is planning, with retrieval methods to use over earlier weeks", async () => {
    const user = userEvent.setup();
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    await openCard(ACT1, "Les normaliseren");
    const card = cardOf(ACT1);
    await user.click(within(card).getByText("Kies een werkvorm bij een doel"));
    await user.selectOptions(
      within(card).getByRole("combobox", { name: "Doel of leerstrategie" }),
      "Gespreid oefenen",
    );
    expect(within(card).getByText(/eerdere weken/)).toBeVisible();
    expect(within(card).getByRole("button", { name: /^Voeg toe\W+Ophaalquiz$/ })).toBeVisible();
  });

  it("is not offered on an assignment, which has no methods", async () => {
    renderWeek();
    await screen.findByRole("region", { name: REGION });
    expect(within(cardOf(ACT2)).queryByText("Kies een werkvorm bij een doel")).toBeNull();
  });
});

describe("DesignBalance: the learning strategies in the design (step 4)", () => {
  async function renderBalance(data = alignedCourse()) {
    const { DesignBalance } = await import("~/components/courses/DesignBalance");
    const { designBalance } = await import("~/lib/courses/balance");
    const Stub = createRoutesStub([
      { path: "/", Component: () => <DesignBalance balance={designBalance(data)} /> },
    ]);
    return render(<Stub initialEntries={["/"]} />);
  }

  it("counts per strategy the lessons that use it, and where they are", async () => {
    const d = alignedCourse();
    d.activities[0] = {
      ...d.activities[0]!,
      place: "on-site",
      methods: [{ methodId: "retrieval-quiz", strategies: ["retrieval"] }],
    };
    const { container } = await renderBalance(d);
    const region = screen.getByRole("region", { name: "Leerstrategieën in je ontwerp" });
    const term = within(region).getByText("Ophalen uit het geheugen");
    expect(term.nextElementSibling).toHaveTextContent("1 les");
    expect(within(region).getByText("Gespreid oefenen").nextElementSibling).toHaveTextContent(
      "nog niet",
    );
    expect(within(region).getByText(/0 online · 1 fysiek · 1 niet gezegd/)).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("draws each count as a bar out of the lessons with methods, for the eye only", async () => {
    const d = alignedCourse();
    d.activities[0] = {
      ...d.activities[0]!,
      methods: [{ methodId: "retrieval-quiz", strategies: ["retrieval"] }],
    };
    d.activities[1] = { ...d.activities[1]!, methods: [{ methodId: "case-discussion" }] };
    await renderBalance(d);
    const region = screen.getByRole("region", { name: "Leerstrategieën in je ontwerp" });
    const count = within(region).getByText("Ophalen uit het geheugen").nextElementSibling;
    const bar = count?.querySelector("[aria-hidden] > span") as HTMLElement;
    expect(bar.style.width).toBe("50%");
  });

  it("says how to fill it while no lesson has methods", async () => {
    await renderBalance();
    expect(screen.getByText(/Nog geen les met werkvormen/)).toBeVisible();
  });
});

describe("ActivitiesSection by size (design routes, step 6)", () => {
  it("shows a single test as its one card: no second test, no lessons (ontwerp per vorm, deel 2)", async () => {
    const d = alignedCourse();
    const { container } = renderWeek({
      ...d,
      size: "test",
      activities: [],
      assessments: [d.assessments[1]!],
    });
    expect(await screen.findByRole("heading", { level: 2, name: "Je toets" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 3, name: "Toets toevoegen" })).toBeNull();
    expect(
      screen.queryByRole("heading", { level: 3, name: "Les of opdracht toevoegen" }),
    ).toBeNull();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("shows a single lesson as its one card: no second lesson, no tests", async () => {
    const d = alignedCourse();
    renderWeek({ ...d, size: "lesson", activities: [d.activities[0]!], assessments: [] });
    expect(await screen.findByRole("heading", { level: 2, name: "Je les" })).toBeTruthy();
    expect(
      screen.queryByRole("heading", { level: 3, name: "Les of opdracht toevoegen" }),
    ).toBeNull();
    expect(screen.queryByRole("heading", { level: 3, name: "Toets toevoegen" })).toBeNull();
  });

  it("lets a single test without its card add one, without weeks", async () => {
    const { container } = renderWeek({
      ...alignedCourse(),
      size: "test",
      activities: [],
      assessments: [],
    });
    expect(await screen.findByRole("heading", { level: 2, name: "Je toets" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 3, name: /^Week/ })).toBeNull();
    expect(
      screen.queryByRole("heading", { level: 3, name: "Les of opdracht toevoegen" }),
    ).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Toets toevoegen" })).toBeTruthy();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("lets a single lesson without its card add one, without weeks or a week to move to", async () => {
    renderWeek({ ...alignedCourse(), size: "lesson", activities: [], assessments: [] });
    expect(await screen.findByRole("heading", { level: 2, name: "Je les" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 3, name: /^Week/ })).toBeNull();
    expect(screen.queryByLabelText("Verplaats naar week")).toBeNull();
    expect(screen.queryByRole("heading", { level: 3, name: "Toets toevoegen" })).toBeNull();
    expect(
      screen.getByRole("heading", { level: 3, name: "Les of opdracht toevoegen" }),
    ).toBeTruthy();
  });

  it("shows a workshop as one list with lessons and tests", async () => {
    renderWeek({ ...alignedCourse(), size: "workshop" });
    expect(await screen.findByRole("heading", { level: 2, name: "Je workshop" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 3, name: /^Week/ })).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Toets toevoegen" })).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 3, name: "Les of opdracht toevoegen" }),
    ).toBeTruthy();
  });
});
