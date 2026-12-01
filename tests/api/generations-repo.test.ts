import { describe, it, expect, beforeAll } from "vitest";

// Point the DB at an isolated in-memory SQLite before any server module loads,
// so the repository under test never touches the on-disk dev database.
process.env.DATABASE_URL = "file::memory:";

type Repo = typeof import("~/server/repositories/generations.server");
let repo: Repo;

const USER_A = "gen-user-a";
const USER_B = "gen-user-b";

beforeAll(async () => {
  repo = await import("~/server/repositories/generations.server");
});

describe("upsertChatGeneration", () => {
  it("keeps a whole chat session in a single row, updated turn by turn", async () => {
    const id = "11111111-1111-1111-1111-111111111111";
    const base = {
      id,
      userId: USER_A,
      toolSlug: "mentorai",
      stageId: "mentor",
      model: "claude-sonnet-4-6",
      input: { discipline: "CS" },
      contextProfileId: null,
      outputLanguage: "en",
    };

    await repo.upsertChatGeneration({ ...base, transcript: "**You:**\n\nHi" });
    await repo.upsertChatGeneration({
      ...base,
      transcript: "**You:**\n\nHi\n\n**Assistant:**\n\nHello",
    });

    const mine = (await repo.listGenerations(USER_A, 50)).filter((g) => g.id === id);
    expect(mine).toHaveLength(1);
    expect(mine[0]!.outputMarkdown).toContain("**Assistant:**");
    expect(mine[0]!.toolSlug).toBe("mentorai");
  });

  it("preserves the original createdAt across turns (stable ordering)", async () => {
    const id = "22222222-2222-2222-2222-222222222222";
    const base = {
      id,
      userId: USER_A,
      toolSlug: "mentorai",
      model: "claude-sonnet-4-6",
      input: {},
      outputLanguage: "nl",
    };

    const first = await repo.upsertChatGeneration({ ...base, transcript: "a" });
    const second = await repo.upsertChatGeneration({ ...base, transcript: "a\n\nb" });
    expect(second.createdAt.getTime()).toBe(first.createdAt.getTime());
  });

  it("creates separate rows for separate sessions", async () => {
    await repo.upsertChatGeneration({
      id: "33333333-3333-3333-3333-333333333333",
      userId: USER_A,
      toolSlug: "mentorai",
      model: "m",
      input: {},
      outputLanguage: "en",
      transcript: "x",
    });
    await repo.upsertChatGeneration({
      id: "44444444-4444-4444-4444-444444444444",
      userId: USER_A,
      toolSlug: "mentorai",
      model: "m",
      input: {},
      outputLanguage: "en",
      transcript: "y",
    });
    const ids = (await repo.listGenerations(USER_A, 50)).map((g) => g.id);
    expect(ids).toContain("33333333-3333-3333-3333-333333333333");
    expect(ids).toContain("44444444-4444-4444-4444-444444444444");
  });
});

describe("upsertChatGeneration — going on from Mijn werk", () => {
  const base = {
    userId: USER_A,
    toolSlug: "mentorai",
    model: "m",
    input: {},
    outputLanguage: "nl",
  };

  it("saves the conversation as the next version of the chat it continues", async () => {
    const first = await repo.upsertChatGeneration({
      ...base,
      id: "55555555-5555-5555-5555-555555555555",
      transcript: "a",
    });
    const next = await repo.upsertChatGeneration({
      ...base,
      id: "66666666-6666-6666-6666-666666666666",
      transcript: "a\n\nb",
      continues: first.id,
    });
    expect(next.entryId).toBe(first.id);
    // A later turn of the same version keeps it in that entry.
    const again = await repo.upsertChatGeneration({
      ...base,
      id: next.id,
      transcript: "a\n\nb\n\nc",
      continues: first.id,
    });
    expect(again.entryId).toBe(first.id);
    const mine = await repo.listGenerations(USER_A, 50);
    expect(mine.find((g) => g.id === first.id)?.outputMarkdown).toBe("a");
  });

  it("makes a new entry when the continued chat is not the caller's", async () => {
    const theirs = await repo.upsertChatGeneration({
      ...base,
      userId: "gen-user-c",
      id: "77777777-7777-7777-7777-777777777777",
      transcript: "theirs",
    });
    const mine = await repo.upsertChatGeneration({
      ...base,
      id: "88888888-8888-8888-8888-888888888888",
      transcript: "mine",
      continues: theirs.id,
    });
    expect(mine.entryId).toBeNull();
  });
});

