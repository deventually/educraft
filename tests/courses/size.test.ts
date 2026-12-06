import { describe, expect, it } from "vitest";
import { CourseDataSchema, emptyCourseData } from "~/lib/courses/schema";
import { COURSE_SIZES, type CourseSize } from "~/lib/courses/types";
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
    const shown = (size?: CourseSize) => {
      const { weeks, lessons, tests } = sizeShape(size);
      return { weeks, lessons, tests };
    };
    expect(shown(undefined)).toEqual({ weeks: true, lessons: true, tests: true });
    expect(shown("course")).toEqual({ weeks: true, lessons: true, tests: true });
    expect(shown("workshop")).toEqual({ weeks: false, lessons: true, tests: true });
    expect(shown("lesson")).toEqual({ weeks: false, lessons: true, tests: false });
    expect(shown("test")).toEqual({ weeks: false, lessons: false, tests: true });
  });

  it("decides how outcomes must be tested: by a summative test in a course, by the test itself in a single test, not at all in a workshop or a single lesson", () => {
    expect(sizeShape(undefined).assessedBy).toBe("summative");
    expect(sizeShape("workshop").assessedBy).toBeNull();
    expect(sizeShape("lesson").assessedBy).toBeNull();
    expect(sizeShape("test").assessedBy).toBe("any");
  });

  it("gives only a course a study load", () => {
    expect(COURSE_SIZES.filter((size) => sizeShape(size).studyLoad)).toEqual(["course"]);
  });

  it("puts only a course in a programme or a learning line (design routes, part 4)", () => {
    expect(COURSE_SIZES.filter((size) => sizeShape(size).programme)).toEqual(["course"]);
    expect(sizeShape(undefined).programme).toBe(true);
  });
});
