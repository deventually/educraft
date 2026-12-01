import { describe, it, expect } from "vitest";
import { getEnabledTools } from "~/lib/registry";
import { GOALS, GOAL_ORDER, TOOL_GOALS } from "~/lib/registry/goals";
import { TOOL_KEYWORDS } from "~/lib/registry/keywords";

describe("teaching-goal taxonomy", () => {
  const enabled = getEnabledTools();

  it("maps every enabled tool to a known goal", () => {
    for (const tool of enabled) {
      const goal = TOOL_GOALS[tool.slug];
      expect(goal, `${tool.slug} has no goal`).toBeDefined();
      expect(GOALS[goal!]).toBeDefined();
    }
  });

  it("GOAL_ORDER lists every goal exactly once", () => {
    expect([...GOAL_ORDER].sort()).toEqual(Object.keys(GOALS).sort());
    expect(new Set(GOAL_ORDER).size).toBe(GOAL_ORDER.length);
  });

  it("every goal has NL + EN name and blurb", () => {
    for (const goal of Object.values(GOALS)) {
      for (const field of [goal.name, goal.blurb] as const) {
        expect(typeof field).toBe("object");
        expect((field as Record<string, string>).nl?.trim()).toBeTruthy();
        expect((field as Record<string, string>).en?.trim()).toBeTruthy();
      }
      expect(goal.icon.trim()).toBeTruthy();
    }
  });

  it("goals carry no audience", () => {
    for (const goal of Object.values(GOALS)) {
      expect("audience" in goal).toBe(false);
    }
  });

  it("orders the tool page by the moment you use a tool (design routes, step 6)", () => {
    expect(GOAL_ORDER).toEqual(["design", "lesson", "test", "after", "students", "self"]);
    expect(GOAL_ORDER.map((g) => (GOALS[g].name as { nl: string }).nl)).toEqual([
      "Ontwerpen",
      "Een les maken",
      "Een toets maken",
      "Nakijken en terugkoppelen",
      "Werkvorm met AI",
      "Begeleiden en voor jezelf",
    ]);
  });

  it.each([
    ["lesson-plan", "lesson"],
    ["arcs-reactor", "lesson"],
    ["test-items", "test"],
    ["stage-assessment", "after"],
    ["test-analysis", "after"],
    ["socratic-partner", "students"],
    ["visit-report", "self"],
    ["difficult-conversation", "self"],
  ])("%s belongs to %s", (slug, moment) => {
    expect(TOOL_GOALS[slug]).toBe(moment);
  });

  it("puts every tool for students under Werkvorm met AI", () => {
    for (const tool of enabled.filter((t) => t.userType === "student"))
      expect(TOOL_GOALS[tool.slug], tool.slug).toBe("students");
  });

  it("every enabled tool has non-empty search keywords", () => {
    for (const tool of enabled) {
      const keywords = TOOL_KEYWORDS[tool.slug];
      expect(keywords, `${tool.slug} has no keywords`).toBeDefined();
      expect(keywords!.length).toBeGreaterThan(0);
    }
  });
});
