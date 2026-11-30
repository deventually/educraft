import { describe, expect, it } from "vitest";
import { adviceOf, emptyLive, liveReducer, PROMPT_MAX, type Prompt } from "~/lib/lessonMode/live";

const add = (text: string, phase = 0) => liveReducer(emptyLive(), { type: "prompt", phase, text });

describe("liveReducer", () => {
  it("adds a statement to a phase, trimmed, and ignores an empty one", () => {
    const s = liveReducer(add("  Een sleutel is uniek.  ", 2), {
      type: "prompt",
      phase: 2,
      text: " ",
    });
    expect(s.prompts).toEqual([{ id: 1, phase: 2, text: "Een sleutel is uniek." }]);
  });

  it("caps a statement's length", () => {
    expect(add("x".repeat(900)).prompts[0]?.text).toHaveLength(PROMPT_MAX);
  });

  it("shows one statement at a time, and takes it off again", () => {
    let s = liveReducer(add("A"), { type: "prompt", phase: 0, text: "B" });
    s = liveReducer(s, { type: "show", id: 2 });
    expect(s.shown).toBe(2);
    expect(liveReducer(s, { type: "show", id: null }).shown).toBeNull();
    expect(liveReducer(s, { type: "show", id: 9 }).shown).toBe(2);
  });

  it("keeps what the teacher saw, in a first and a second round", () => {
    let s = liveReducer(add("A"), { type: "read", id: 1, round: 1, value: "mixed" });
    s = liveReducer(s, { type: "read", id: 1, round: 2, value: "green" });
    expect(s.prompts[0]).toMatchObject({ first: "mixed", again: "green" });
  });

  it("drops a statement, and takes it off the screen", () => {
    let s = liveReducer(add("A"), { type: "show", id: 1 });
    s = liveReducer(s, { type: "drop", id: 1 });
    expect(s).toEqual({ prompts: [], shown: null, next: 2 });
  });

  it("never reuses the number of a dropped statement", () => {
    let s = liveReducer(add("A"), { type: "drop", id: 1 });
    s = liveReducer(s, { type: "prompt", phase: 0, text: "B" });
    expect(s.prompts[0]?.id).toBe(2);
  });
});

describe("adviceOf", () => {
  const p = (x: Partial<Prompt>): Prompt => ({ id: 1, phase: 0, text: "A", ...x });
  it.each([
    [{}, null],
    [{ first: "green" }, "next"],
    [{ first: "mixed" }, "discuss"],
    [{ first: "red" }, "explain"],
    [{ first: "mixed", again: "green" }, "next"],
    [{ first: "red", again: "mixed" }, "next"],
    [{ first: "red", again: "red" }, "followUp"],
  ] as const)("advises %o as %s", (x, advice) => {
    expect(adviceOf(p(x))).toBe(advice);
  });
});
