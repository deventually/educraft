import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { Window as HappyWindow } from "happy-dom";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import { PresenterScreen } from "~/components/lessonMode/PresenterScreen";
import { ToastProvider } from "~/components/Toast";
import { FakeChannel } from "../helpers/fakeChannel";

/** Lesson mode next to a presentation: the clock off the screen, and a timer that floats. */
const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: {
    id: "l1",
    title: "Normaliseren",
    methods: [
      { methodId: "retrieval-quiz", minutes: 10 },
      { methodId: "lecture", minutes: 20 },
    ],
  },
  limit: 45,
};

function teach({ withScreen = false } = {}) {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => (
        <ToastProvider>
          <TeachLesson {...props} />
          {withScreen && <PresenterScreen {...props} />}
        </ToastProvider>
      ),
    },
  ]);
  return render(<Stub />);
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

/** A window as the browser hands it out: its own document, and `pagehide` when it closes. */
function fakeWindow() {
  const happy = new HappyWindow();
  const hide = () => happy.dispatchEvent(new happy.Event("pagehide"));
  const close = vi.fn(hide);
  return Object.assign(happy as unknown as Window, { close, hide });
}

beforeEach(() => {
  // What axe put back of the floating window's test (see there) goes.
  document.body.innerHTML = "";
  localStorage.clear();
  FakeChannel.open = [];
  vi.stubGlobal("BroadcastChannel", FakeChannel);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "documentPictureInPicture");
});

describe("the clock on the presenter screen", () => {
  it("is on, and the teacher takes it off and puts it back", async () => {
    const { container } = teach({ withScreen: true });
    click("Start de les");
    const toggle = screen.getByRole("button", { name: "Klok op het scherm" });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("timer")).toHaveLength(2);

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    // Only the teacher's clock is left; the class still sees the phase.
    expect(screen.getAllByRole("timer")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { name: "Ophaalquiz" })).toHaveLength(2);
    expect(await screen.findByText("De klas ziet de klok niet meer.")).toBeInTheDocument();
    // Both screens in one page here, so two main landmarks: a test-only setup.
    const rules = {
      ...axeOpts.rules,
      "landmark-no-duplicate-main": { enabled: false },
      "landmark-unique": { enabled: false },
    };
    expect((await axe(container, { rules })).violations).toEqual([]);

    fireEvent.click(toggle);
    expect(screen.getAllByRole("timer")).toHaveLength(2);
  });
});

describe("the floating timer", () => {
  it("opens a small window that stays on top, with the clock and the controls", async () => {
    const win = fakeWindow();
    const requestWindow = vi.fn(async () => win);
    Object.defineProperty(window, "documentPictureInPicture", {
      configurable: true,
      value: { requestWindow },
    });
    teach();
    click("Start de les");
    const open = screen.getByRole("button", { name: /Zwevende timer/ });
    expect(open).toHaveAttribute("aria-pressed", "false");
    await act(async () => fireEvent.click(open));

    expect(requestWindow).toHaveBeenCalledWith(
      expect.objectContaining({ width: expect.any(Number) }),
    );
    expect(open).toHaveAttribute("aria-pressed", "true");
    const small = within(win.document.body);
    expect(small.getByRole("timer")).toHaveTextContent("10:00");
    expect(small.getByText(/Fase 1 van 2/)).toBeInTheDocument();
    expect(win.document.documentElement.lang).toBe("nl");

    fireEvent.click(small.getByRole("button", { name: "Pauze" }));
    expect(screen.getByRole("button", { name: "Verder" })).toBeInTheDocument();
    fireEvent.click(small.getByRole("button", { name: /Volgende: Klassikale uitleg/ }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Klassikale uitleg / minicollege" }),
    ).toBeInTheDocument();
    expect(small.getByText(/Fase 2 van 2/)).toBeInTheDocument();
    fireEvent.click(small.getByRole("button", { name: "+2 minuten" }));
    expect(small.getByRole("timer")).toHaveTextContent("22:00");
    // Last: axe copies a page outside this document into it, and puts back copies after.
    expect((await axe(win.document.body, axeOpts)).violations).toEqual([]);
  });

  it("closes from the teacher screen, and notices when the teacher closes it", async () => {
    const win = fakeWindow();
    Object.defineProperty(window, "documentPictureInPicture", {
      configurable: true,
      value: { requestWindow: async () => win },
    });
    teach();
    click("Start de les");
    const open = screen.getByRole("button", { name: /Zwevende timer/ });
    await act(async () => fireEvent.click(open));
    act(() => fireEvent.click(open));
    expect(win.close).toHaveBeenCalled();
    expect(open).toHaveAttribute("aria-pressed", "false");
    expect(win.document.body).toBeEmptyDOMElement();

    const again = fakeWindow();
    Object.defineProperty(window, "documentPictureInPicture", {
      configurable: true,
      value: { requestWindow: async () => again },
    });
    await act(async () => fireEvent.click(open));
    expect(open).toHaveAttribute("aria-pressed", "true");
    act(() => {
      again.hide();
    });
    expect(open).toHaveAttribute("aria-pressed", "false");
  });

  it("opens as a small popup where the browser cannot keep a window on top", async () => {
    const win = fakeWindow();
    const opened = vi.spyOn(window, "open").mockReturnValue(win);
    teach();
    click("Start de les");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Zwevende timer/ })));
    expect(opened).toHaveBeenCalledWith("", expect.any(String), expect.stringContaining("popup"));
    expect(within(win.document.body).getByRole("timer")).toHaveTextContent("10:00");
  });

  it("says so when the browser blocks the window", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    teach();
    click("Start de les");
    const open = screen.getByRole("button", { name: /Zwevende timer/ });
    await act(async () => fireEvent.click(open));
    expect(open).toHaveAttribute("aria-pressed", "false");
    expect(await screen.findByText(/De zwevende timer ging niet open/)).toBeInTheDocument();
  });

  it("closes when the lesson ends", async () => {
    const win = fakeWindow();
    vi.spyOn(window, "open").mockReturnValue(win);
    teach();
    click("Start de les");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Zwevende timer/ })));
    click("Rond de les af");
    expect(win.close).toHaveBeenCalled();
  });
});
