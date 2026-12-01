import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { ChatView } from "~/components/ChatView";
import { GeneratorView } from "~/components/GeneratorView";
import { StageStepper } from "~/components/StageStepper";
import { EntrySeed } from "~/lib/hooks/useEntryMemory";
import { getToolBySlugOrThrow } from "~/lib/registry";
import type { StreamHandlers } from "~/lib/streamClient";

// Going on from "Mijn werk": the tool opens with the saved form and result, and what it
// makes next is sent as a new version of the same piece of work (`entryId`).

vi.mock("~/lib/i18n/useT", async () => {
  const { messages } = await import("~/lib/i18n");
  return { useT: () => messages.en, useLocale: () => "en" };
});

const streamPost = vi.fn();
vi.mock("~/lib/streamClient", () => ({
  streamPost: (...args: unknown[]) => streamPost(...args),
}));

const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const sandbox = (values: Record<string, unknown>) => ({
  values,
  contextProfileId: "",
  courseId: "",
  itemId: "",
});

function inRouter(node: ReactNode) {
  const Stub = createRoutesStub([{ path: "/", Component: () => node }]);
  return render(<Stub initialEntries={["/"]} />);
}

function bodies() {
  const sent: Record<string, unknown>[] = [];
  streamPost.mockImplementation(async (...a: unknown[]) => {
    const [, body, handlers] = a as [string, Record<string, unknown>, StreamHandlers];
    sent.push(body);
    handlers.onToken("Nieuw.");
    handlers.onDone?.({});
  });
  return sent;
}

describe("going on from Mijn werk", () => {
  beforeEach(() => {
    streamPost.mockReset();
    sessionStorage.clear();
  });

  it("opens a one-shot tool on the saved form and result, and makes the next version", async () => {
    const user = userEvent.setup();
    const sent = bodies();
    const tool = getToolBySlugOrThrow("lesson-plan");
    const memory = {
      sandbox: sandbox({
        learningGoal: "SQL-joins",
        content: "Inner join",
        duration: 90,
        groupSize: 25,
        deliveryMode: "in-person",
      }),
      output: "# Het vorige lesplan",
      generationId: "v1",
      outputLanguage: "nl",
      model: tool.defaultModel,
      codes: null,
      sentRedacted: {},
    };
    const { container } = inRouter(
      <EntrySeed memoryKey="k:lesson-plan" data={memory} entryId="entry-1">
        <GeneratorView tool={tool} profiles={[]} defaultProfileId="" memoryKey="k:lesson-plan" />
      </EntrySeed>,
    );
    expect(await screen.findByText("Het vorige lesplan")).toBeInTheDocument();
    expect(screen.getAllByText(/SQL-joins/).length).toBeGreaterThan(0);
    expect((await axe(container, axeOpts)).violations).toEqual([]);

    await user.click(screen.getAllByRole("button", { name: /generate/i })[0]!);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.entryId).toBe("entry-1");
  });

  it("sends no entry for a tool opened fresh", async () => {
    const user = userEvent.setup();
    const sent = bodies();
    const tool = getToolBySlugOrThrow("test-items");
    inRouter(
      <EntrySeed
        memoryKey="k:test-items"
        data={{
          sandbox: sandbox({ learningOutcomes: "LU1", material: "Hoofdstuk 3", questionCount: 5 }),
          outputs: {},
          lastGenerationId: null,
          savedIds: {},
          outputLanguage: "nl",
          model: tool.defaultModel,
        }}
        entryId={null}
      >
        <StageStepper tool={tool} profiles={[]} defaultProfileId="" memoryKey="k:test-items" />
      </EntrySeed>,
    );
    expect((await screen.findAllByText(/LU1/)).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole("button", { name: /generate/i })[0]!);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.entryId).toBeUndefined();
  });

  it("opens a chat on its conversation, and goes on in a new version of it", async () => {
    const user = userEvent.setup();
    const sent = bodies();
    const tool = getToolBySlugOrThrow("mentorai");
    const memory = {
      sandbox: sandbox({ discipline: "CS", studentContext: "Jaar 1", learningGoal: "Recursie" }),
      submitted: true,
      outputLanguage: "nl",
      model: tool.defaultModel,
      chat: {
        sessionId: "fresh-session-2",
        savedId: null,
        turns: [
          { role: "user", content: "Ik snap recursie niet.", id: "resumed-0" },
          { role: "assistant", content: "Wat weet je al?", id: "resumed-1" },
        ],
      },
    };
    const { container } = inRouter(
      <EntrySeed memoryKey="k:mentorai" data={memory} entryId="chat-1">
        <ChatView tool={tool} onGenerationStart={() => {}} memoryKey="k:mentorai" />
      </EntrySeed>,
    );
    expect(await screen.findByText("Wat weet je al?")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);

    await user.type(
      screen.getByPlaceholderText("Your message…"),
      "Een functie die zichzelf aanroept.",
    );
    await user.keyboard("{Enter}");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.entryId).toBe("chat-1");
    expect(sent[0]?.sessionId).toBe("fresh-session-2");
  });
});
