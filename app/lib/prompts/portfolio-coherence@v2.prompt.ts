import type { PromptDef } from "./types";
import nl from "./files/portfolio-coherence@v2.nl.md?raw";
import en from "./files/portfolio-coherence@v2.en.md?raw";

/**
 * SOURCE: Original LimeOnIt instrument for the BDB/BKE workplace (the red thread through the
 * whole dossier), not from The Pedagogical Promptbook and not a registry tool. Every chapter
 * travels in the user message as tagged data; the system prompt has no placeholders. Output is
 * checked in code (`app/lib/portfolio/coherence.ts`): only known kinds and chapters, every quote
 * word for word in the chapter it names, a contradiction across two chapters.
 * v2: a development point another chapter shows is still in progress is not a broken promise
 * (v1 flagged it; `evals/reports/2026-12-01-rode-draad-v1-cc.md`). Eval: `npm run eval:coherence`.
 */
export const PORTFOLIO_COHERENCE_PROMPT_V2: PromptDef = {
  id: "portfolio-coherence@v2",
  verbatim:
    "You read a teacher's whole BDB/BKE dossier as an assessor and point out, between chapters, what contradicts itself and what one chapter promises that another does not show. Every finding quotes the chapters word for word. Advice only; no verdict. JSON only.",
  runtime: { nl, en },
};
