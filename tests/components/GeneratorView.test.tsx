import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { GeneratorView } from "~/components/GeneratorView";
import { getToolBySlug } from "~/lib/registry";
import type { ContextProfile } from "~/lib/context/types";

// happy-dom loads no stylesheet, so axe can't compute real contrast.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };

vi.mock("~/lib/streamClient", () => ({ streamPost: vi.fn() }));

vi.mock("~/lib/i18n/localized", () => ({
  loc: (text: string | Record<string, string> | null | undefined, locale: string) => {
    if (!text) return "";
    if (typeof text === "string") return text;
    return text[locale] || text.en || text.nl || "";
  },
}));

vi.mock("~/lib/i18n/useT", async () => {
  const { messages } = await import("~/lib/i18n");
  return {
    useLocale: () => "en",
    useT: () => ({
      privacy: messages.en.privacy,
      aiLeave: {
        abort: "Stop",
        body: "Keep it running or stop it.",
        keep: "Keep running",
        stay: "Stay on this page",
        title: "The AI is still working",
      },
      exportResult: { download: "Download as {format}" },
      tool: {
        contextProfile: "Context",
        noProfile: "No profile",
        outputLanguage: "Output language",
        dutch: "Dutch",
        english: "English",
        model: "Model",
        advanced: "Advanced",
        generate: "Generate",
        stop: "Stop",
        required: "Required",
        emptyResult: "Nothing yet",
        fileComingSoon: "File upload coming soon",
        formKnown: "Already filled in",
        formKnownDone: "Done",
        formKnownEdit: "Change",
        formMore: "More",
        course: "Course",
        noCourse: "No course",
        courseHint: "Fills in its learning outcomes and links the result to it.",
      },
    }),
  };
});

const profiles: ContextProfile[] = [
  { id: "p2", name: "SE year 2", studyYear: 2 },
  { id: "p4", name: "Graduation", studyYear: 4 },
  { id: "pNo", name: "No year set" }, // no studyYear → nothing to derive
];

