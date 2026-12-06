import type { Messages } from "../nl";

/** A workshop, single lesson or single test into a course, and out again (part 6). */
export const coursePlace: Messages["coursePlace"] = {
  ask: {
    intro:
      "This design has learning outcomes that {target} does not have in the same words. Link each outcome to one of {target}, or add it there as a new one.",
    legend: "Learning outcomes in {target}",
    newOutcome: "Add as a new learning outcome",
    outcome: "{outcome} goes to",
  },
  block: "Workshop: {name}",
  copied: "{target} now has a copy.",
  copiedFrom: "Copy of {name} ({date})",
  copiedTo: "Copied to",
  detach: "Take out",
  detachBlock: "Take the workshop out",
  detached: "{name} now stands on its own. You find it under Designs.",
  errors: {
    failed: "That did not work. Please try again.",
    invalid: "Choose what happens to each learning outcome.",
    limit: "This no longer fits in {target}: it is full of learning outcomes, lessons or tests.",
    manageOnly: "Only the owner can move a design or take it out. You can copy it.",
    notCourse: "You can only place a workshop, single lesson or single test, and only in a course.",
    notFound: "That course or card is not there (any more), or you may not change it.",
  },
  heading: "Place in a course",
  intro:
    "Put this design in one of your courses. A workshop goes in as one block, with its name above it.",
  mode: {
    copy: "Copy",
    copyHint: "The course gets a copy, without linked work. This design stays on its own too.",
    legend: "What happens to this design?",
    move: "Move",
    moveHint:
      "It goes into the course with its linked work, lesson mode and advice, and is no longer here. Take out on the card takes it out again.",
    moveOnly:
      "Only the owner of this design can move it, and only into a course they own or co-own.",
  },
  none: "You have no course yet to place this design in.",
  submit: "Place",
  target: "Course",
  week: "In week",
  weekHint: "Optional. Left empty, the cards go under No week.",
};
