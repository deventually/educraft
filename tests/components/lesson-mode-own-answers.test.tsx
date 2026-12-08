import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import { LiveVoteBox } from "~/components/lessonMode/LiveVoteBox";
import { PresenterScreen } from "~/components/lessonMode/PresenterScreen";
import { ToastProvider } from "~/components/Toast";
import { runKey } from "~/components/lessonMode/useLessonRun";
import { FakeChannel } from "../helpers/fakeChannel";

// Seams: a statement with the teacher's own answers instead of the colours — added on the
// teacher page, voted on live, shown on the presenter screen, and kept with the lesson.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: { id: "l1", title: "Normaliseren", methods: [{ methodId: "lecture", minutes: 20 }] },
};

function teach(extra: Partial<TeachLessonProps> = {}) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => (
        <ToastProvider>
          <TeachLesson {...props} {...extra} />
        </ToastProvider>
      ),
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/l1/teach"]} />);
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 503 })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("own answers on the teacher page", () => {
  it("adds a statement with Ja / Nee, without the colours to tap", async () => {
    const { container } = teach();
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    const region = screen.getByRole("region", { name: "Stellingen" });
    fireEvent.change(within(region).getByLabelText("Stelling of vraag"), {
      target: { value: "Is dit in 3NF?" },
    });
    fireEvent.click(within(region).getByText("Eigen antwoorden in plaats van kleuren"));
    fireEvent.click(within(region).getByRole("button", { name: "Ja / Nee" }));
    expect(within(region).getByLabelText("Antwoorden, één per regel")).toHaveValue("Ja\nNee");
    fireEvent.click(within(region).getByRole("button", { name: "Toevoegen" }));
    expect(within(region).getByText("A. Ja · B. Nee")).toBeInTheDocument();
    expect(within(region).queryByRole("group", { name: "Wat zie je?" })).toBeNull();
    expect(within(region).getByLabelText("Antwoorden, één per regel")).toHaveValue("");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("does not add a statement with only one own answer", () => {
    teach();
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    fireEvent.change(screen.getByLabelText("Stelling of vraag"), { target: { value: "Vraag" } });
    fireEvent.click(screen.getByText("Eigen antwoorden in plaats van kleuren"));
    fireEvent.change(screen.getByLabelText("Antwoorden, één per regel"), {
      target: { value: "Alleen ja" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Toevoegen" }));
    expect(screen.queryByText(/1\. Vraag/)).toBeNull();
  });
});

describe("own answers, live", () => {
  it("shows the teacher the votes per answer, without advice to take over", async () => {
    const Stub = createRoutesStub([
      {
        path: "/",
        Component: () => (
          <LiveVoteBox
            prompt={{ id: 2, phase: 0, text: "Welke vorm?", choices: ["1NF", "2NF", "3NF"] }}
            room={{ code: "K7P2QX", url: "https://x/vote/K7P2QX", qr: "data:," }}
            view={{ question: null, revealed: false, counts: { "0": 1, "1": 5, "2": 2 } }}
            failed={false}
            round={1}
            reveal={vi.fn()}
            again={vi.fn()}
            dispatch={vi.fn()}
          />
        ),
      },
    ]);
    render(<Stub />);
    expect(await screen.findByText("B. 2NF: 5")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Neem over/ })).toBeNull();
  });
});

describe("own answers on the presenter screen", () => {
  beforeEach(() => {
    FakeChannel.open = [];
    vi.stubGlobal("BroadcastChannel", FakeChannel);
  });

  it("lists the answers with their letters instead of the colours", () => {
    const Stub = createRoutesStub([{ path: "/", Component: () => <PresenterScreen {...props} /> }]);
    render(<Stub />);
    act(() =>
      new FakeChannel(runKey("c1", "l1")).postMessage({
        type: "state",
        state: {
          current: 0,
          left: 75,
          running: true,
          blank: false,
          done: false,
          prompt: "Is dit in 3NF?",
          choices: ["Ja", "Nee"],
        },
      }),
    );
    const list = screen.getByRole("list");
    expect(list).toHaveTextContent("AJa");
    expect(screen.queryByText("Oranje: twijfel")).toBeNull();
  });
});

describe("own answers, kept", () => {
  it("shows last time what the class chose per answer", () => {
    teach({
      last: {
        at: "2026-12-01T10:00:00.000Z",
        look: {
          phases: [],
          minutes: 20,
          notes: [],
          statements: [{ text: "Is dit in 3NF?", choices: ["Ja", "Nee"], tally: [3, 1] }],
        },
      },
    });
    const voted = screen.getByRole("list", { name: "Wat de klas stemde" });
    expect(voted).toHaveTextContent("A. Ja: 3 · B. Nee: 1, 4 stemmen");
  });
});