describe("GeneratorView — profile prefill", () => {
  it("derives ARCS course level from the selected profile's study year, and re-derives on switch", async () => {
    const user = userEvent.setup();
    const tool = getToolBySlug("arcs-reactor")!;
    render(<GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" />);

    // Mounted with the default profile (year 2) → course level prefilled, no re-entry:
    // it sits in the "already filled in" line, and "Change" shows the field.
    expect(screen.getByText(/course level.*: main phase/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Change" }));
    const level = screen.getByLabelText(/course level/i);
    expect(level).toHaveValue("main phase (years 2-3)");

    const profilePicker = screen.getByRole("combobox", { name: "Context" });

    // Switch to a year-4 profile → level re-derives to the graduation phase.
    await user.selectOptions(profilePicker, "p4");
    expect(level).toHaveValue("graduation phase (year 4)");

    // Switch to a profile without a study year → level resets to its empty
    // placeholder state, so a stale prefill never lingers.
    await user.selectOptions(profilePicker, "pNo");
    expect(level).toHaveValue("");
  });

  it("puts the task fields before the context and model controls", () => {
    const tool = getToolBySlug("arcs-reactor")!;
    render(<GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" />);
    const firstField = screen.getByLabelText(/discipline/i);
    const contextSelect = screen.getByRole("combobox", { name: "Context" });
    expect(
      firstField.compareDocumentPosition(contextSelect) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("has no accessibility violations", async () => {
    const tool = getToolBySlug("arcs-reactor")!;
    const { container } = render(
      <GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" />,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("GeneratorView — values handed over by a utility (P24.5)", () => {
  it("fills the tool's own fields once, and ignores names it does not have", async () => {
    const { writeHandoff } = await import("~/lib/forms/handoff");
    const tool = getToolBySlug("rubric-builder")!;
    writeHandoff(tool.slug, { assignment: "Handed over", notAField: "x" });
    const { MemoryRouter } = await import("react-router");
    const view = () => (
      <MemoryRouter>
        <GeneratorView tool={tool} profiles={[]} defaultProfileId="" />
      </MemoryRouter>
    );
    const { unmount } = render(view());
    expect(await screen.findByDisplayValue("Handed over")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("x")).toBeNull();
    unmount();
    // Taken once: a second visit starts empty.
    render(view());
    expect(screen.queryByDisplayValue("Handed over")).toBeNull();
  });
});

describe("GeneratorView — course (P20, 20.4)", () => {
  const courses = [
    {
      id: "c1",
      name: "Biology 4 havo",
      contextProfileId: "p4",
      outcomes: [{ text: "Explains photosynthesis" }, { text: "Designs an experiment" }],
    },
  ];

  it("prefills the learning outcomes and the course's context, and sends the courseId", async () => {
    const { streamPost } = await import("~/lib/streamClient");
    const post = streamPost as unknown as ReturnType<typeof vi.fn>;
    post.mockClear();
    const user = userEvent.setup();
    const base = getToolBySlug("authentic-assessment")!;
    // Only the course field matters here; drop the other required fields.
    const tool = { ...base, inputs: base.inputs.map((f) => ({ ...f, required: false })) };
    render(
      <GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" courses={courses} />,
    );

    await user.selectOptions(screen.getByRole("combobox", { name: "Course" }), "c1");
    await user.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByLabelText(/desired learning outcome/i)).toHaveValue(
      "- Explains photosynthesis\n- Designs an experiment",
    );
    expect(screen.getByRole("combobox", { name: "Context" })).toHaveValue("p4");

    await user.click(screen.getByRole("button", { name: /generate/i }));
    const body = post.mock.calls.at(-1)?.[1] as { courseId?: string };
    expect(body.courseId).toBe("c1");
  });

  it("puts the course picker first: choosing a course fills the form below it", () => {
    const tool = getToolBySlug("authentic-assessment")!;
    render(
      <GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" courses={courses} />,
    );
    const picker = screen.getByRole("combobox", { name: "Course" });
    const firstField = screen.getByLabelText(/discipline/i);
    expect(
      picker.compareDocumentPosition(firstField) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("sends no courseId when no course is chosen", async () => {
    const { streamPost } = await import("~/lib/streamClient");
    const post = streamPost as unknown as ReturnType<typeof vi.fn>;
    post.mockClear();
    const user = userEvent.setup();
    const base = getToolBySlug("authentic-assessment")!;
    const tool = { ...base, inputs: base.inputs.map((f) => ({ ...f, required: false })) };
    render(
      <GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" courses={courses} />,
    );
    await user.click(screen.getByRole("button", { name: /generate/i }));
    const body = post.mock.calls.at(-1)?.[1] as { courseId?: string };
    expect(body.courseId).toBeUndefined();
  });

  it("has no accessibility violations with the course picker", async () => {
    const tool = getToolBySlug("authentic-assessment")!;
    const { container } = render(
      <GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" courses={courses} />,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("GeneratorView — a note computed in code (P31.3)", () => {
  it("shows the score under a finished result, never while streaming", async () => {
    const { streamPost } = await import("~/lib/streamClient");
    const post = streamPost as unknown as ReturnType<typeof vi.fn>;
    let finish: () => void = () => {};
    post.mockImplementationOnce(
      async (
        _url: string,
        _body: unknown,
        cb: { onToken: (t: string) => void; onDone: (m?: unknown) => void },
      ) => {
        cb.onToken(
          [
            "| Principle | Level | Reason |",
            "| --- | --- | --- |",
            "| Retrieval Practice | Low (1) | x |",
            "| Spaced Practice | Absent (0) | x |",
            "| Interleaving | Absent (0) | x |",
            "| Dual Coding | Medium (2) | x |",
            "| Concrete Examples | High (3) | x |",
            "| Elaboration | High (3) | x |",
          ].join("\n"),
        );
        await new Promise<void>((r) => {
          finish = r;
        });
        cb.onDone();
      },
    );
    const user = userEvent.setup();
    const base = getToolBySlug("engagement-check")!;
    const tool = { ...base, inputs: base.inputs.map((f) => ({ ...f, required: false })) };
    render(<GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" />);
    await user.click(screen.getByRole("button", { name: /generate/i }));
    expect(await screen.findByText(/Retrieval Practice/)).toBeInTheDocument();
    expect(screen.queryByText(/Leerscore/)).toBeNull();
    finish();
    expect(await screen.findByText("Leerscore: 9 van 18 punten (50%).")).toBeInTheDocument();
  });
});

describe("GeneratorView — leaving stops the model call", () => {
  it("aborts the running stream when the view closes", async () => {
    const { streamPost } = await import("~/lib/streamClient");
    const post = streamPost as unknown as ReturnType<typeof vi.fn>;
    let signal: AbortSignal | undefined;
    // A stream that is still running when the teacher leaves.
    post.mockImplementationOnce(async (_url, _body, _cb, s: AbortSignal) => {
      signal = s;
      return new Promise<void>(() => {});
    });
    const user = userEvent.setup();
    const base = getToolBySlug("authentic-assessment")!;
    const tool = { ...base, inputs: base.inputs.map((f) => ({ ...f, required: false })) };
    const { unmount } = render(
      <GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" />,
    );
    await user.click(screen.getByRole("button", { name: /generate/i }));
    expect(signal?.aborted).toBe(false);

    unmount();
    expect(signal?.aborted).toBe(true);
  });
});

describe("GeneratorView — leaving with the choice of the dialog", () => {
  async function leaveWhileStreaming(choice: "keep" | "abort") {
    const { createRoutesStub, Link, Outlet } = await import("react-router");
    const { AiLeaveGuard } = await import("~/components/AiLeaveGuard");
    const { streamPost } = await import("~/lib/streamClient");
    const post = streamPost as unknown as ReturnType<typeof vi.fn>;
    let signal: AbortSignal | undefined;
    post.mockImplementationOnce(async (_url, _body, _cb, s: AbortSignal) => {
      signal = s;
      return new Promise<void>(() => {});
    });
    const base = getToolBySlug("authentic-assessment")!;
    const tool = { ...base, inputs: base.inputs.map((f) => ({ ...f, required: false })) };
    const Stub = createRoutesStub([
      {
        path: "/",
        Component: () => (
          <AiLeaveGuard>
            <Link to="/elsewhere">Weg</Link>
            <Outlet />
          </AiLeaveGuard>
        ),
        children: [
          {
            path: "tool",
            Component: () => (
              <GeneratorView tool={tool} profiles={profiles} defaultProfileId="p2" />
            ),
          },
          { path: "elsewhere", Component: () => <h1>Ergens anders</h1> },
        ],
      },
    ]);
    const user = userEvent.setup();
    render(<Stub initialEntries={["/tool"]} />);
    await user.click(screen.getByRole("button", { name: /generate/i }));
    await user.click(screen.getByRole("link", { name: "Weg" }));
    const dialog = screen.getByRole("dialog", { name: "The AI is still working" });
    const label = choice === "keep" ? "Keep running" : "Stop";
    await user.click(within(dialog).getByRole("button", { name: label }));
    await screen.findByRole("heading", { name: "Ergens anders" });
    return signal;
  }

  it("lets the stream run on when the teacher keeps it running", async () => {
    expect((await leaveWhileStreaming("keep"))?.aborted).toBe(false);
  });

  it("stops the stream when the teacher stops it", async () => {
    expect((await leaveWhileStreaming("abort"))?.aborted).toBe(true);
  });
});
