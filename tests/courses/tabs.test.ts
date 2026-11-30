import { describe, expect, it } from "vitest";
import { COURSE_TABS, courseTab, courseTabHref } from "~/lib/courses/tabs";

// Seam: the tab a course page shows, read from its URL, and the link to a tab.
describe("course tabs", () => {
  it("has three tabs, the design first (design routes, step 2)", () => {
    expect(COURSE_TABS).toEqual(["design", "check", "settings"]);
  });

  it("reads a known tab, and falls back to the design", () => {
    expect(courseTab("check")).toBe("check");
    expect(courseTab("settings")).toBe("settings");
    expect(courseTab(null)).toBe("design");
    expect(courseTab("")).toBe("design");
    expect(courseTab("nonsense")).toBe("design");
  });

  it("reads the five old tabs as the tab that holds them now, so old links keep working", () => {
    expect(courseTab("overview")).toBe("design");
    expect(courseTab("outcomes")).toBe("design");
    expect(courseTab("plan")).toBe("design");
    expect(courseTab("documents")).toBe("settings");
  });

  it("links the design without a parameter, and keeps an anchor", () => {
    expect(courseTabHref("c1", "design")).toBe("/courses/c1");
    expect(courseTabHref("c1", "settings")).toBe("/courses/c1?tab=settings");
    expect(courseTabHref("c 1", "design", "item-a3")).toBe("/courses/c%201#item-a3");
  });

  it("links an old tab name to the tab that holds it now", () => {
    expect(courseTabHref("c1", "plan", "item-a3")).toBe("/courses/c1#item-a3");
    expect(courseTabHref("c1", "documents", "linked-work")).toBe(
      "/courses/c1?tab=settings#linked-work",
    );
  });
});
