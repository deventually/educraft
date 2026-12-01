import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";

// Isolated in-memory SQLite + small abuse budgets, set before any server module
// loads. The daily token brake is low so the quota path is cheap to reach; the
// rate-limit test uses an admin (quota-exempt) so the two never collide.
process.env.DATABASE_URL = "file::memory:";
process.env.DAILY_OUTPUT_TOKEN_LIMIT = "100";
process.env.RATE_LIMIT_PER_MINUTE = "5";

// Replace the real provider so no model call happens; the spy captures the
// (system, messages, model, maxTokens) the route resolves.
const { streamChatSpy } = vi.hoisted(() => ({ streamChatSpy: vi.fn() }));
vi.mock("~/lib/ai/provider", () => ({
  providerForModel: vi.fn(() => ({ id: "mock", generate: vi.fn(), streamChat: streamChatSpy })),
}));

// Stub auth: id from `x-test-user`, role from `x-test-role` (default teacher).
// Individual tests override for the anonymous, student, and stale-session cases.
const { getUserMock } = vi.hoisted(() => ({ getUserMock: vi.fn() }));
vi.mock("~/server/auth.server", () => ({ getUser: getUserMock }));

// Stub the two save paths so we can assert which one the route takes (and inject
// a save failure) without depending on the generations schema.
const { saveGenerationSpy, upsertChatSpy } = vi.hoisted(() => ({
  saveGenerationSpy: vi.fn(),
  upsertChatSpy: vi.fn(),
}));
vi.mock("~/server/repositories/generations.server", () => ({
  saveGeneration: saveGenerationSpy,
  upsertChatGeneration: upsertChatSpy,
}));
// Course linking (P20.4): ownership is checked in the repository (courses-repo.test.ts);
// here only that the route asks for the link, and survives a refusal.
const { linkGenerationSpy } = vi.hoisted(() => ({ linkGenerationSpy: vi.fn() }));
vi.mock("~/server/repositories/courses.server", () => ({ linkGeneration: linkGenerationSpy }));

type ActionMod = typeof import("~/routes/api.stream");
let action: ActionMod["action"];
let m: Awaited<ReturnType<typeof import("~/lib/i18n").getMessages>>;
let users: typeof import("~/server/repositories/users.server");
let settings: typeof import("~/server/repositories/settings.server");
let realAuth: typeof import("~/server/auth.server");
let resolveModelInfo: typeof import("~/lib/ai/models").resolveModelInfo;
let sseStream: typeof import("~/lib/ai/sse").sseStream;
let defaultValuesFor: typeof import("~/lib/forms/values").defaultValuesFor;
let toTemplateValues: typeof import("~/lib/forms/values").toTemplateValues;
let getToolBySlug: typeof import("~/lib/registry").getToolBySlug;

beforeAll(async () => {
  ({ action } = await import("~/routes/api.stream"));
  const i18n = await import("~/lib/i18n");
  m = i18n.getMessages("nl");
  users = await import("~/server/repositories/users.server");
  settings = await import("~/server/repositories/settings.server");
  realAuth = await vi.importActual("~/server/auth.server");
  ({ resolveModelInfo } = await import("~/lib/ai/models"));
  ({ sseStream } = await import("~/lib/ai/sse"));
  ({ defaultValuesFor, toTemplateValues } = await import("~/lib/forms/values"));
  ({ getToolBySlug } = await import("~/lib/registry"));
});

beforeEach(() => {
  streamChatSpy.mockReset();
  streamChatSpy.mockImplementation(async function* () {
    yield "ok";
  });
  saveGenerationSpy.mockReset().mockResolvedValue({ id: "gen-1" });
  linkGenerationSpy.mockReset().mockResolvedValue({ id: "link-1" });
  upsertChatSpy.mockReset().mockResolvedValue({});
  getUserMock.mockReset();
  getUserMock.mockImplementation(async (request: Request) => ({
    id: request.headers.get("x-test-user") ?? "anon",
    name: "Test User",
    email: null,
    role: (request.headers.get("x-test-role") ?? "teacher") as "teacher" | "admin",
    createdAt: new Date(0),
  }));
});

// ── helpers ─────────────────────────────────────────────────────────────────

interface InvokeOpts {
  userId?: string;
  role?: string;
  cookie?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function makeRequest(body: unknown, opts: InvokeOpts = {}): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...opts.headers };
  if (opts.userId) headers["x-test-user"] = opts.userId;
  if (opts.role) headers["x-test-role"] = opts.role;
  if (opts.cookie) headers.Cookie = opts.cookie;
  return new Request("http://localhost/api/stream", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
    signal: opts.signal,
  });
}

