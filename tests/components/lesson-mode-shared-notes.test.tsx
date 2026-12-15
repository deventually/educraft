import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import type { LessonLook } from "~/lib/lessonMode/look";
import { runFromLesson, runReducer } from "~/lib/lessonMode/run";
import { runKey } from "~/components/lessonMode/useLessonRun";

// Seam: the teacher page. Notes the teacher ticks are shared with colleagues who give the same
// course, with the teacher's name (BESLUIT-2026-12-09-1); the rest stays theirs.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: { id: "l1", title: "Normaliseren", methods: [{ methodId: "lecture", minutes: 20 }] },
};
const look: LessonLook = {
  phases: [{ methodId: "lecture", plan: 20, used: 20 }],
  minutes: 20,
  notes: ["Eigen herinnering", "Bibliotheekvoorbeeld werkte goed"],
  statements: [],
};

function teach(extra: Partial<TeachLessonProps>, posted: FormData[] = []) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => <TeachLesson {...props} {...extra} />,
      action: async ({ request }) => {
        const fd = await request.formData();
        posted.push(fd);
        return { ok: true, intent: String(fd.get("intent")) };
      },
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/l1/teach"]} />);
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("notes from colleagues", () => {
  it("shows what colleagues shared on this lesson, with their name, group and date", async () => {
    const { container } = teach({
      colleagues: [
        {
          author: "Eva Bewerker",
          label: "batch 2",
          at: "2026-12-03T10:00:00.000Z",
          notes: ["Bibliotheekvoorbeeld werkte goed"],
        },
        { author: "Olga Eigenaar", at: "2026-11-20T10:00:00.000Z", notes: ["Ging te snel"] },
      ],
    });
    const block = screen.getByRole("region", { name: "Van collega's" });
    expect(
      within(block).getByRole("heading", { name: "Eva Bewerker · batch 2, 3 december" }),
    ).toBeTruthy();
    expect(within(block).getByRole("heading", { name: "Olga Eigenaar, 20 november" })).toBeTruthy();
    expect(block).toHaveTextContent("Bibliotheekvoorbeeld werkte goed");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows no block when nobody shared anything", () => {
    teach({ colleagues: [] });
    expect(screen.queryByRole("region", { name: "Van collega's" })).toBeNull();
  });
});

describe("choosing which notes to share", () => {
  it("keeps every note private unless the teacher ticks it", async () => {
    let r = runReducer(runFromLesson(props.lesson), { type: "start" });
    r = runReducer(r, { type: "note", text: "Eigen herinnering" });
    r = runReducer(r, { type: "note", text: "Bibliotheekvoorbeeld werkte goed" });
    r = runReducer(r, { type: "end" });
    localStorage.setItem(runKey("c1", "l1"), JSON.stringify(r));
    const posted: FormData[] = [];
    const { container } = teach({}, posted);
    const group = await screen.findByRole("group", { name: "Deel met collega's" });
    const boxes = within(group).getAllByRole("checkbox");
    expect(boxes).toHaveLength(2);
    for (const b of boxes) expect(b).not.toBeChecked();
    await userEvent.click(within(group).getByRole("checkbox", { name: /Bibliotheekvoorbeeld/ }));
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Bewaar bij de les" }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]?.get("intent")).toBe("save-run");
    expect(JSON.parse(String(posted[0]?.get("share")))).toEqual([1]);
  });
});

describe("sharing a note from last time later", () => {
  it("marks what is shared and lets the teacher share or take back a note", async () => {
    const posted: FormData[] = [];
    const { container } = teach(
      { last: { id: "run-1", at: "2026-12-01T10:00:00.000Z", look, shared: [1] } },
      posted,
    );
    const last = screen.getByRole("region", { name: /De vorige keer, 1 december/ });
    expect(last).toHaveTextContent("Gedeeld met collega's");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    await userEvent.click(
      within(last).getByRole("button", {
        name: "Niet meer delen: Bibliotheekvoorbeeld werkte goed",
      }),
    );
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(Object.fromEntries(posted[0] ?? [])).toEqual({
      intent: "share-note",
      run: "run-1",
      note: "1",
      shared: "false",
    });
    await userEvent.click(
      within(last).getByRole("button", { name: "Deel met collega's: Eigen herinnering" }),
    );
    await waitFor(() => expect(posted).toHaveLength(2));
    expect(posted[1]?.get("shared")).toBe("true");
  });
});
