import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import { PresenterScreen } from "~/components/lessonMode/PresenterScreen";
import { runKey } from "~/components/lessonMode/useLessonRun";
import { ActivitiesSection } from "~/components/courses/ActivitiesSection";
import { runFromLesson, runReducer } from "~/lib/lessonMode/run";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: {
    id: "l1",
    title: "Normaliseren",
    goal: "De student normaliseert een datamodel.",
    methods: [
      { methodId: "retrieval-quiz", minutes: 10, note: "de ERD's van vorige week" },
      { methodId: "lecture", minutes: 20 },
      { methodId: "exit-ticket", minutes: 5 },
    ],
  },
  limit: 45,
};
const KEY = runKey("c1", "l1");

let saved: unknown[] = [];
function teach(extra: Partial<TeachLessonProps> = {}, ok = true) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => <TeachLesson {...props} {...extra} />,
      action: async ({ request }) => {
        const fd = await request.formData();
        saved.push(JSON.parse(String(fd.get("look"))));
        return { ok, intent: "save-run" };
      },
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/l1/teach"]} />);
}
function present(withTeacher = false) {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => (
        <>
          {withTeacher && <TeachLesson {...props} />}
          <PresenterScreen {...props} />
        </>
      ),
    },
  ]);
  return render(<Stub />);
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  localStorage.clear();
  saved = [];
});
afterEach(() => vi.useRealTimers());