function invoke(body: unknown, opts?: InvokeOpts): Promise<Response> {
  return action({ request: makeRequest(body, opts) } as Parameters<typeof action>[0]);
}

/** The message of an `event: error` SSE frame, or null. */
function sseErrorMessage(text: string): string | null {
  const match = /event: error\ndata: (.*)/.exec(text);
  if (!match) return null;
  try {
    return JSON.parse(match[1]!).message as string;
  } catch {
    return null;
  }
}

/** Token deltas from `data: {"t":"…"}` frames, in stream order. */
function sseTokens(text: string): string[] {
  const out: string[] = [];
  for (const match of text.matchAll(/data: (\{"t":.*?\})\n\n/g)) {
    out.push(JSON.parse(match[1]!).t);
  }
  return out;
}

/** All template placeholders resolved, so buildSystemPrompt never throws. */
function fullValues(slug: string): Record<string, unknown> {
  return toTemplateValues(defaultValuesFor(getToolBySlug(slug)!.inputs));
}

// ════════════════════════════════════════════════════════════════════════════
// Happy paths — the three interaction modes
// ════════════════════════════════════════════════════════════════════════════

describe("api.stream — mode happy paths", () => {
  it("one-shot: builds a single trigger message + the language directive, no reinforcement", async () => {
    await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "one-shot-nl" },
    );
    expect(streamChatSpy).toHaveBeenCalledTimes(1);
    const { system, messages } = streamChatSpy.mock.calls[0]![0];
    expect(messages).toEqual([{ role: "user", content: "Voer de opdracht volledig uit." }]);
    // One-shot never applies the last-turn language reminder (that is chat-only).
    expect(messages[0].content).not.toContain("[Belangrijk");
    expect(system).toContain("antwoord altijd volledig in het Nederlands");
  });

  it("one-shot: honours an English output language in the trigger + directive", async () => {
    await invoke(
      {
        slug: "authentic-assessment",
        values: fullValues("authentic-assessment"),
        outputLanguage: "en",
      },
      { userId: "one-shot-en" },
    );
    const { system, messages } = streamChatSpy.mock.calls[0]![0];
    expect(messages[0].content).toBe("Carry out the task in full.");
    expect(system).toContain("always respond entirely in English");
  });

  it("chat: forwards the history and reinforces the language on the LAST turn only", async () => {
    const history = [
      { role: "user", content: "eerste" },
      { role: "assistant", content: "antwoord" },
      { role: "user", content: "laatste" },
    ];
    await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "Evolutie" },
        messages: history,
        outputLanguage: "en",
      },
      { userId: "chat-happy" },
    );
    const { messages } = streamChatSpy.mock.calls[0]![0];
    expect(messages).toHaveLength(3);
    expect(messages[0].content).toBe("eerste"); // untouched
    expect(messages[1].content).toBe("antwoord"); // untouched
    expect(messages[2].content).toContain("laatste");
    expect(messages[2].content).toContain("always respond entirely in English"); // reinforced
  });

  it("chat: asks for prompt caching with one key per teacher and tool; one-shot never", async () => {
    const chat = (userId: string) =>
      invoke(
        {
          slug: "socratic-partner",
          values: { chapter: "Evolutie" },
          messages: [{ role: "user", content: "hoi" }],
        },
        { userId },
      );
    await chat("cache-a");
    await chat("cache-a");
    await chat("cache-b");
    const keys = streamChatSpy.mock.calls.map((c) => c[0].cacheKey);
    expect(keys[0]).toEqual(expect.any(String));
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
    await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "cache-c" },
    );
    expect(streamChatSpy).toHaveBeenCalledTimes(4);
    expect(streamChatSpy.mock.calls.at(-1)![0].cacheKey).toBeUndefined();
  });

  it("chat: adds the tool's own turn reminder to the LAST turn only (P31.1b)", async () => {
    const history = [
      { role: "user", content: "eerste" },
      { role: "assistant", content: "antwoord" },
      { role: "user", content: "laatste" },
    ];
    await invoke(
      { slug: "defend-your-work", values: fullValues("defend-your-work"), messages: history },
      { userId: "chat-turn-reminder" },
    );
    const { messages } = streamChatSpy.mock.calls[0]![0];
    expect(messages[0].content).toBe("eerste");
    expect(messages[2].content).toContain("laatste");
    expect(messages[2].content.toLowerCase()).toContain("precies één vraagteken");
  });

  it("multi-stage: injects the consumed prior-stage output under its placeholder", async () => {
    await invoke(
      {
        slug: "cognitive-architect",
        stageId: "generator",
        values: fullValues("cognitive-architect"),
        priorOutputs: { analyst: "THE-COORDINATES-DOC" },
      },
      { userId: "multi-stage" },
    );
    expect(streamChatSpy).toHaveBeenCalledTimes(1);
    expect(streamChatSpy.mock.calls[0]![0].system).toContain("THE-COORDINATES-DOC");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Persistence branches
// ════════════════════════════════════════════════════════════════════════════

describe("api.stream — persistence", () => {
  it("one-shot completion saves a generation (not a chat upsert)", async () => {
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "persist-oneshot" },
    );
    await res.text(); // consume → onComplete
    expect(saveGenerationSpy).toHaveBeenCalledTimes(1);
    expect(saveGenerationSpy.mock.calls[0]![0].outputMarkdown).toBe("ok");
    expect(upsertChatSpy).not.toHaveBeenCalled();
  });

  it("a result after going on from Mijn werk names the work it continues", async () => {
    const res = await invoke(
      {
        slug: "authentic-assessment",
        values: fullValues("authentic-assessment"),
        entryId: "version-2",
      },
      { userId: "persist-version" },
    );
    await res.text();
    // The repository checks it is the caller's own work of this tool (generations-repo.test.ts).
    expect(saveGenerationSpy.mock.calls[0]![0]).toMatchObject({
      userId: "persist-version",
      continues: "version-2",
    });
  });

  it("a stage's guard cleans the output before it is kept (P36.2: numbers only from the input)", async () => {
    streamChatSpy.mockImplementation(async function* () {
      yield "Bij Bronnen ging het mis: 7 van 12, en bij 9 werken ook.";
    });
    const res = await invoke(
      {
        slug: "group-feedback",
        values: {
          groupSummary: "Ronde 2026-11, 12 werken.\n- Bronnen: 7 van 12 (58%).",
          examples: "",
          assignment: "",
        },
      },
      { userId: "persist-guard" },
    );
    await res.text();
    expect(saveGenerationSpy.mock.calls[0]![0].outputMarkdown).toBe(
      "Bij Bronnen ging het mis: 7 van 12, en bij … werken ook.",
    );
  });

  it("chat completion with a valid sessionId upserts one row with the rebuilt transcript", async () => {
    const sessionId = "session-abcdefgh"; // 8–100 chars
    const res = await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "Evolutie" },
        messages: [{ role: "user", content: "hoi" }],
        sessionId,
      },
      { userId: "persist-chat" },
    );
    await res.text();
    expect(upsertChatSpy).toHaveBeenCalledTimes(1);
    const arg = upsertChatSpy.mock.calls[0]![0];
    expect(arg.id).toBe(sessionId);
    expect(typeof arg.transcript).toBe("string");
    expect(arg.transcript).toContain("ok"); // the assistant's completed reply
    expect(saveGenerationSpy).not.toHaveBeenCalled();
  });

  it("a chat after going on from Mijn werk names the chat it continues", async () => {
    const res = await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "Evolutie" },
        messages: [{ role: "user", content: "hoi" }],
        sessionId: "session-version-2",
        entryId: "chat-version-1",
      },
      { userId: "persist-chat-version" },
    );
    await res.text();
    expect(upsertChatSpy.mock.calls[0]![0].continues).toBe("chat-version-1");
  });

  it("a save failure is caught and never kills the stream", async () => {
    saveGenerationSpy.mockRejectedValueOnce(new Error("db down"));
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "persist-fail" },
    );
    const text = await res.text();
    // Tokens streamed and the stream completed normally — no error frame.
    expect(sseTokens(text)).toEqual(["ok"]);
    expect(text).toContain("event: done");
    expect(sseErrorMessage(text)).toBeNull();
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Refusal paths — each returns a localized SSE error and never calls the provider
// (5.1 lists 13; every one is covered below and counted in this block)
// ════════════════════════════════════════════════════════════════════════════

