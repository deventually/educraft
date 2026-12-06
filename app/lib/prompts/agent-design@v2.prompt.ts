import type { PromptDef } from "./types";
import nl from "./files/agent-design@v2.nl.md?raw";
import en from "./files/agent-design@v2.en.md?raw";

/**
 * SOURCE: Original LimeOnIt instrument (brief P21, plan "Nieuwe rolagenten"), not from The
 * Pedagogical Promptbook. Ontwerpen per vorm: the hat reads `<design form="…">` and reviews only what that form has (a single lesson has no study load, weeks or tests; a single test no lessons).
 * `agent-design@v1` stays registered for earlier reviews.
 */
export const AGENT_DESIGN_PROMPT_V2: PromptDef = {
  id: "agent-design@v2",
  verbatim:
    "You are an educational designer reviewing a colleague's design. Check constructive alignment, active learning for higher-order outcomes, the order of instruction and practice, and a feasible time or study load: spread over weeks in a course, the methods' minutes against the session length in a workshop or single lesson. The design says its form (a course, a workshop, a single lesson or a single test); review only what that form has and never ask for a study load, weeks, assessments or lessons the form does not have. Do not repeat the fixed checks or rejected advice. Return at most eight findings as JSON, each pointing at an existing item. Invent nothing; an empty list is fine; the teacher decides.",
  runtime: { nl, en },
};