describe("TeachLesson", () => {
  it("shows the plan before the lesson, with a way to the presenter screen", async () => {
    const { container } = teach();
    expect(screen.getByRole("heading", { level: 1, name: "Normaliseren" })).toBeInTheDocument();
    const plan = screen.getByRole("list");
    expect(within(plan).getAllByRole("listitem")).toHaveLength(3);
    expect(plan).toHaveTextContent("Ophaalquiz");
    expect(plan).toHaveTextContent("de ERD's van vorige week");
    expect(screen.getByText("Verwacht klaar na 35 van 45 min")).toBeInTheDocument();
    const open = screen.getByRole("link", { name: /Open presenteerscherm/ });
    expect(open).toHaveAttribute("href", "/courses/c1/lessons/l1/screen");
    expect(open).toHaveAttribute("target");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("gives the lesson in a dark room of its own, without the main menu", () => {
    teach();
    const main = screen.getByRole("main");
    expect(main.closest(".lesson-dark")).not.toBeNull();
    expect(within(main).getByRole("heading", { level: 1, name: "Normaliseren" })).toBeTruthy();
  });

  it("keeps statements in a section of their own, next to the notes", async () => {
    const { container } = teach();
    click("Start de les");
    const statements = screen.getByRole("region", { name: "Stellingen" });
    expect(within(statements).getByLabelText("Stelling of vraag")).toBeInTheDocument();
    const notes = screen.getByRole("region", { name: "Notities" });
    expect(within(notes).getByLabelText("Notitie").tagName).toBe("TEXTAREA");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("runs the first phase with its clock, and moves on", async () => {
    const { container } = teach();
    click("Start de les");
    expect(screen.getByText("Nu · fase 1 van 3")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("10:00");
    const phases = screen.getByRole("navigation", { name: "Fasen van de les" });
    expect(within(phases).getByRole("button", { name: /Ophaalquiz/ })).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    click(/^Volgende: Klassikale uitleg/);
    expect(screen.getByText("Nu · fase 2 van 3")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("20:00");
    click("+2 minuten");
    expect(screen.getByRole("timer")).toHaveTextContent("22:00");
  });

  it("puts focus on what replaced the button that went", () => {
    teach();
    click("Start de les");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Ophaalquiz" }));
    click(/^Volgende: Klassikale uitleg/);
    click(/^Volgende: Exit ticket/);
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: /^Exit ticket/ }));
    click("Rond de les af");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Zo ging de les" }));
    click("Terug in de les");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: /^Exit ticket/ }));
    click("Rond de les af");
    click("Wis zonder bewaren");
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "De les staat klaar" }),
    );
  });

  it("counts down while it runs, and stops on pause", () => {
    vi.useFakeTimers();
    teach();
    click("Start de les");
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("timer")).toHaveTextContent("9:57");
    click("Pauze");
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("timer")).toHaveTextContent("9:57");
    expect(screen.getByRole("button", { name: "Verder" })).toBeInTheDocument();
  });

  it("keeps notes from a tag or typed, and blanks the screen", () => {
    teach();
    click("Start de les");
    const notes = screen.getByRole("region", { name: "Notities" });
    fireEvent.click(within(notes).getByRole("button", { name: "Werkte goed" }));
    fireEvent.change(within(notes).getByLabelText("Notitie"), {
      target: { value: "Vraag 3 opnieuw uitleggen" },
    });
    fireEvent.click(within(notes).getByRole("button", { name: "Bewaar" }));
    expect(
      within(notes)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringContaining("Werkte goed"),
      expect.stringContaining("Vraag 3 opnieuw uitleggen"),
    ]);
    click("Scherm leeg");
    expect(screen.getByRole("button", { name: "Scherm leeg" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("shows what the lesson took afterwards, and clears it from the device", async () => {
    const { container } = teach();
    click("Start de les");
    click("Werkte goed");
    click("Rond de les af");
    const table = screen.getByRole("table");
    expect(within(table).getByRole("rowheader", { name: "Totaal" })).toBeInTheDocument();
    expect(screen.getByText("Werkte goed")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    expect(localStorage.getItem(KEY)).not.toBeNull();
    click("Wis zonder bewaren");
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(screen.getByRole("button", { name: "Start de les" })).toBeInTheDocument();
  });

  it("keeps the lesson with the lesson, and then clears it from the device", async () => {
    teach();
    click("Start de les");
    click("Werkte goed");
    click("Rond de les af");
    click("Bewaar bij de les");
    expect(await screen.findByRole("heading", { name: "De les staat klaar" })).toBeInTheDocument();
    expect(saved).toEqual([expect.objectContaining({ notes: ["Werkte goed"] })]);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("keeps the lesson on the device when keeping it fails", async () => {
    teach({}, false);
    click("Start de les");
    click("Rond de les af");
    click("Bewaar bij de les");
    await screen.findByRole("button", { name: "Bewaar bij de les" });
    expect(screen.getByRole("heading", { name: "Zo ging de les" })).toBeInTheDocument();
    expect(localStorage.getItem(KEY)).not.toBeNull();
  });

  it("shows what was kept last time before the lesson", async () => {
    const { container } = teach({
      last: {
        at: "2026-11-24T10:00:00.000Z",
        look: {
          phases: [{ methodId: "retrieval-quiz", plan: 10, used: 15 }],
          minutes: 40,
          notes: ["Vraag 3 opnieuw uitleggen"],
          statements: [{ text: "Een sleutel is uniek.", first: "red", again: "red" }],
        },
      },
    });
    const last = screen.getByRole("region", { name: /De vorige keer, 24 november/ });
    expect(last).toHaveTextContent("Ophaalquiz liep 5 min uit");
    expect(last).toHaveTextContent("Een sleutel is uniek.");
    expect(last).toHaveTextContent("Vraag 3 opnieuw uitleggen");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("takes back a lesson kept in this browser, paused", () => {
    let r = runReducer(runFromLesson(props.lesson as never, 45), { type: "start" });
    r = runReducer(r, { type: "next" });
    localStorage.setItem(KEY, JSON.stringify(r));
    teach();
    expect(screen.getByText("Nu · fase 2 van 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verder" })).toBeInTheDocument();
  });
});

/** A channel between windows, in memory: what one posts, the others with that name hear. */
class FakeChannel {
  static open: FakeChannel[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor(public name: string) {
    FakeChannel.open.push(this);
  }
  postMessage(data: unknown) {
    for (const c of FakeChannel.open)
      if (c !== this && c.name === this.name) c.onmessage?.({ data });
  }
  close() {
    FakeChannel.open = FakeChannel.open.filter((c) => c !== this);
  }
}

describe("statements with colours", () => {
  it("are prepared before the lesson, per phase", () => {
    teach();
    fireEvent.click(screen.getAllByText(/Stellingen klaarzetten \(0\)/)[0]!);
    fireEvent.change(screen.getAllByLabelText("Stelling of vraag")[0]!, {
      target: { value: "Een sleutel is altijd uniek." },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Toevoegen" })[0]!);
    expect(screen.getByText(/Stellingen klaarzetten \(1\)/)).toBeInTheDocument();
    click("Start de les");
    expect(screen.getByText("1. Een sleutel is altijd uniek.")).toBeInTheDocument();
  });

  it("go on the screen, and what the teacher sees gives advice", async () => {
    const { container } = teach();
    click("Start de les");
    fireEvent.change(screen.getByLabelText("Stelling of vraag"), {
      target: { value: "Een sleutel is altijd uniek." },
    });
    click("Toevoegen");
    const show = screen.getByRole("button", {
      name: /^Op het scherm.*Een sleutel is altijd uniek\./,
    });
    fireEvent.click(show);
    // On the screen says so in words, not only in the button's state.
    expect(
      within(screen.getByRole("region", { name: "Stellingen" })).getByText("Staat op het scherm"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Van het scherm.*Een sleutel is altijd uniek\./ }),
    ).toHaveAttribute("aria-pressed", "true");
    const first = screen.getByRole("group", { name: "Wat zie je?" });
    fireEvent.click(within(first).getByLabelText("Gemengd"));
    // The advice is read out when it appears.
    expect(
      screen.getByText(/laat ze twee minuten overleggen/).closest("[aria-live]"),
    ).toHaveAttribute("aria-live", "polite");
    const again = screen.getByRole("group", { name: "Opnieuw: wat zie je nu?" });
    fireEvent.click(within(again).getByLabelText("Vooral groen"));
    expect(screen.getByText("Door naar de volgende stelling.")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    click("Rond de les af");
    expect(screen.getByText("Gemengd, daarna vooral groen")).toBeInTheDocument();
  });

  it("advise to explain again when it is mostly red", () => {
    teach();
    click("Start de les");
    fireEvent.change(screen.getByLabelText("Stelling of vraag"), { target: { value: "A" } });
    click("Toevoegen");
    fireEvent.click(screen.getByLabelText("Vooral rood"));
    expect(screen.getByText(/Leg het eerst opnieuw uit/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Weghalen/ }));
    expect(screen.queryByText("1. A")).toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText("Stelling of vraag"));
  });
});

describe("PresenterScreen", () => {
  beforeEach(() => {
    FakeChannel.open = [];
    vi.stubGlobal("BroadcastChannel", FakeChannel);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("waits for the teacher screen", async () => {
    const { container } = present();
    expect(screen.getByRole("heading", { name: "Start de les op je docentscherm." })).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("follows the teacher screen, and never shows the notes", async () => {
    const view = present();
    const teacher = new FakeChannel(KEY);
    act(() =>
      teacher.postMessage({
        type: "state",
        state: { current: 1, left: 75, running: true, blank: false, done: false },
      }),
    );
    expect(screen.getByRole("heading", { name: "Klassikale uitleg / minicollege" })).toBeTruthy();
    expect(screen.getByRole("timer")).toHaveTextContent("1:15");
    expect(screen.getByText(/Fase 2 van 3/)).toBeInTheDocument();
    expect((await axe(view.container, axeOpts)).violations).toEqual([]);
    act(() =>
      teacher.postMessage({
        type: "state",
        state: { current: 1, left: 75, running: true, blank: true, done: false },
      }),
    );
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.getByRole("heading", { name: "Het scherm is leeg." })).toBeTruthy();
  });

  it("shows a statement with the three colours in words", () => {
    present();
    const teacher = new FakeChannel(KEY);
    act(() =>
      teacher.postMessage({
        type: "state",
        state: {
          current: 0,
          left: 75,
          running: true,
          blank: false,
          done: false,
          prompt: "Een sleutel is uniek.",
        },
      }),
    );
    expect(screen.getByText("Een sleutel is uniek.")).toBeInTheDocument();
    expect(screen.getByText("Oranje: twijfel")).toBeInTheDocument();
    expect(screen.queryByText(/Eerder geleerde kennis/)).toBeNull();
  });

  it("asks the teacher page for the state when it opens", () => {
    const heard: unknown[] = [];
    const teacher = new FakeChannel(KEY);
    teacher.onmessage = (e) => heard.push(e.data);
    present();
    expect(heard).toEqual([{ type: "hello" }]);
  });

  it("is answered by the teacher page", () => {
    present(true);
    click("Start de les");
    expect(screen.getAllByRole("timer").map((t) => t.textContent)).toEqual(["10:00", "10:00"]);
  });
});

describe("the way in", () => {
  it("offers a lesson with methods to teach, and not one without", () => {
    const Stub = createRoutesStub([
      {
        path: "/courses/:id",
        Component: () => (
          <ActivitiesSection
            data={{
              outcomes: [],
              activities: [
                { ...props.lesson, kind: "lesson", outcomeIds: [] },
                { id: "l2", title: "Leeg", kind: "lesson", outcomeIds: [] },
              ],
              assessments: [],
            }}
          />
        ),
      },
    ]);
    render(<Stub initialEntries={["/courses/c1"]} />);
    const links = screen.getAllByRole("link", { name: /Geef deze les/ });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent("Geef deze les: Normaliseren");
    expect(links[0]).toHaveAttribute("href", "/courses/c1/lessons/l1/teach");
  });
});
