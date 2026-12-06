import type { Messages } from "../nl";

/** The list of designs: a course, workshop, single lesson or single test (design routes, part 4). */
export const designs: Messages["designs"] = {
  archive: "Archive",
  archived: {
    intro:
      "Designs you no longer teach. They are not in your list, on Start or in the tools, but they are not gone: you can open, restore or delete them.",
    title: "Archive ({count})",
  },
  archivedNotice: {
    body: "It is not in your list, on Start or in the tools. You can still open and change it.",
    title: "This design is in the archive",
  },
  copyName: "{name} (copy)",
  duplicate: "Duplicate",
  errorNotAllowed: "Only the owner or a co-owner can duplicate or archive this design.",
  filter: {
    all: "All ({count})",
    label: "Show",
    none: "You have no {size} in your list.",
    sizes: {
      course: "Courses ({count})",
      lesson: "Lessons ({count})",
      test: "Tests ({count})",
      workshop: "Workshops ({count})",
    },
    sizesPlain: {
      course: "courses",
      lesson: "single lessons",
      test: "single tests",
      workshop: "workshops",
    },
  },
  restore: "Restore",
  sizes: {
    course: "Course",
    lesson: "Single lesson",
    test: "Single test",
    workshop: "Workshop",
  },
  toastArchived: "Archived. You find it at the bottom under Archive.",
  toastDuplicated: "Copy made: {name}.",
  toastRestored: "Back in your designs.",
};
