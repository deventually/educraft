import { describe, expect, it } from "vitest";
import { lessonTimeline } from "~/lib/courses/timeline";

describe("lessonTimeline: the build-up of a lesson as a bar (stuk 8, Cursus)", () => {
  it("is nothing while no method has minutes", () => {
    expect(lessonTimeline(undefined, 90)).toBeNull();
    expect(lessonTimeline([], 90)).toBeNull();
    expect(lessonTimeline([{ methodId: "retrieval-quiz" }], 90)).toBeNull();
  });

  it("lists the methods with minutes in order, and what is still open of the lesson", () => {
    expect(
      lessonTimeline(
        [
          { methodId: "retrieval-quiz", minutes: 20 },
          { methodId: "think-pair-share" },
          { methodId: "guided-practice", minutes: 40 },
          { methodId: "exit-ticket", minutes: 10 },
        ],
        90,
      ),
    ).toEqual({
      segments: [
        { methodId: "retrieval-quiz", minutes: 20 },
        { methodId: "guided-practice", minutes: 40 },
        { methodId: "exit-ticket", minutes: 10 },
      ],
      planned: 70,
      open: 20,
      over: 0,
    });
  });

  it("says how far a lesson runs over, and has nothing open then", () => {
    expect(lessonTimeline([{ methodId: "guided-practice", minutes: 100 }], 90)).toMatchObject({
      planned: 100,
      open: 0,
      over: 10,
    });
  });

  it("has nothing open and nothing over without a lesson length", () => {
    expect(lessonTimeline([{ methodId: "guided-practice", minutes: 45 }])).toMatchObject({
      planned: 45,
      open: 0,
      over: 0,
    });
  });
});