describe("api.stream — the done frame names the saved work (P27.1)", () => {
  it("one-shot: the done frame carries the new generation id", async () => {
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "done-oneshot" },
    );
    expect(await res.text()).toContain('event: done\ndata: {"generationId":"gen-1"}');
  });

  it("chat: the done frame carries the session id", async () => {
    const res = await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "Evolutie" },
        messages: [{ role: "user", content: "hoi" }],
        sessionId: "session-donechat",
      },
      { userId: "done-chat" },
    );
    expect(await res.text()).toContain('event: done\ndata: {"generationId":"session-donechat"}');
  });

  it("a failed save still completes, without an id", async () => {
    saveGenerationSpy.mockRejectedValueOnce(new Error("db down"));
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "done-fail" },
    );
    expect(await res.text()).toContain("event: done\ndata: {}");
  });
});

describe("api.stream — course link (P20, 20.4)", () => {
  it("links the saved generation to the caller's course", async () => {
    const res = await invoke(
      {
        slug: "authentic-assessment",
        values: fullValues("authentic-assessment"),
        courseId: "course-1",
      },
      { userId: "link-own" },
    );
    await res.text();
    expect(linkGenerationSpy).toHaveBeenCalledWith("link-own", "course-1", "gen-1");
  });

  it("links a chat by its session id", async () => {
    const res = await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "Evolutie" },
        messages: [{ role: "user", content: "hoi" }],
        sessionId: "session-linkchat",
        courseId: "course-1",
      },
      { userId: "link-chat" },
    );
    await res.text();
    expect(linkGenerationSpy).toHaveBeenCalledWith("link-chat", "course-1", "session-linkchat");
  });

  it("a refused link (someone else's course) is ignored: the generation is saved, the stream completes", async () => {
    linkGenerationSpy.mockResolvedValueOnce(null);
    const res = await invoke(
      {
        slug: "authentic-assessment",
        values: fullValues("authentic-assessment"),
        courseId: "not-mine",
      },
      { userId: "link-foreign" },
    );
    const text = await res.text();
    expect(saveGenerationSpy).toHaveBeenCalledTimes(1);
    expect(text).toContain("event: done");
    expect(sseErrorMessage(text)).toBeNull();
  });

  it("no courseId → no link", async () => {
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "link-none" },
    );
    await res.text();
    expect(saveGenerationSpy).toHaveBeenCalledTimes(1);
    expect(linkGenerationSpy).not.toHaveBeenCalled();
  });

  it("links to the item the tool was opened for (P27.4)", async () => {
    const res = await invoke(
      {
        slug: "authentic-assessment",
        values: fullValues("authentic-assessment"),
        courseId: "course-1",
        itemId: "item-1",
      },
      { userId: "link-item" },
    );
    await res.text();
    expect(linkGenerationSpy).toHaveBeenCalledWith("link-item", "course-1", "gen-1", "item-1");
  });

  it("an item without a course links nothing (P27.4)", async () => {
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment"), itemId: "i" },
      { userId: "link-item-only" },
    );
    await res.text();
    expect(linkGenerationSpy).not.toHaveBeenCalled();
  });

  it("an oversized itemId → invalidRequest (P27.4)", async () => {
    const res = await invoke(
      {
        slug: "authentic-assessment",
        values: fullValues("authentic-assessment"),
        courseId: "course-1",
        itemId: "x".repeat(101),
      },
      { userId: "link-item-big" },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
  });

  it("an oversized courseId → invalidRequest", async () => {
    const res = await invoke(
      {
        slug: "authentic-assessment",
        values: fullValues("authentic-assessment"),
        courseId: "x".repeat(101),
      },
      { userId: "link-big" },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
  });
});

