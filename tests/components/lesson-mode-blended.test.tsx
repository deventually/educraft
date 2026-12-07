import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: {
    id: "lb1",
    title: "Normaliseren",
    methods: [{ methodId: "guided-practice", minutes: 40 }],
    prepare: { place: "online", methods: [{ methodId: "lecture", note: "kennisclip over ERD's" }] },
    followUp: { methods: [{ methodId: "exit-ticket", minutes: 5 }] },
  },
};

function teach(extra: Partial<TeachLessonProps["lesson"]> = {}) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => <TeachLesson {...props} lesson={{ ...props.lesson, ...extra }} />,
      action: () => ({ ok: true, intent: "save-run" }),
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/lb1/teach"]} />);
}

beforeEach(() => localStorage.clear());

describe("lesson mode for a blended lesson", () => {
  it("shows before the lesson what students already did, and what they do after", async () => {
    const { container } = teach();
    const before = screen.getByRole("region", { name: "Vooraf gedaan door studenten" });
    expect(before).toHaveTextContent("Klassikale uitleg / minicollege");
    expect(before).toHaveTextContent("kennisclip over ERD's");
    expect(before).toHaveTextContent("Online");
    const after = screen.getByRole("region", { name: "Na de les: verwerking" });
    expect(after).toHaveTextContent("Exit ticket");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("keeps the follow-up in view when the lesson is done", () => {
    teach();
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    expect(screen.queryByRole("region", { name: "Vooraf gedaan door studenten" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Rond de les af" }));
    expect(screen.getByRole("region", { name: "Na de les: verwerking" })).toBeTruthy();
  });

  it("shows neither for a lesson of one part", () => {
    teach({ prepare: undefined, followUp: undefined });
    expect(screen.queryByRole("region", { name: "Vooraf gedaan door studenten" })).toBeNull();
    expect(within(document.body).queryByText("Na de les: verwerking")).toBeNull();
  });
});
