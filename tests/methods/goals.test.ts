import { describe, expect, it } from "vitest";
import { getMethod, METHODS } from "~/lib/methods/catalogue";
import { METHOD_GOALS, methodsForStrategy } from "~/lib/methods/goals";
import { STRATEGY_IDS } from "~/lib/methods/strategies";

// Seam: the lookup table behind "Wat wil je bereiken?" (design routes, step 4). No AI.
describe("methods by goal", () => {
  it("names every goal in Dutch and English, with methods from the catalogue only", () => {
    expect(METHOD_GOALS.length).toBeGreaterThanOrEqual(7);
    for (const g of METHOD_GOALS) {
      expect(g.name.nl, g.id).toBeTruthy();
      expect(g.name.en, g.id).toBeTruthy();
      expect(g.methodIds.length, g.id).toBeGreaterThan(0);
      for (const id of g.methodIds) expect(getMethod(id), `${g.id}: ${id}`).toBeDefined();
    }
  });

  it("has unique goal ids", () => {
    const ids = METHOD_GOALS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("starts with Bastiaan's first goal: learning a skill by demonstration and guided practice", () => {
    expect(METHOD_GOALS[0]).toMatchObject({
      id: "skill",
      name: { nl: "Een handeling aanleren" },
      methodIds: ["demonstration", "guided-practice"],
    });
  });
});

describe("methods by learning strategy", () => {
  it("offers the catalogue's methods that use a strategy, in catalogue order", () => {
    const retrieval = methodsForStrategy("retrieval");
    expect(retrieval).toContain("retrieval-quiz");
    expect(retrieval).toEqual(
      METHODS.filter((m) => m.strategies.includes("retrieval")).map((m) => m.id),
    );
  });

  it("offers retrieval methods for spaced practice: spacing is retrieval over earlier weeks", () => {
    expect(methodsForStrategy("spaced")).toEqual(methodsForStrategy("retrieval"));
  });

  it("offers something for each of the six", () => {
    for (const s of STRATEGY_IDS) expect(methodsForStrategy(s).length, s).toBeGreaterThan(0);
  });
});
