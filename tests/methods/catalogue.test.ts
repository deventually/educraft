import { describe, expect, it } from "vitest";
import { getMethod, METHOD_GROUPS, METHODS } from "~/lib/methods/catalogue";
import { STRATEGIES, STRATEGY_IDS } from "~/lib/methods/strategies";
import { getPrompt } from "~/lib/prompts";

describe("the catalogue of teaching methods (BESLUIT-2026-11-30-6)", () => {
  it("holds fifty methods in five groups of ten", () => {
    expect(METHODS).toHaveLength(50);
    expect(METHOD_GROUPS).toHaveLength(5);
    for (const g of METHOD_GROUPS)
      expect(
        METHODS.filter((m) => m.group === g.id),
        g.id,
      ).toHaveLength(10);
  });

  it("gives every method a stable English slug, never shown", () => {
    const ids = METHODS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it("is bilingual: a name and a one-sentence description in Dutch and English", () => {
    for (const x of [...METHODS, ...METHOD_GROUPS]) {
      expect(x.name.nl.trim(), x.id).not.toBe("");
      expect(x.name.en.trim(), x.id).not.toBe("");
    }
    for (const m of METHODS) {
      expect(m.description.nl, m.id).toMatch(/\.$/);
      expect(m.description.en, m.id).toMatch(/\.$/);
    }
    const names = (l: "nl" | "en") => METHODS.map((m) => m.name[l]);
    expect(new Set(names("nl")).size).toBe(50);
    expect(new Set(names("en")).size).toBe(50);
  });

  it("links a method only to the six learning strategies, each at most once", () => {
    for (const m of METHODS) {
      for (const s of m.strategies) expect(STRATEGY_IDS, m.id).toContain(s);
      expect(new Set(m.strategies).size, m.id).toBe(m.strategies.length);
    }
    // The first mapping (BESLUIT-2026-11-30-3): a retrieval quiz is retrieval practice.
    expect(getMethod("retrieval-quiz")?.strategies).toContain("retrieval");
    expect(getMethod("concept-map")?.strategies).toContain("dual-coding");
  });

  it("finds a method by id and nothing for an unknown one", () => {
    expect(getMethod("role-play")?.name.nl).toBe("Rollenspel");
    expect(getMethod("made-up")).toBeUndefined();
  });
});

describe("the six learning strategies (BESLUIT-2026-11-30-3)", () => {
  it("are the six of appendix G, in the book's order", () => {
    expect(STRATEGY_IDS).toEqual([
      "retrieval",
      "spaced",
      "interleaving",
      "dual-coding",
      "concrete-examples",
      "elaboration",
    ]);
    expect(STRATEGIES.map((s) => s.id)).toEqual([...STRATEGY_IDS]);
  });

  it("carry the names the engagement check already shows teachers", () => {
    const prompt = getPrompt("engagement-check@v1").runtime;
    for (const s of STRATEGIES) {
      expect(prompt.nl, s.id).toContain(s.name.nl);
      expect(prompt.en, s.id).toContain(s.name.en);
    }
  });
});