describe("api.stream — refusals (localized SSE, no provider call)", () => {
  it("[1] unknown slug → unknownTool", async () => {
    const res = await invoke({ slug: "no-such-tool", values: {} }, { userId: "r-unknown" });
    expect(sseErrorMessage(await res.text())).toBe(m.error.unknownTool);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[2] unauthenticated → unauthorized", async () => {
    getUserMock.mockResolvedValueOnce(null);
    const res = await invoke({ slug: "socratic-partner", values: { chapter: "x" } });
    expect(sseErrorMessage(await res.text())).toBe(m.error.unauthorized);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[4] instance-disabled tool → notAllowed", async () => {
    await settings.setToolStand("socratic-partner", "off");
    const res = await invoke(
      { slug: "socratic-partner", values: { chapter: "x" } },
      { userId: "r-disabled" },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.notAllowed);
    expect(streamChatSpy).not.toHaveBeenCalled();
    await settings.setToolStand("socratic-partner", null); // reset
  });

  it("[5a] non-JSON body → invalidRequest", async () => {
    const res = await invoke("this is not json{", { userId: "r-nonjson" });
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[5b] body missing slug → invalidRequest", async () => {
    const res = await invoke({ values: {} }, { userId: "r-noslug" });
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[5c] oversized declared content-length → invalidRequest", async () => {
    const res = await invoke(
      { slug: "socratic-partner", values: { chapter: "x" } },
      { userId: "r-clen", headers: { "content-length": String(26 * 1024 * 1024) } },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[6] a form value over the per-field cap → invalidRequest", async () => {
    const res = await invoke(
      { slug: "socratic-partner", values: { chapter: "x".repeat(30_000) } },
      { userId: "r-bigvalue" },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[6b] a report in a document field above the plain-field cap reaches the model", async () => {
    const report = "stageverslag ".repeat(5_000).trim(); // 65k chars ≈ a 25-page report
    const res = await invoke(
      {
        slug: "stage-assessment",
        values: { ...fullValues("stage-assessment"), document: report },
      },
      { userId: "r-longdoc" },
    );
    expect(sseErrorMessage(await res.text())).toBeNull();
    expect(JSON.stringify(streamChatSpy.mock.calls[0]?.[0])).toContain(report);
  });

  it("[6c] a plain field keeps its cap, even on a tool with a document field", async () => {
    const res = await invoke(
      {
        slug: "stage-assessment",
        values: { ...fullValues("stage-assessment"), submissionNotes: "x".repeat(30_000) },
      },
      { userId: "r-bignotes" },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[6d] a document over its cap says so and names the limit", async () => {
    const res = await invoke(
      {
        slug: "stage-assessment",
        values: { ...fullValues("stage-assessment"), document: "x".repeat(300_001) },
      },
      { userId: "r-hugedoc" },
    );
    const message = sseErrorMessage(await res.text());
    expect(message).toContain("te lang");
    expect(message).toContain("300.000");
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[7] a messages array beyond the maximum → invalidRequest", async () => {
    const messages = Array.from({ length: 101 }, () => ({ role: "user", content: "hi" }));
    const res = await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, messages },
      { userId: "r-manymsg" },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.invalidRequest);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[8] images to a non-vision model → modelNoVision", async () => {
    const res = await invoke(
      {
        slug: "math-grading",
        values: fullValues("math-grading"),
        model: "claude-code", // client-selectable but non-vision
        images: [{ mediaType: "image/png", dataBase64: "iVBORw0KGgo=" }],
      },
      { userId: "r-vision" },
    );
    const expected = m.error.modelNoVision.replace(
      "{model}",
      resolveModelInfo("claude-code").displayName,
    );
    expect(sseErrorMessage(await res.text())).toBe(expected);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[9] rate-limited past the per-minute budget (admin, quota-exempt) → rateLimited", async () => {
    const admin = "r-rate-admin";
    for (let i = 0; i < 5; i++) {
      const res = await invoke(
        { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
        { userId: admin, role: "admin" },
      );
      await res.text(); // release the concurrency slot
    }
    expect(streamChatSpy).toHaveBeenCalledTimes(5);
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: admin, role: "admin" },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.rateLimited);
    expect(streamChatSpy).toHaveBeenCalledTimes(5); // 6th never reached the provider
  });

  it("[10] over the daily token brake (non-admin) → quotaExceeded", async () => {
    const teacher = "r-quota";
    const { recordUsage } = await import("~/server/repositories/usage.server");
    await recordUsage(teacher, { chars: 1, tokens: 100 });
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: teacher },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.quotaExceeded);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });

  it("[11] a cookie from before a password change is treated as unauthenticated", async () => {
    // Real getUser + real session cookies for this one test.
    getUserMock.mockImplementation((req: Request) => realAuth.getUser(req));
    const u = await users.createUser({
      name: "Stale Session",
      email: "stale@example.com",
      passwordHash: "scrypt:aa:bb",
      role: "teacher",
    });
    const staleCookie = (await realAuth.createUserSession(u.id, "/")).headers
      .get("Set-Cookie")!
      .split(";")[0];
    // A password change bumps the DB sessionVersion, invalidating the first cookie.
    await users.updateUserPassword(u.id, "scrypt:cc:dd");

    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { cookie: staleCookie },
    );
    expect(sseErrorMessage(await res.text())).toBe(m.error.unauthorized);
    expect(streamChatSpy).not.toHaveBeenCalled();
  });
});

