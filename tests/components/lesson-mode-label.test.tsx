import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import { PresenterScreen } from "~/components/lessonMode/PresenterScreen";
import { runKey } from "~/components/lessonMode/useLessonRun";
import { FakeChannel } from "../helpers/fakeChannel";

// Seam: the teacher page and presenter screen of a lesson given for a label ("batch 1"):
// what the teacher sees and where each run is kept in this browser.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: { id: "l1", title: "Normaliseren", methods: [{ methodId: "lecture", minutes: 20 }] },
};

function teach(extra: Partial<TeachLessonProps> = {}) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => <TeachLesson {...props} {...extra} />,
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/l1/teach"]} />);
}

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe("giving a lesson for a label", () => {
  it("asks who the lesson is for, with the labels used before as one tap", async () => {
    const { container } = teach({ labels: ["batch 1", "batch 2"] });
    const region = screen.getByRole("region", { name: "Voor wie geef je deze les?" });
    expect(within(region).getByLabelText("Groep of batch (optioneel)")).toHaveAttribute(
      "name",
      "label",
    );
    expect(within(region).getByRole("link", { name: "batch 2" })).toHaveAttribute(
      "href",
      "/courses/c1/lessons/l1/teach?label=batch+2",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows the label, keeps the run under it and opens the presenter screen for it", () => {
    teach({ label: "batch 1", labels: ["batch 1"] });
    expect(screen.getByRole("heading", { level: 1, name: "Normaliseren · batch 1" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "batch 1" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Zonder groep" })).toHaveAttribute(
      "href",
      "/courses/c1/lessons/l1/teach",
    );
    expect(screen.getByRole("link", { name: /Open presenteerscherm/ })).toHaveAttribute(
      "href",
      "/courses/c1/lessons/l1/screen?label=batch+1",
    );
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    expect(localStorage.getItem(runKey("c1", "l1", "batch 1"))).toContain('"label":"batch 1"');
    expect(localStorage.getItem(runKey("c1", "l1"))).toBeNull();
  });

  it("points to the other labels that run in this browser now", () => {
    localStorage.setItem(runKey("c1", "l1", "batch 2"), JSON.stringify({ stage: "running" }));
    localStorage.setItem(runKey("c1", "l1", "batch 3"), JSON.stringify({ stage: "done" }));
    localStorage.setItem(runKey("c1", "l10", "batch 4"), JSON.stringify({ stage: "running" }));
    teach({ label: "batch 1" });
    const also = screen.getByRole("list", { name: "Loopt nu ook in deze browser" });
    expect(
      within(also)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["batch 2", "batch 3"]);
  });
});

describe("the presenter screen of a label", () => {
  beforeEach(() => {
    FakeChannel.open = [];
    vi.stubGlobal("BroadcastChannel", FakeChannel);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("follows the run of its own label only", () => {
    const Stub = createRoutesStub([
      { path: "/", Component: () => <PresenterScreen {...props} label="batch 2" /> },
    ]);
    render(<Stub />);
    const state = { current: 0, left: 75, running: true, blank: false, done: false };
    act(() => new FakeChannel(runKey("c1", "l1", "batch 1")).postMessage({ type: "state", state }));
    expect(screen.queryByRole("timer")).toBeNull();
    act(() => new FakeChannel(runKey("c1", "l1", "batch 2")).postMessage({ type: "state", state }));
    expect(screen.getByRole("timer")).toHaveTextContent("1:15");
  });
});
