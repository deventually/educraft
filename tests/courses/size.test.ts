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
    expect(sizeShape(undefined)).toMatchObject({ weeks: true, lessons: true, tests: true });
    expect(sizeShape("course")).toMatchObject({ weeks: true, lessons: true, tests: true });
    expect(sizeShape("workshop")).toMatchObject({ weeks: false, lessons: true, tests: true });
    expect(sizeShape("lesson")).toMatchObject({ weeks: false, lessons: true, tests: false });
    expect(sizeShape("test")).toMatchObject({ weeks: false, lessons: false, tests: true });
  });

  it("puts only a course in a programme or a learning line (design routes, part 4)", () => {
    expect(COURSE_SIZES.filter((size) => sizeShape(size).programme)).toEqual(["course"]);
    expect(sizeShape(undefined).programme).toBe(true);
  });
});