describe("per-user scoping", () => {
  it("lists only the requesting user's generations", async () => {
    await repo.saveGeneration({
      userId: USER_B,
      toolSlug: "guided-reflection",
      model: "m",
      input: {},
      outputLanguage: "nl",
      outputMarkdown: "B's work",
    });

    const aIds = (await repo.listGenerations(USER_A, 50)).map((g) => g.id);
    const bList = await repo.listGenerations(USER_B, 50);
    expect(bList.every((g) => g.outputMarkdown === "B's work")).toBe(true);
    // None of B's rows appear in A's list.
    expect(bList.some((g) => aIds.includes(g.id))).toBe(false);
  });

  it("only deletes a generation the requesting user owns", async () => {
    const row = await repo.saveGeneration({
      userId: USER_A,
      toolSlug: "guided-reflection",
      model: "m",
      input: {},
      outputLanguage: "nl",
      outputMarkdown: "A's private row",
    });

    // B cannot delete A's row.
    await repo.deleteGeneration(USER_B, row.id);
    expect((await repo.listGenerations(USER_A, 50)).some((g) => g.id === row.id)).toBe(true);

    // A can delete their own.
    await repo.deleteGeneration(USER_A, row.id);
    expect((await repo.listGenerations(USER_A, 50)).some((g) => g.id === row.id)).toBe(false);
  });
});

describe("versions of one piece of work (verder gaan vanuit Mijn werk)", () => {
  const save = (userId: string, continues?: string, toolSlug = "lesson-plan") =>
    repo.saveGeneration({
      userId,
      toolSlug,
      model: "test",
      input: {},
      outputLanguage: "nl",
      outputMarkdown: "# Les",
      continues,
    });

  it("keeps a new version under the entry it continues", async () => {
    const first = await save(USER_A);
    const second = await save(USER_A, first.id);
    const third = await save(USER_A, second.id);
    expect(first.entryId).toBeNull();
    expect(second.entryId).toBe(first.id);
    expect(third.entryId).toBe(first.id);
  });

  it("makes a new entry when the work it continues is not the caller's own of this tool", async () => {
    const theirs = await save(USER_B);
    expect((await save(USER_A, theirs.id)).entryId).toBeNull();
    const other = await save(USER_A, undefined, "differentiation");
    expect((await save(USER_A, other.id)).entryId).toBeNull();
  });

  it("knows an entry only for its owner and its own tool", async () => {
    const first = await save(USER_A);
    const second = await save(USER_A, first.id);
    expect(await repo.entryOf(USER_A, "lesson-plan", first.id)).toBe(first.id);
    // A version points to its entry, and the entry stays known when its first version is gone.
    expect(await repo.entryOf(USER_A, "lesson-plan", second.id)).toBe(first.id);
    await repo.deleteGeneration(USER_A, first.id);
    expect(await repo.entryOf(USER_A, "lesson-plan", first.id)).toBe(first.id);
    expect(await repo.entryOf(USER_B, "lesson-plan", first.id)).toBeNull();
    expect(await repo.entryOf(USER_A, "differentiation", first.id)).toBeNull();
    expect(await repo.entryOf(USER_A, "lesson-plan", "nope")).toBeNull();
  });

  it("deletes a whole entry with all its versions, only the owner's", async () => {
    const first = await save(USER_A);
    const second = await save(USER_A, first.id);
    const other = await save(USER_A);
    await repo.deleteGenerationEntry(USER_B, first.id);
    expect(await repo.getGeneration(USER_A, second.id)).toBeDefined();
    await repo.deleteGenerationEntry(USER_A, first.id);
    expect(await repo.getGeneration(USER_A, first.id)).toBeUndefined();
    expect(await repo.getGeneration(USER_A, second.id)).toBeUndefined();
    expect(await repo.getGeneration(USER_A, other.id)).toBeDefined();
  });
});
