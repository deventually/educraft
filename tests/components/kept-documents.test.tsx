import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import userEvent from "@testing-library/user-event";
import { GeneratorView } from "~/components/GeneratorView";
import { EntrySeed } from "~/lib/hooks/useEntryMemory";
import { getToolBySlugOrThrow } from "~/lib/registry";
import type { StreamHandlers } from "~/lib/streamClient";

// Student work taken up again (BESLUIT-2026-12-01-2): the kept report comes back from the
// server beside the form, and after assessing, the names are kept with the new version. A
// report taken up again is not sent a second time.

vi.mock("~/lib/i18n/useT", async () => {
  const { messages } = await import("~/lib/i18n");
  return { useT: () => messages.en, useLocale: () => "en" };
});

const streamPost = vi.fn();
vi.mock("~/lib/streamClient", () => ({
  streamPost: (...args: unknown[]) => streamPost(...args),
}));

vi.mock("~/lib/documents/extract", async (orig) => ({
  ...(await orig<typeof import("~/lib/documents/extract")>()),
  filesToDocumentText: async () => ({
    text: "Reflectie van Jan Jansen.",
    emptyFiles: [],
    large: false,
  }),
}));

vi.mock("~/lib/documents/original", () => ({
  loadOriginal: async () => ({
    kind: "pdf",
    pages: ["Reflectie van Jan Jansen."],
    layouts: [{ text: "", aspect: 0.75, items: [] }],
    renderPage: () => Promise.reject(new Error("no canvas")),
  }),
}));

const fetchMock = vi.fn();

function inRouter(node: ReactNode) {
  const Stub = createRoutesStub([{ path: "/", Component: () => node }]);
  return render(<Stub initialEntries={["/"]} />);
}

const tool = getToolBySlugOrThrow("stage-assessment");
const memory = {
  sandbox: {
    values: {
      document: "Verslag van [STUDENT-1].",
      documentType: "essay",
      studyYear: "2",
      assessmentFramework: "C1",
    },
    contextProfileId: "",
    courseId: "",
    itemId: "",
  },
  output: "# Eerdere beoordeling",
  generationId: "v1",
  outputLanguage: "nl",
  model: tool.defaultModel,
  codes: { "STUDENT-1": "Jan Jansen" },
  sentRedacted: {},
};

describe("kept student work", () => {
  beforeEach(() => {
    sessionStorage.clear();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith("/api/work-documents/")
        ? new Response(new Blob(["%PDF"], { type: "application/pdf" }))
        : Response.json({ ok: true }),
    );
    vi.stubGlobal("fetch", fetchMock);
    streamPost.mockReset().mockImplementation(async (...a: unknown[]) => {
      const handlers = a[2] as StreamHandlers;
      handlers.onToken("Goed werk van [STUDENT-1].");
      handlers.onDone?.({ generationId: "v2" });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("fetches the kept report back, sends no names again, and shows them in the result", async () => {
    const user = userEvent.setup();
    inRouter(
      <EntrySeed
        memoryKey="k:stage-assessment"
        data={memory}
        entryId="v1"
        documents={[
          { id: "doc-1", field: "document", name: "verslag.pdf", type: "application/pdf" },
        ]}
      >
        <GeneratorView
          tool={tool}
          profiles={[]}
          defaultProfileId=""
          memoryKey="k:stage-assessment"
        />
      </EntrySeed>,
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/work-documents/doc-1"));
    await user.click(screen.getAllByRole("button", { name: /generate/i })[0]!);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/work-documents", expect.anything()),
    );
    const [, init] = fetchMock.mock.calls.find(([u]) => u === "/api/work-documents")!;
    const form = (init as RequestInit).body as FormData;
    expect(form.get("generationId")).toBe("v2");
    expect(form.get("field")).toBe("document");
    expect(form.getAll("file")).toEqual([]);
    expect(JSON.parse(String(form.get("codes")))).toEqual({ "STUDENT-1": "Jan Jansen" });
    expect(await screen.findByText(/Goed werk van Jan Jansen\./)).toBeInTheDocument();
    // What went to the AI is still only the anonymised text.
    expect(JSON.stringify(streamPost.mock.calls[0]![1])).not.toContain("Jansen");
  });

  it("keeps a report the teacher uploads with the work, after assessing it", async () => {
    const user = userEvent.setup();
    inRouter(<GeneratorView tool={tool} profiles={[]} defaultProfileId="" />);
    const file = new File(["%PDF"], "verslag.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Upload PDF or Word"), { target: { files: [file] } });
    await screen.findByRole("tabpanel", { name: "Original" });
    await user.type(screen.getByRole("textbox", { name: /Assessment framework/i }), "C1");
    // Nothing is kept before the teacher assesses.
    expect(fetchMock).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole("button", { name: /generate/i })[0]!);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/work-documents", expect.anything()),
    );
    const form = (fetchMock.mock.calls[0]![1] as RequestInit).body as FormData;
    expect(form.get("generationId")).toBe("v2");
    expect((form.getAll("file") as File[]).map((f) => f.name)).toEqual(["verslag.pdf"]);
  });
});
