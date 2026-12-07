import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { ActivitiesSection } from "~/components/courses/ActivitiesSection";
import type { Activity, CourseData } from "~/lib/courses/types";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const course = (extra: Partial<Activity> = {}): CourseData => ({
  outcomes: [],
  activities: [
    {
      id: "a1",
      title: "Normaliseren",
      week: 2,
      kind: "lesson",
      outcomeIds: [],
      methods: [{ methodId: "guided-practice", minutes: 60 }],
      ...extra,
    },
    { id: "a2", title: "Opdracht datamodel", week: 2, kind: "assignment", outcomeIds: [] },
  ],
  assessments: [],
});

function renderSection(data: CourseData) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id",
      Component: () => <ActivitiesSection data={data} ai={false} />,
      action: () => ({ ok: true, intent: "add-blended-part", message: "ok" }),
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1"]} />);
}

const lessonItem = () => document.getElementById("item-a1") as HTMLElement;
const openLesson = () =>
  fireEvent.click(within(lessonItem()).getByRole("button", { name: /^Bewerken\W+Normaliseren$/ }));
const hidden = (form: HTMLFormElement, name: string) =>
  form.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value;

describe("A blended lesson on its card", () => {
  it("stays one part: only two buttons to add a preparation or follow-up", async () => {
    const { container } = renderSection(course());
    openLesson();
    expect(within(lessonItem()).queryByRole("heading", { name: "Voorbereiding" })).toBeNull();
    const prepare = within(lessonItem()).getByRole("button", { name: "Voorbereiding toevoegen" });
    const form = prepare.closest("form")!;
    expect(hidden(form, "intent")).toBe("add-blended-part");
    expect(hidden(form, "id")).toBe("a1");
    expect(hidden(form, "part")).toBe("prepare");
    expect(within(lessonItem()).getByRole("button", { name: "Verwerking toevoegen" })).toBeTruthy();
    // An assignment has no blended parts.
    const assignment = document.getElementById("item-a2") as HTMLElement;
    expect(
      within(assignment).queryByRole("button", { name: "Voorbereiding toevoegen" }),
    ).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("edits a preparation: its place, its methods with what they are about, and removing it", async () => {
    const { container } = renderSection(
      course({
        prepare: {
          place: "online",
          methods: [{ methodId: "lecture", minutes: 15, note: "kennisclip" }],
        },
      }),
    );
    openLesson();
    const part = within(lessonItem()).getByRole("region", { name: "Voorbereiding" });
    expect(within(part).getByRole("radio", { name: "Online" })).toBeChecked();
    const list = within(part).getByRole("list", { name: "Werkvormen: Voorbereiding" });
    expect(within(list).getByRole("listitem")).toHaveTextContent("kennisclip");
    expect(within(list).getByRole("listitem")).toHaveTextContent("15 min");

    const add = within(part).getByRole("button", { name: /^Werkvorm toevoegen\W+Voorbereiding$/ });
    const form = add.closest("form")!;
    expect(hidden(form, "intent")).toBe("add-blended-method");
    expect(hidden(form, "part")).toBe("prepare");
    expect(within(form).getByLabelText("Waarover (optioneel)")).toHaveAttribute("name", "note");

    const remove = within(part).getByRole("button", {
      name: "Verwijderen: Klassikale uitleg / minicollege",
    });
    expect(hidden(remove.closest("form")!, "intent")).toBe("remove-blended-method");
    const drop = within(part).getByRole("button", { name: "Voorbereiding weghalen" });
    expect(hidden(drop.closest("form")!, "intent")).toBe("remove-blended-part");
    // Only the follow-up is left to add.
    expect(
      within(lessonItem()).queryByRole("button", { name: "Voorbereiding toevoegen" }),
    ).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows the parts on the closed card, around the lesson", () => {
    renderSection(
      course({
        prepare: { place: "online", methods: [{ methodId: "lecture", note: "kennisclip" }] },
        followUp: { methods: [{ methodId: "exit-ticket" }] },
      }),
    );
    const card = lessonItem();
    expect(within(card).getByText(/^Voorbereiding: Klassikale uitleg/)).toHaveTextContent("online");
    expect(within(card).getByText(/^Verwerking: Exit ticket/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Voorbereiding" })).toBeNull();
  });
});

describe("focus after adding or removing a part (WCAG 2.4.3)", () => {
  it("moves to the new part's heading, and back to its add button after removing it", async () => {
    let data = course();
    const Stub = createRoutesStub([
      {
        path: "/courses/:id",
        Component: () => <ActivitiesSection data={data} ai={false} />,
        action: async ({ request }) => {
          const fd = await request.formData();
          const intent = String(fd.get("intent"));
          const lesson = data.activities[0]!;
          data = {
            ...data,
            activities: [
              intent === "add-blended-part"
                ? { ...lesson, prepare: {} }
                : { ...lesson, prepare: undefined },
              ...data.activities.slice(1),
            ],
          };
          return { ok: true, intent, id: "a1", part: "prepare", message: "ok" };
        },
      },
    ]);
    render(<Stub initialEntries={["/courses/c1"]} />);
    openLesson();
    fireEvent.click(within(lessonItem()).getByRole("button", { name: "Voorbereiding toevoegen" }));
    const heading = await screen.findByRole("heading", { name: "Voorbereiding" });
    await waitFor(() => expect(heading).toHaveFocus());
    fireEvent.click(within(lessonItem()).getByRole("button", { name: "Voorbereiding weghalen" }));
    const add = await screen.findByRole("button", { name: "Voorbereiding toevoegen" });
    await waitFor(() => expect(add).toHaveFocus());
  });
});
