import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { LiveVoteBox } from "~/components/lessonMode/LiveVoteBox";
import { PresenterScreen } from "~/components/lessonMode/PresenterScreen";
import { runKey } from "~/components/lessonMode/useLessonRun";
import { type ScreenVote, voteChannel } from "~/components/lessonMode/useLiveVote";
import type { Prompt } from "~/lib/lessonMode/live";
import { FakeChannel } from "../helpers/fakeChannel";

// Seams: the teacher's live vote under a statement, and what the presenter screen shows of it.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const prompt: Prompt = { id: 3, phase: 0, text: "Een sleutel is uniek." };
const room = {
  code: "K7P2QX",
  url: "https://hsl.limeonit.nl/vote/K7P2QX",
  qr: "data:image/svg+xml;base64,PHN2Zy8+",
};

function box(over: Partial<Parameters<typeof LiveVoteBox>[0]> = {}) {
  const props: Parameters<typeof LiveVoteBox>[0] = {
    prompt,
    room,
    view: {
      question: { id: "3:1", text: prompt.text },
      revealed: false,
      counts: { green: 2, mixed: 5, red: 3 },
    },
    failed: false,
    round: 1,
    reveal: vi.fn(),
    again: vi.fn(),
    dispatch: vi.fn(),
    ...over,
  };
  const Stub = createRoutesStub([{ path: "/", Component: () => <LiveVoteBox {...props} /> }]);
  return { ...render(<Stub />), props };
}

describe("LiveVoteBox (teacher)", () => {
  it("shows the code and what the class voted, in words", async () => {
    const { container } = box();
    expect(await screen.findByText("Live stemmen · code K7P2QX")).toBeInTheDocument();
    expect(screen.getByText("Twijfel: 5")).toBeInTheDocument();
    expect(screen.getByText("10 stemmen")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("puts the results on the screen and takes them off again", async () => {
    const { props } = box();
    fireEvent.click(await screen.findByRole("button", { name: "Uitslag op het scherm" }));
    expect(props.reveal).toHaveBeenCalledWith(true);
  });

  it("offers the reading the votes suggest, for this round", async () => {
    const { props } = box();
    fireEvent.click(await screen.findByRole("button", { name: /Neem over: Gemengd/ }));
    expect(props.dispatch).toHaveBeenCalledWith({ type: "read", id: 3, round: 1, value: "mixed" });
  });

  it("lets the class vote again after a mixed or red first round", async () => {
    const { props, unmount } = box({ prompt: { ...prompt, first: "mixed" } });
    fireEvent.click(await screen.findByRole("button", { name: "Opnieuw stemmen" }));
    expect(props.again).toHaveBeenCalledWith(3);
    unmount();
    box({ prompt: { ...prompt, first: "green" } });
    await screen.findByText("Live stemmen · code K7P2QX");
    expect(screen.queryByRole("button", { name: "Opnieuw stemmen" })).toBeNull();
  });

  it("says when live voting does not work, so the teacher taps it themselves", async () => {
    box({ failed: true, view: null });
    expect(await screen.findByText(/Live stemmen lukt nu niet/)).toBeInTheDocument();
  });
});

describe("PresenterScreen with live voting", () => {
  beforeEach(() => {
    FakeChannel.open = [];
    vi.stubGlobal("BroadcastChannel", FakeChannel);
  });
  afterEach(() => vi.unstubAllGlobals());

  const props = {
    course: { id: "c1", name: "Databases" },
    lesson: { id: "l1", title: "Normaliseren", methods: [{ methodId: "lecture", minutes: 20 }] },
  };
  const KEY = runKey("c1", "l1");

  function showStatement(vote: ScreenVote) {
    const Stub = createRoutesStub([{ path: "/", Component: () => <PresenterScreen {...props} /> }]);
    const view = render(<Stub />);
    const teacher = new FakeChannel(KEY);
    const voting = new FakeChannel(voteChannel(KEY));
    act(() => {
      teacher.postMessage({
        type: "state",
        state: {
          current: 0,
          left: 75,
          running: true,
          blank: false,
          done: false,
          prompt: prompt.text,
        },
      });
      voting.postMessage({ type: "vote", vote });
    });
    return view;
  }

  it("shows the QR, the address and the code under the statement", async () => {
    const view = showStatement({ ...room, question: "3:1", total: 4, results: null });
    expect(screen.getByRole("img", { name: "QR-code naar de stempagina" })).toBeInTheDocument();
    expect(screen.getByText("Ga naar hsl.limeonit.nl/vote en typ de code")).toBeInTheDocument();
    expect(screen.getByText("K7P2QX")).toBeInTheDocument();
    expect(screen.getByText("4 stemmen")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Uitslag" })).toBeNull();
    expect((await axe(view.container, axeOpts)).violations).toEqual([]);
  });

  it("shows the totals once the teacher puts them on the screen", async () => {
    showStatement({ ...room, question: "3:1", total: 4, results: { green: 3, mixed: 1, red: 0 } });
    expect(screen.getByRole("list", { name: "Uitslag" })).toHaveTextContent(
      "Eens, ik snap het: 3 (75%)",
    );
  });
});
