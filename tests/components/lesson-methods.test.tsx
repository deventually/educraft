import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { expectAiCallId } from "../helpers/aiCall";
import { ActivitiesSection } from "~/components/courses/ActivitiesSection";
import type { MethodsProposal } from "~/lib/courses/designMethods";
import type { CourseData } from "~/lib/courses/types";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const course = (extra: Partial<CourseData> = {}): CourseData => ({
  outcomes: [{ id: "lo1", text: "De student normaliseert een datamodel." }],
  activities: [
    {
      id: "a1",
      title: "Normaliseren",
      week: 2,
      kind: "lesson",
      goal: "De student brengt een datamodel naar de derde normaalvorm.",
      outcomeIds: ["lo1"],
    },
    { id: "a2", title: "Opdracht datamodel", week: 2, kind: "assignment", outcomeIds: [] },
  ],
  assessments: [],
  ...extra,
});

const proposal: MethodsProposal = {
  activityId: "a1",
  lessonMinutes: 90,
  methods: [
    {
      key: "m1",
      methodId: "retrieval-quiz",
      minutes: 10,
      note: "ophaalquiz over de ERD's van vorige week",
      strategies: ["retrieval", "spaced"],
      why: "Studenten halen de ERD's op voordat ze die normaliseren.",
      source: "strategy",
    },
    {
      key: "m2",
      methodId: "guided-practice",
      minutes: 75,
      note: "normaliseren van een webwinkelmodel",
      strategies: [],
      why: "Zo oefenen ze wat het lesdoel vraagt.",
    },
    {
      key: "m3",
      methodId: "exit-ticket",
      minutes: 10,
      strategies: ["retrieval"],
      why: "Laat zien of het lesdoel gehaald is.",
      source: "goal",
    },
  ],
  totalMinutes: 95,
  overBy: 5,
};

type Answer = Record<string, unknown>;

function renderSection(data: CourseData, opts: { ai?: boolean; answer?: Answer } = {}) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id",
      Component: () => <ActivitiesSection data={data} ai={opts.ai ?? true} />,
      action: () =>
        opts.answer ?? { ok: true, intent: "propose-methods", proposal, clipped: false },
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1"]} />);
}

const lessonItem = () => document.getElementById("item-a1") as HTMLElement;
/** The lesson card is closed to read; its methods are edited open (stuk 8). */
const openLesson = () =>
  fireEvent.click(within(lessonItem()).getByRole("button", { name: /^Bewerken\W+Normaliseren$/ }));