// ════════════════════════════════════════════════════════════════════════════
// Model allow-list + maxTokens (ported from stream-validation/availability)
// ════════════════════════════════════════════════════════════════════════════

describe("api.stream — model allow-list & budget", () => {
  it("ignores a non-client-selectable model (Opus) and uses the tool default", async () => {
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-opus-4-8" },
      { userId: "allow-opus" },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-sonnet-5-5");
  });

  it("honours a client-selectable model (Haiku)", async () => {
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-haiku-4-5" },
      { userId: "allow-haiku" },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-haiku-4-5");
  });

  it("falls back to the tool default when the requested model is not admin-enabled", async () => {
    await settings.setEnabledModels(["claude-sonnet-5-5"]);
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-haiku-4-5" },
      { userId: "avail-model" },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-sonnet-5-5");
    await settings.setEnabledModels(null); // reset
  });

  it("[P13] a per-teacher assignment blocks a model outside it (falls back to default)", async () => {
    await settings.setEnabledModels(null); // instance base = full catalog
    const teacherId = "p13-assigned-teacher";
    await users.setUserAssignedModels(teacherId, ["claude-sonnet-4-6"]); // haiku not assigned
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-haiku-4-5" },
      { userId: teacherId }, // default role teacher
    );
    // haiku ∉ the teacher's set → refused → tool default (sonnet), not the forced haiku.
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-sonnet-4-6");
    await users.setUserAssignedModels(teacherId, null); // reset
  });

  it("[P18] a teacher's own set may include a model the instance disabled", async () => {
    await settings.setEnabledModels(["claude-sonnet-4-6"]); // haiku NOT enabled instance-wide
    const teacherId = "p18-override-teacher";
    await users.setUserAssignedModels(teacherId, ["claude-haiku-4-5"]);
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-haiku-4-5" },
      { userId: teacherId },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-haiku-4-5");
    await users.setUserAssignedModels(teacherId, null); // reset
    await settings.setEnabledModels(null);
  });

  it("[P18] a CLI model is refused in production and falls back to the tool default", async () => {
    await settings.setEnabledModels(null);
    vi.stubEnv("NODE_ENV", "production");
    try {
      await invoke(
        { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-code" },
        { userId: "p18-prod-teacher" },
      );
    } finally {
      vi.unstubAllEnvs();
    }
    expect(streamChatSpy.mock.calls[0]![0].model).toBe(
      getToolBySlug("socratic-partner")!.defaultModel,
    );
  });

  it("[P14] an uncurated instance still honours a local/CLI model (back-compat)", async () => {
    await settings.setEnabledModels(null); // nothing curated → local stays available
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-code" },
      { userId: "p14-uncurated-teacher" },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-code");
  });

  it("[P14] a CLI model disabled instance-wide falls back to the tool default", async () => {
    await settings.setEnabledModels(["claude-sonnet-4-6"]); // claude-code NOT enabled
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-code" },
      { userId: "p14-curated-teacher" },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-sonnet-4-6");
    await settings.setEnabledModels(null); // reset
  });

  it("[P14] a local/CLI model outside a teacher's assigned set is refused", async () => {
    await settings.setEnabledModels(null);
    const teacherId = "p14-assigned-teacher";
    await users.setUserAssignedModels(teacherId, ["claude-sonnet-4-6"]); // claude-code excluded
    await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "x" },
        model: "claude-code", // not free-passed → falls back to default
      },
      { userId: teacherId },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-sonnet-4-6");
    await users.setUserAssignedModels(teacherId, null); // reset
  });

  it("streams with the tool's configured maxTokens budget", async () => {
    await invoke({ slug: "socratic-partner", values: { chapter: "x" } }, { userId: "budget" });
    expect(streamChatSpy.mock.calls[0]![0].maxTokens).toBe(2048); // chat tutor budget
  });

  it("[thinking] forwards the body's thinking flag to the provider", async () => {
    await invoke(
      { slug: "socratic-partner", values: { chapter: "x" }, thinking: false },
      { userId: "think-off" },
    );
    expect(streamChatSpy.mock.calls[0]![0].thinking).toBe(false);
  });

  it("[thinking] leaves the flag undefined when the body omits it (model default)", async () => {
    await invoke({ slug: "socratic-partner", values: { chapter: "x" } }, { userId: "think-unset" });
    expect(streamChatSpy.mock.calls[0]![0].thinking).toBeUndefined();
  });

  it("[models] a retired model hands over to its newest version; a retiring one may finish", async () => {
    const store = await import("~/server/modelRegistry.server");
    const reg = await import("~/lib/ai/modelRegistry");
    const added = reg.addModel(reg.EMPTY_REGISTRY, {
      provider: "anthropic",
      apiId: "claude-haiku-5-5",
      displayName: "Claude Haiku 5.5",
      supportsImages: true,
      alwaysThinks: true,
      clientSelectable: true,
    });
    if (!added.ok) throw new Error(added.error);
    const up = reg.startUpgrade(added.registry, "claude-haiku-4-5", added.id);
    if (!up.ok) throw new Error(up.error);
    await store.saveModelRegistry(up.registry);
    const body = { slug: "socratic-partner", values: { chapter: "x" }, model: "claude-haiku-4-5" };
    await invoke(body, { userId: "retiring-chat" });
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("claude-haiku-4-5");

    const done = reg.finishUpgrade(up.registry, "claude-haiku-4-5");
    if (!done.ok) throw new Error(done.error);
    await store.saveModelRegistry(done.registry);
    streamChatSpy.mockClear();
    await invoke(body, { userId: "retired-chat" });
    expect(streamChatSpy.mock.calls[0]![0].model).toBe(added.id);
    await store.saveModelRegistry(reg.EMPTY_REGISTRY); // reset
  });

  it("[bugfix] a teacher assigned ONLY a local model is served it, never the disabled tool default", async () => {
    await settings.setEnabledModels(null); // uncurated instance → local model is free
    const teacherId = "local-only-teacher";
    await users.setUserAssignedModels(teacherId, ["ollama::qwen3.6:27b-coding-nvfp4"]); // Sonnet NOT allowed

    // The teacher explicitly picks their only model → used verbatim.
    await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "x" },
        model: "ollama::qwen3.6:27b-coding-nvfp4",
      },
      { userId: teacherId },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("ollama::qwen3.6:27b-coding-nvfp4");

    // The reported bug: a stale client sends the (disabled) tool default. The
    // server must NOT serve it — it substitutes the teacher's only allowed model.
    streamChatSpy.mockClear();
    await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "x" },
        model: "claude-sonnet-4-6", // disabled for this teacher
      },
      { userId: teacherId },
    );
    expect(streamChatSpy.mock.calls[0]![0].model).toBe("ollama::qwen3.6:27b-coding-nvfp4");
    expect(streamChatSpy.mock.calls[0]![0].model).not.toBe("claude-sonnet-4-6");
    await users.setUserAssignedModels(teacherId, null); // reset
  });
});

