import type { Messages } from "../nl";

/** Role agents, shown to teachers as the "Review team" (brief P21, BESLUIT-2026-11-10-2). */
export const agents: Messages["agents"] = {
  admin: {
    caption: "Every reviewer with what it reviews and its stand.",
    colHat: "Reviewer",
    colStand: "Stand",
    colWatches: "Looks at",
    hatsHeading: "Reviewers",
    hatsIntro:
      "A reviewer that is off no longer reviews. Its earlier advice is kept and comes back when you switch it on again.",
    intro:
      "The review team is made up of critical colleagues (AI) who advise teachers on their course. Switch the whole part on or off here, and each reviewer separately.",
    mainHint:
      "This is the same switch as under Parts on Tools and models. A team cannot switch the review team on or off; that goes for the whole instance. An exception for one teacher is possible, on their person page.",
    mainLabel: "Review team for teachers",
    mainOff: "The review team is off. Then no reviewer looks along, whatever you choose below.",
    standLabel: "Stand of {name}",
    watches: { course: "course", generation: "linked test questions" },
  },
  decide: {
    done: "Your decision is recorded.",
    invalid: "This decision could not be recorded. Check your reason (at most 500 characters).",
    notFound: "This advice does not exist (any more).",
  },
  panel: {
    about: "About: {item}",
    accept: "Agree",
    chooseLegend: "Who is on your review team?",
    chooseMore: "More about the review team",
    chooseNone: "Pick at least one reviewer to get a review.",
    decided: "Handled ({n})",
    decision: { accepted: "Agree", rejected: "Disagree" },
    includeLinked: "Also review the linked test questions ({n})",
    intro:
      "Your review team looks at your design: {roles}. They advise; you decide on each piece of advice. Nothing in your design changes.",
    introNone:
      "Your review team looks at your design. They advise; you decide on each piece of advice. Nothing in your design changes.",
    model: "Model",
    none: "No advice from this reviewer.",
    notYet: "Not reviewed yet.",
    pending: "Your review team is looking at your design…",
    reason: "Reason (optional)",
    reject: "Disagree",
    reviewedWith: "Reviewed with {model}",
    run: "Get a review",
    severity: { info: "Tip", warning: "Note" },
    stale: "Your design changed after this review. Get a new review for up-to-date advice.",
    suggestion: "Suggestion",
    title: "Review team",
    wholeDesign: "About the whole design",
  },
  review: {
    done: "The review is ready.",
    failed: "The review failed. Please try again later.",
    model: "This model is not available to you. Pick another model.",
    none: "Pick at least one reviewer to have your design reviewed.",
    partial: "The review is ready, but {agents} gave no usable answer.",
    quota:
      "AI limit reached: your allowance for this month is used up, or you used a lot of AI today (then it works again tomorrow). The Usage page shows your month.",
  },
};
