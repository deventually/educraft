import { describe, expect, it } from "vitest";
import { CourseDataSchema, emptyCourseData } from "~/lib/courses/schema";
import { COURSE_SIZES } from "~/lib/courses/types";
import { sizeShape } from "~/lib/courses/size";

describe("the size of a design (design routes, step 6)", () => {
  it("is a course, a workshop, a single lesson or a single test", () => {
    expect(COURSE_SIZES).toEqual(["course", "workshop", "lesson", "test"]);
  });

  it("is kept with the course, and optional", () => {
    expect(CourseDataSchema.parse({ ...emptyCourseData(), size: "workshop" }).size).toBe(
      "workshop",
    );
    expect(CourseDataSchema.parse(emptyCourseData()).size).toBeUndefined();
    expect(CourseDataSchema.safeParse({ ...emptyCourseData(), size: "semester" }).success).toBe(
      false,
    );
  });

  it("decides what the design shows: weeks only for a course", () => {
    expect(sizeShape(undefined)).toEqual({ weeks: true, lessons: true, tests: true });
    expect(sizeShape("course")).toEqual({ weeks: true, lessons: true, tests: true });
    expect(sizeShape("workshop")).toEqual({ weeks: false, lessons: true, tests: true });
    expect(sizeShape("lesson")).toEqual({ weeks: false, lessons: true, tests: false });
    expect(sizeShape("test")).toEqual({ weeks: false, lessons: false, tests: true });
  });
});