// ════════════════════════════════════════════════════════════════════════════
// SSE mechanics
// ════════════════════════════════════════════════════════════════════════════

describe("api.stream — the teacher closes the tab", () => {
  it("aborts the model call when the request is aborted", async () => {
    const tab = new AbortController();
    await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "abort-request", signal: tab.signal },
    );
    const signal = streamChatSpy.mock.calls.at(-1)?.[0].signal as AbortSignal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal.aborted).toBe(false);
    tab.abort();
    expect(signal.aborted).toBe(true);
  });

  it("aborts the model call when the response stream is cancelled", async () => {
    streamChatSpy.mockImplementation(async function* (opts: { signal: AbortSignal }) {
      yield "begin";
      await new Promise((_, reject) =>
        opts.signal.addEventListener("abort", () => reject(new Error("aborted"))),
      );
    });
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "abort-cancel" },
    );
    const reader = res.body!.getReader();
    await reader.read();
    await reader.cancel();
    const signal = streamChatSpy.mock.calls.at(-1)?.[0].signal as AbortSignal;
    expect(signal.aborted).toBe(true);
    await vi.waitFor(() => expect(saveGenerationSpy).not.toHaveBeenCalled());
  });
});

describe("api.stream — SSE mechanics", () => {
  it("emits token frames in order followed by a done frame", async () => {
    streamChatSpy.mockImplementation(async function* () {
      yield "Hel";
      yield "lo";
    });
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "sse-order" },
    );
    const text = await res.text();
    expect(sseTokens(text)).toEqual(["Hel", "lo"]);
    expect(text).toContain("event: done");
  });

  it("a mid-stream provider throw produces a trailing localized error frame (via sseStream)", async () => {
    async function* failing() {
      yield "partial";
      throw new Error("kaboom");
    }
    const stream = sseStream(failing(), { formatError: () => "LOCALIZED-ERROR" });
    const text = await new Response(stream).text();
    expect(sseTokens(text)).toEqual(["partial"]);
    expect(sseErrorMessage(text)).toBe("LOCALIZED-ERROR");
    expect(text).not.toContain("event: done"); // a failed stream never "completes"
  });
});