// Seam: the rendered lesson list, posting to a stub of the course page's action.
describe("Methods of a lesson", () => {
  it("shows the methods a lesson has, with minutes and learning strategies", async () => {
    const data = course();
    data.activities[0] = {
      ...data.activities[0]!,
      methods: [
        { methodId: "retrieval-quiz", minutes: 10, note: "ERD's", strategies: ["retrieval"] },
        { methodId: "exit-ticket" },
      ],
    };
    const { container } = renderSection(data, { ai: false });
    openLesson();
    const list = within(lessonItem()).getByRole("list", { name: "Werkvormen" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Ophaalquiz");
    expect(rows[0]).toHaveTextContent("10 min");
    expect(rows[0]).toHaveTextContent("Ophalen uit het geheugen");
    expect(rows[0]).toHaveTextContent("ERD's");
    expect(rows[1]).toHaveTextContent("Exit ticket");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("lets the teacher add a method from the catalogue and take one out, without AI", async () => {
    const data = course();
    data.activities[0] = { ...data.activities[0]!, methods: [{ methodId: "retrieval-quiz" }] };
    const { container } = renderSection(data, { ai: false });
    openLesson();
    const add = within(lessonItem()).getByRole("button", { name: "Werkvorm toevoegen" });
    const form = add.closest("form")!;
    expect(form.querySelector<HTMLInputElement>('input[name="intent"]')?.value).toBe("add-method");
    expect(form.querySelector<HTMLInputElement>('input[name="id"]')?.value).toBe("a1");
    const select = within(form).getByLabelText("Werkvorm") as HTMLSelectElement;
    expect(select.name).toBe("method");
    expect(select.querySelectorAll("optgroup")).toHaveLength(5);
    expect(select.querySelectorAll("option")).toHaveLength(50);
    expect(within(form).getByLabelText("Minuten")).toHaveAttribute("name", "minutes");
    const remove = within(lessonItem()).getByRole("button", { name: "Verwijderen: Ophaalquiz" });
    const removeForm = remove.closest("form")!;
    expect(removeForm.querySelector<HTMLInputElement>('input[name="intent"]')?.value).toBe(
      "remove-method",
    );
    expect(removeForm.querySelector<HTMLInputElement>('input[name="method"]')?.value).toBe(
      "retrieval-quiz",
    );
    const assignment = document.getElementById("item-a2") as HTMLElement;
    expect(within(assignment).queryByRole("button", { name: "Werkvorm toevoegen" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers a proposal for a lesson, not for an assignment, and only with the wizard on", async () => {
    renderSection(course());
    openLesson();
    const ask = within(lessonItem()).getByRole("button", { name: "Werkvormen voorstellen" });
    const form = ask.closest("form")!;
    expect(form.querySelector<HTMLInputElement>('input[name="intent"]')?.value).toBe(
      "propose-methods",
    );
    expect(form.querySelector<HTMLInputElement>('input[name="id"]')?.value).toBe("a1");
    await expectAiCallId(ask);
    const wishes = within(form).getByLabelText("Wensen voor deze les") as HTMLTextAreaElement;
    expect(wishes.required).toBe(false);
    expect(wishes.maxLength).toBe(500);
    // The course has no lesson length yet: it is asked here.
    expect(within(form).getByLabelText("Hoe lang duurt de les? (minuten)")).toHaveAttribute(
      "name",
      "minutes",
    );
    const assignment = document.getElementById("item-a2") as HTMLElement;
    expect(within(assignment).queryByRole("button", { name: "Werkvormen voorstellen" })).toBeNull();
  });

  it("does not ask the lesson length again when the schedule has it, nor offer AI when off", () => {
    const { unmount } = renderSection(course({ schedule: { sessionMinutes: 90 } }));
    openLesson();
    expect(within(lessonItem()).queryByLabelText("Hoe lang duurt de les? (minuten)")).toBeNull();
    unmount();
    renderSection(course(), { ai: false });
    openLesson();
    expect(
      within(lessonItem()).queryByRole("button", { name: "Werkvormen voorstellen" }),
    ).toBeNull();
  });

  it("shows the proposal to tick and edit, with the reason and where it rests on", async () => {
    const { container } = renderSection(course());
    openLesson();
    fireEvent.click(within(lessonItem()).getByRole("button", { name: "Werkvormen voorstellen" }));
    const review = await screen.findByRole("form", {
      name: "Voorstel: werkvormen voor Normaliseren",
    });
    expect(review.querySelector<HTMLInputElement>('input[name="intent"]')?.value).toBe(
      "apply-methods",
    );
    expect(review.querySelector<HTMLInputElement>('input[name="id"]')?.value).toBe("a1");
    const picks = within(review).getAllByRole("checkbox");
    expect(picks.map((p) => (p as HTMLInputElement).name)).toEqual([
      "m1.pick",
      "m2.pick",
      "m3.pick",
    ]);
    for (const p of picks) expect(p).toBeChecked();
    expect(within(review).getByRole("checkbox", { name: "Ophaalquiz" })).toBeInTheDocument();
    const minutes = within(review).getAllByLabelText("Minuten") as HTMLInputElement[];
    expect(minutes.map((m) => m.value)).toEqual(["10", "75", "10"]);
    expect(within(review).getAllByLabelText("Waar gaat het over?")[0]).toHaveValue(
      "ophaalquiz over de ERD's van vorige week",
    );
    const strategies = [
      ...review.querySelectorAll<HTMLInputElement>('input[name="m1.strategies"]'),
    ];
    expect(strategies.map((s) => s.value)).toEqual(["retrieval", "spaced"]);
    expect(review).toHaveTextContent("Gespreid oefenen");
    expect(review).toHaveTextContent("Waarop dit rust: de leerstrategie van deze werkvorm.");
    expect(review).toHaveTextContent("Voorstel van de app, zonder bron.");
    expect(review).toHaveTextContent("Samen 95 van 90 minuten");
    expect(review).toHaveTextContent("5 minuten langer dan de les");
    expect(within(review).getByRole("button", { name: "In de les zetten" })).toHaveAttribute(
      "type",
      "submit",
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /Voorstel: werkvormen/ })).toHaveFocus(),
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("leaves the proposal with Niet nu, and focus returns to where the teacher asked", async () => {
    renderSection(course());
    openLesson();
    fireEvent.click(within(lessonItem()).getByRole("button", { name: "Werkvormen voorstellen" }));
    const review = await screen.findByRole("form", { name: /Voorstel: werkvormen/ });
    fireEvent.click(within(review).getByRole("button", { name: "Niet nu" }));
    expect(screen.queryByRole("form", { name: /Voorstel: werkvormen/ })).toBeNull();
    const ask = within(lessonItem()).getByText("Werkvormen laten voorstellen", {
      selector: "summary",
    });
    await waitFor(() => expect(ask).toHaveFocus());
  });

  it("says what the AI needs at the lesson that asked, when it proposed nothing", async () => {
    renderSection(course(), {
      answer: { ok: false, intent: "propose-methods", error: "x", notes: "Wat is het lesdoel?" },
    });
    openLesson();
    fireEvent.click(within(lessonItem()).getByRole("button", { name: "Werkvormen voorstellen" }));
    expect(await within(lessonItem()).findByText("Wat is het lesdoel?")).toBeVisible();
  });
});
