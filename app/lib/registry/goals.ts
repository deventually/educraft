import type { LocalizedText } from "~/lib/i18n/localized";

/**
 * The moments of the tool page (design routes, step 6): every tool stands at the moment a
 * teacher uses it, the same moments as on the course design (designing, making a lesson or a
 * test, marking and feeding back afterwards), plus AI partners for students and the tools that
 * belong to coaching or to the teacher alone.
 *
 * The registry stays the single source of truth for *what a tool is* (its prompt, inputs,
 * mode). This module only places it; pure data, so the catalogue grows by addition (AGENTS.md
 * "tools as data"). Each enabled tool has exactly one moment (tests/goals.test.ts). Its
 * free-text search keywords live next door in `./keywords`.
 */

export type TeachingGoal = "design" | "lesson" | "test" | "after" | "students" | "self";

export interface Goal {
  /** Lucide icon name (resolved via ToolIcon). */
  icon: string;
  name: LocalizedText;
  blurb: LocalizedText;
}

/** The moments; `GOAL_ORDER` is the display order on the page. */
export const GOALS: Record<TeachingGoal, Goal> = {
  design: {
    icon: "compass",
    name: { nl: "Ontwerpen", en: "Designing" },
    blurb: {
      nl: "Leeruitkomsten en de grote lijn van je cursus. Op Start en in je cursusontwerp lopen ze mee.",
      en: "Learning outcomes and the outline of your course. They also work along on Start and in your course design.",
    },
  },
  lesson: {
    icon: "notebook-pen",
    name: { nl: "Een les maken", en: "Making a lesson" },
    blurb: {
      nl: "Leerstrategie, werkvormen en materiaal. Op elke lessenkaart staan ze onder Verdiep met.",
      en: "Learning strategy, teaching methods and material. On every lesson card they are under Deepen with.",
    },
  },
  test: {
    icon: "clipboard-check",
    name: { nl: "Een toets maken", en: "Making a test" },
    blurb: {
      nl: "Toets, vragen en beoordelingsmodel. Op elke toetskaart staan ze onder Verdiep met.",
      en: "Test, questions and rubric. On every test card they are under Deepen with.",
    },
  },
  after: {
    icon: "chart-column",
    name: { nl: "Nakijken en terugkoppelen", en: "Marking and feedback" },
    blurb: {
      nl: "Na afloop van een les of toets: beoordelen, feedback geven en de uitslag begrijpen.",
      en: "After a lesson or test: assessing, giving feedback and understanding the results.",
    },
  },
  students: {
    icon: "messages-square",
    name: { nl: "Werkvorm met AI", en: "AI as a teaching method" },
    blurb: {
      nl: "Gesprekspartners voor studenten. Jij zet ze in een les en deelt de link.",
      en: "Conversation partners for students. You put them in a lesson and share the link.",
    },
  },
  self: {
    icon: "users-round",
    name: { nl: "Begeleiden en voor jezelf", en: "Coaching and for yourself" },
    blurb: {
      nl: "Gesprekken en bezoeken voorbereiden, en zelf oefenen. Deze horen niet bij een ontwerp.",
      en: "Preparing conversations and visits, and practising yourself. These are not part of a design.",
    },
  },
};

export const GOAL_ORDER: TeachingGoal[] = ["design", "lesson", "test", "after", "students", "self"];

/** Maps each tool slug to the moment it is used. */
export const TOOL_GOALS: Record<string, TeachingGoal> = {
  "guided-reflection": "design",
  contextualization: "design",
  "cognitive-architect": "design",
  "bloom-by-design": "design",
  "lesson-plan": "lesson",
  "clear-assignment": "lesson",
  differentiation: "lesson",
  "engagement-check": "lesson",
  "arcs-reactor": "lesson",
  "test-items": "test",
  "rubric-builder": "test",
  "authentic-assessment": "test",
  "stage-assessment": "after",
  "group-feedback": "after",
  "reflection-feedback": "after",
  "forum-autograder": "after",
  "math-grading": "after",
  "test-analysis": "after",
  "defense-review": "after",
  "socratic-partner": "students",
  "think-pair-share": "students",
  "peer-tutoring": "students",
  "dialogic-encounters": "students",
  "defend-your-work": "students",
  mentorai: "students",
  "scaffolding-feedback": "students",
  "conversation-prep": "self",
  "visit-prep": "self",
  "visit-report": "self",
  "difficult-conversation": "self",
};