describe("api.stream — measures AI use per tool and model (usage dashboard)", () => {
  const tokens = { input: 40, cacheRead: 900, cacheWrite: 0, output: 25, reasoning: 0 };
  let aiUsage: typeof import("~/server/repositories/aiUsage.server");
  let usage: typeof import("~/server/repositories/usage.server");
  beforeAll(async () => {
    aiUsage = await import("~/server/repositories/aiUsage.server");
    usage = await import("~/server/repositories/usage.server");
  });

  it("records a one-shot call's tokens, cache included, and feeds the quota real output tokens", async () => {
    streamChatSpy.mockImplementation(async function* (opts: { onUsage?: (u: unknown) => void }) {
      yield "ok";
      opts.onUsage?.(tokens);
    });
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "meter-oneshot" },
    );
    await res.text();
    const [row] = await aiUsage.listAiUsage("meter-oneshot", usage.utcDay());
    expect(row).toMatchObject({
      source: "authentic-assessment",
      calls: 1,
      inputTokens: 40,
      cacheReadTokens: 900,
      outputTokens: 25,
    });
    expect((await usage.getTodayUsage("meter-oneshot")).outputTokens).toBe(25);
  });

  it("records a chat turn too", async () => {
    streamChatSpy.mockImplementation(async function* (opts: { onUsage?: (u: unknown) => void }) {
      yield "ok";
      opts.onUsage?.(tokens);
    });
    const res = await invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "Evolutie" },
        messages: [{ role: "user", content: "hoi" }],
        sessionId: "session-meter-chat",
      },
      { userId: "meter-chat" },
    );
    await res.text();
    const [row] = await aiUsage.listAiUsage("meter-chat", usage.utcDay());
    expect(row).toMatchObject({ source: "socratic-partner", calls: 1, outputTokens: 25 });
  });

  it("counts a call that breaks off mid-stream as failed, with unknown tokens", async () => {
    streamChatSpy.mockImplementation(async function* () {
      yield "partial";
      throw new Error("kaboom");
    });
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "meter-fail" },
    );
    await res.text();
    await vi.waitFor(async () => {
      const [row] = await aiUsage.listAiUsage("meter-fail", usage.utcDay());
      expect(row).toMatchObject({ calls: 1, failedCalls: 1, unmeteredCalls: 1 });
    });
  });

  /** A model that writes until it is aborted. */
  function untilAborted() {
    streamChatSpy.mockImplementation(async function* (opts: { signal: AbortSignal }) {
      yield "begin";
      await new Promise((_, reject) =>
        opts.signal.addEventListener("abort", () => reject(new Error("aborted"))),
      );
    });
  }

  it("counts a call the teacher walked away from once, as failed", async () => {
    untilAborted();
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "meter-cancel" },
    );
    const reader = res.body!.getReader();
    await reader.read();
    await reader.cancel();
    await vi.waitFor(async () => {
      const [row] = await aiUsage.listAiUsage("meter-cancel", usage.utcDay());
      expect(row).toMatchObject({ calls: 1, failedCalls: 1, unmeteredCalls: 1 });
    });
    // Settled: no second count follows (the abort and the cancel are one walk-away).
    await new Promise((r) => setTimeout(r, 20));
    expect((await aiUsage.listAiUsage("meter-cancel", usage.utcDay()))[0]?.calls).toBe(1);
  });

  it("counts a call whose request was aborted once, as failed", async () => {
    untilAborted();
    const tab = new AbortController();
    const res = await invoke(
      { slug: "authentic-assessment", values: fullValues("authentic-assessment") },
      { userId: "meter-abort", signal: tab.signal },
    );
    const reader = res.body!.getReader();
    await reader.read();
    tab.abort();
    await reader.cancel().catch(() => {});
    await vi.waitFor(async () => {
      const [row] = await aiUsage.listAiUsage("meter-abort", usage.utcDay());
      expect(row).toMatchObject({ calls: 1, failedCalls: 1, unmeteredCalls: 1 });
    });
    // Settled: no second count follows (the abort and the cancel are one walk-away).
    await new Promise((r) => setTimeout(r, 20));
    expect((await aiUsage.listAiUsage("meter-abort", usage.utcDay()))[0]?.calls).toBe(1);
  });
});

