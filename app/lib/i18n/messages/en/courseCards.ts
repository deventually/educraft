import type { Messages } from "../nl";

/** A lesson or test card in a design: duplicate it, switch it off, copy it to another design. */
export const courseCards: Messages["courseCards"] = {
  activate: "Make active again",
  activated: "{title} counts again.",
  copy: {
    done: "Copied to {target}.",
    errors: {
      invalid: "Choose what happens to every learning outcome.",
      limit: "This no longer fits in {target}: it is full of learning outcomes, lessons or tests.",
      notAccepted:
        "{target} cannot hold this card: a single lesson has no test, a single test no lesson, and each only one card.",
      notFound: "That design or card is not there (any more), or you may not change it.",
    },
    heading: "Copy to another design",
    hint: "A copy is added, without linked material. This card stays here.",
    intro:
      "This card belongs to learning outcomes that {target} does not have in exactly this way. Link each learning outcome to one of {target}, or add it there as a new one.",
    legend: "Learning outcomes in {target}",
    newOutcome: "Add as a new learning outcome",
    none: "You do not have another design yet that this card fits in.",
    outcome: "{outcome} goes to",
    submit: "Copy",
    target: "To design",
  },
  copyTitle: "{title} (copy)",
  deactivate: "Make inactive",
  deactivated: "{title} is inactive and no longer counts anywhere.",
  duplicate: "Duplicate",
  duplicated: "A copy of {title} is next to it.",
  errors: {
    limit: "No more lessons or tests fit in this design.",
    single: "A single lesson or single test has one card. Copy it to a workshop or a course.",
  },
  inactive: "Inactive",
  inactiveHint:
    "Does not count in the check, the progress, the study load, This week, the calendar or the module handbook.",
  shared: {
    intro: "Take a lesson or test into a design of your own. The original stays your colleague's.",
    title: "Lessons and tests",
  },
};
