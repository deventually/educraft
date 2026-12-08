import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import type { LessonLook } from "~/lib/lessonMode/look";
import { runFromLesson, runReducer } from "~/lib/lessonMode/run";
import { runKey } from "~/components/lessonMode/useLessonRun";

// Seam: the teacher page before a lesson — what the class voted last time with this group, and
// how the other groups did, to compare.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: { id: "l1", title: "Normaliseren", methods: [{ methodId: "lecture", minutes: 20 }] },
};
const look = (label: string, green: number, red: number): LessonLook => ({
  phases: [{ methodId: "lecture", plan: 20, used: 20 }],
  minutes: 20,
  notes: [],
  label,
  statements: [
    { text: "Een sleutel is uniek.", votes: { first: { green, mixed: 0, red } } },
    { text: "Zonder stemmen", first: "green" },
  ],
});

function teach(extra: Partial<TeachLessonProps>) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => <TeachLesson {...props} {...extra} />,
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/l1/teach"]} />);
}

afterEach(() => cleanup());

describe("looking back per group", () => {
  it("shows what this group voted last time, as a share in words", async () => {
    const { container } = teach({
      label: "batch 1",
      last: { at: "2026-12-01T10:00:00.000Z", look: look("batch 1", 6, 4) },
    });
    const last = screen.getByRole("region", { name: /De vorige keer met batch 1, 1 december/ });
    const voted = within(last).getByRole("list", { name: "Wat de klas stemde" });
    expect(voted).toHaveTextContent("Een sleutel is uniek.");
    expect(voted).toHaveTextContent("60% eens, 10 stemmen");
    expect(voted).not.toHaveTextContent("Zonder stemmen");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows how the other groups did, also before the first time with this group", async () => {
    const { container } = teach({
      label: "batch 3",
      last: null,
      others: [
        { label: "batch 2", at: "2026-12-03T10:00:00.000Z", look: look("batch 2", 1, 3) },
        {
          label: null,
          at: "2026-11-20T10:00:00.000Z",
          look: { ...look("x", 2, 2), label: undefined },
        },
      ],
    });
    const others = screen.getByRole("region", { name: "Bij de andere groepen" });
    expect(within(others).getByRole("heading", { name: "batch 2, 3 december" })).toBeTruthy();
    expect(within(others).getByRole("heading", { name: "Zonder groep, 20 november" })).toBeTruthy();
    expect(others).toHaveTextContent("25% eens, 4 stemmen");
    expect(screen.queryByRole("region", { name: /De vorige keer/ })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows after the lesson what the class voted, before it is kept", async () => {
    let r = runReducer(runFromLesson(props.lesson), { type: "start" });
    r = runReducer(r, { type: "prompt", phase: 0, text: "Een sleutel is uniek." });
    r = runReducer(r, { type: "votes", id: 1, round: 1, counts: { green: 6, mixed: 0, red: 4 } });
    r = runReducer(r, { type: "end" });
    localStorage.setItem(runKey("c1", "l1"), JSON.stringify(r));
    teach({});
    expect(await screen.findByText(/60% eens, 10 stemmen/)).toBeInTheDocument();
    localStorage.clear();
  });
});