describe("api.stream — the anonymiseerpoort (BESLUIT-2026-11-17-5)", () => {
  const chat = (privacy?: unknown) =>
    invoke(
      {
        slug: "socratic-partner",
        values: { chapter: "Evolutie" },
        messages: [{ role: "user", content: "Mail jan@school.nl even." }],
        ...(privacy ? { privacy } : {}),
      },
      { userId: "privacy-gate" },
    );

  it("without what the teacher saw it only counts: the text goes as it is", async () => {
    await (await chat()).text();
    expect(streamChatSpy.mock.calls[0]![0].messages[0].content).toContain("jan@school.nl");
  });

  it("sends nothing while something was not seen, and lays it before the teacher", async () => {
    const text = await (await chat({ approved: [], keep: [] })).text();
    expect(streamChatSpy).not.toHaveBeenCalled();
    const frame = /event: privacy\ndata: (.*)/.exec(text);
    expect(JSON.parse(frame![1]!)).toEqual({
      review: [{ value: "jan@school.nl", code: "E-MAIL-1", kind: "email", count: 1 }],
    });
  });

  it("replaces what was seen and streams the answer with the value back", async () => {
    streamChatSpy.mockImplementation(async function* () {
      yield "Stuur [E-MA";
      yield "IL-1] een bericht.";
    });
    const text = await (await chat({ approved: ["jan@school.nl"], keep: [] })).text();
    const { messages, system } = streamChatSpy.mock.calls[0]![0];
    expect(messages[0].content).toContain("Mail [E-MAIL-1] even.");
    expect(system).toMatch(/\[E-MAIL-1\]/);
    expect(sseTokens(text).join("")).toBe("Stuur jan@school.nl een bericht.");
  });

  it("refuses a malformed approval at the boundary", async () => {
    const text = await (await chat({ approved: "alles" })).text();
    expect(sseErrorMessage(text)).toBe(m.error.invalidRequest);
  });
});
