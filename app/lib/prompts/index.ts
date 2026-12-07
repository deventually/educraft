import type { PromptDef, PromptLanguage } from "./types";
import { GUIDED_REFLECTION_PROMPT } from "./guided-reflection.prompt";
import { GUIDED_REFLECTION_PROMPT_V2 } from "./guided-reflection@v2.prompt";
import { AUTHENTIC_ASSESSMENT_PROMPT } from "./authentic-assessment.prompt";
import { ARCS_REACTOR_PROMPT } from "./arcs-reactor.prompt";
import { FORUM_AUTOGRADER_PROMPT } from "./forum-autograder.prompt";
import { CONTEXTUALIZATION_PROMPT } from "./contextualization.prompt";
import { CONTEXTUALIZATION_PROMPT_V2 } from "./contextualization@v2.prompt";
import { MENTORAI_PROMPT } from "./mentorai.prompt";
import { MENTORAI_PROMPT_V2 } from "./mentorai@v2.prompt";
import { MATH_GRADING_PROMPT } from "./math-grading.prompt";
import { THINK_PAIR_SHARE_PROMPT } from "./think-pair-share.prompt";
import { SOCRATIC_PARTNER_PROMPT } from "./socratic-partner.prompt";
import { BLOOM_BY_DESIGN_PROMPT } from "./bloom-by-design.prompt";
import { CLEAR_ASSIGNMENT_PROMPT } from "./clear-assignment@v1.prompt";
import { CLEAR_ASSIGNMENT_PROMPT_V2 } from "./clear-assignment@v2.prompt";
import { DEFEND_YOUR_WORK_PROMPT } from "./defend-your-work@v1.prompt";
import { DEFEND_YOUR_WORK_PROMPT_V2 } from "./defend-your-work@v2.prompt";
import { DEFENSE_REVIEW_PROMPT } from "./defense-review@v1.prompt";
import { DIALOGIC_ENCOUNTERS_PROMPT } from "./dialogic-encounters.prompt";
import { DIALOGIC_ENCOUNTERS_PROMPT_V2 } from "./dialogic-encounters@v2.prompt";
import { DIFFERENTIATION_PROMPT } from "./differentiation@v1.prompt";
import { DIFFICULT_CONVERSATION_PROMPT } from "./difficult-conversation@v1.prompt";
import { DIFFICULT_CONVERSATION_PROMPT_V2 } from "./difficult-conversation@v2.prompt";
import { DIFFICULT_CONVERSATION_PROMPT_V3 } from "./difficult-conversation@v3.prompt";
import { CONVERSATION_PREP_PROMPT } from "./conversation-prep@v1.prompt";
import { CONVERSATION_PREP_PROMPT_V2 } from "./conversation-prep@v2.prompt";
import { VISIT_PREP_PROMPT } from "./visit-prep@v1.prompt";
import { VISIT_REPORT_PROMPT } from "./visit-report@v1.prompt";
import { VISIT_PREP_PROMPT_V2 } from "./visit-prep@v2.prompt";
import { VISIT_REPORT_PROMPT_V2 } from "./visit-report@v2.prompt";
import { GROUP_FEEDBACK_PROMPT } from "./group-feedback@v1.prompt";
import { ENGAGEMENT_CHECK_PROMPT } from "./engagement-check@v1.prompt";
import { LESSON_PLAN_PROMPT } from "./lesson-plan@v1.prompt";
import { LESSON_PLAN_PROMPT_V2 } from "./lesson-plan@v2.prompt";
import { PEER_TUTORING_PROMPT } from "./peer-tutoring.prompt";
import { RUBRIC_BUILDER_PROMPT } from "./rubric-builder@v1.prompt";
import { TEST_ANALYSIS_PROMPT } from "./test-analysis@v1.prompt";
import { SCAFFOLDING_FEEDBACK_PROMPT } from "./scaffolding-feedback.prompt";
import { STAGE_ASSESSMENT_PROMPT } from "./stage-assessment@v1.prompt";
import { STAGE_ASSESSMENT_PROMPT_V2 } from "./stage-assessment@v2.prompt";
import { STAGE_ASSESSMENT_PROMPT_V3 } from "./stage-assessment@v3.prompt";
import { STAGE_ASSESSMENT_PROMPT_V4 } from "./stage-assessment@v4.prompt";
import { STAGE_ASSESSMENT_PROMPT_V5 } from "./stage-assessment@v5.prompt";
import { STAGE_ASSESSMENT_PROMPT_V6 } from "./stage-assessment@v6.prompt";
import {
  TEST_ITEMS_BLUEPRINT,
  TEST_ITEMS_ITEMS,
  TEST_ITEMS_ITEMS_V2,
  TEST_ITEMS_ITEMS_V3,
} from "./test-items.prompt";
import { PORTFOLIO_COACH_PROMPT, PORTFOLIO_DRAFT_PROMPT } from "./portfolio-coach@v1.prompt";
import { PORTFOLIO_DRAFT_PROMPT_V2 } from "./portfolio-draft@v2.prompt";
import { PORTFOLIO_DRAFT_PROMPT_V3 } from "./portfolio-draft@v3.prompt";
import { PORTFOLIO_DRAFT_PROMPT_V4 } from "./portfolio-draft@v4.prompt";
import { PORTFOLIO_FOLLOWUP_PROMPT } from "./portfolio-followup@v1.prompt";
import { PORTFOLIO_EVIDENCE_SORT_PROMPT } from "./portfolio-evidence-sort@v1.prompt";
import { PORTFOLIO_QUOTES_PROMPT } from "./portfolio-quotes@v1.prompt";
import { PORTFOLIO_COHERENCE_PROMPT } from "./portfolio-coherence@v1.prompt";
import { PORTFOLIO_COHERENCE_PROMPT_V2 } from "./portfolio-coherence@v2.prompt";
import { PORTFOLIO_FRAMEWORK_PROMPT } from "./portfolio-framework@v1.prompt";
import { PORTFOLIO_FRAMEWORK_PROMPT_V2 } from "./portfolio-framework@v2.prompt";
import { PORTFOLIO_PROOFREAD_PROMPT } from "./portfolio-proofread@v1.prompt";
import { PORTFOLIO_QUESTIONS_PROMPT } from "./portfolio-questions@v1.prompt";
import { PORTFOLIO_QUESTIONS_PROMPT_V2 } from "./portfolio-questions@v2.prompt";
import { PORTFOLIO_REHEARSAL_PROMPT } from "./portfolio-rehearsal@v1.prompt";
import { PORTFOLIO_REHEARSAL_PROMPT_V2 } from "./portfolio-rehearsal@v2.prompt";
import { COURSE_IMPORT_PROMPT } from "./course-import@v1.prompt";
import { COURSE_IMPORT_PROMPT_V2 } from "./course-import@v2.prompt";
import { COURSE_IMPORT_PROMPT_V3 } from "./course-import@v3.prompt";
import { COURSE_DESIGN_OUTCOMES_PROMPT } from "./course-design-outcomes@v1.prompt";
import { COURSE_DESIGN_OUTCOMES_PROMPT_V2 } from "./course-design-outcomes@v2.prompt";
import { COURSE_DESIGN_ASSESSMENTS_PROMPT } from "./course-design-assessments@v1.prompt";
import { COURSE_DESIGN_ASSESSMENTS_PROMPT_V2 } from "./course-design-assessments@v2.prompt";
import { COURSE_DESIGN_LESSONS_PROMPT } from "./course-design-lessons@v1.prompt";
import { LESSON_METHODS_PROMPT } from "./lesson-methods@v1.prompt";
import { LESSON_METHODS_PROMPT_V2 } from "./lesson-methods@v2.prompt";
import { COURSE_EVALUATION_PROMPT } from "./course-evaluation@v1.prompt";
import { ASSESSMENT_DOSSIER_NOTES_PROMPT } from "./assessment-dossier-notes@v1.prompt";
import { FEEDFORWARD_PROMPT } from "./feedforward@v1.prompt";
import { FEEDFORWARD_PROMPT_V2 } from "./feedforward@v2.prompt";
import { AGENT_ASSESSMENT_PROMPT, AGENT_DESIGN_PROMPT } from "./agents@v1.prompt";
import { AGENT_ASSESSMENT_PROMPT_V2 } from "./agents@v2.prompt";
import { AGENT_AI_RESILIENCE_PROMPT } from "./agent-ai-resilience@v1.prompt";
import { AGENT_PROFESSIONAL_PRACTICE_PROMPT } from "./agent-professional-practice@v1.prompt";
import { AGENT_PROFESSIONAL_PRACTICE_V2_PROMPT } from "./agent-professional-practice@v2.prompt";
import { AGENT_STUDENT_PROMPT } from "./agent-student@v1.prompt";
import { AGENT_STUDENT_V2_PROMPT } from "./agent-student@v2.prompt";
import { AGENT_INCLUSION_PROMPT } from "./agent-inclusion@v1.prompt";
import { AGENT_ASSESSMENT_PROMPT_V3 } from "./agent-assessment@v3.prompt";
import { AGENT_DESIGN_PROMPT_V2 } from "./agent-design@v2.prompt";
import { AGENT_AI_RESILIENCE_PROMPT_V2 } from "./agent-ai-resilience@v2.prompt";
import { AGENT_PROFESSIONAL_PRACTICE_V3_PROMPT } from "./agent-professional-practice@v3.prompt";
import { AGENT_STUDENT_V3_PROMPT } from "./agent-student@v3.prompt";
import { AGENT_INCLUSION_PROMPT_V2 } from "./agent-inclusion@v2.prompt";
import {
  COGNITIVE_ARCHITECT_ANALYST,
  COGNITIVE_ARCHITECT_GENERATOR,
  COGNITIVE_ARCHITECT_VALIDATOR,
  COGNITIVE_ARCHITECT_ANALYST_GEN,
} from "./cognitive-architect.prompt";
import { COGNITIVE_ARCHITECT_ANALYST_V2 } from "./cognitive-architect@v2.prompt";

const ALL: PromptDef[] = [
  AGENT_AI_RESILIENCE_PROMPT,
  AGENT_PROFESSIONAL_PRACTICE_PROMPT,
  AGENT_PROFESSIONAL_PRACTICE_V2_PROMPT,
  AGENT_STUDENT_PROMPT,
  AGENT_STUDENT_V2_PROMPT,
  AGENT_INCLUSION_PROMPT,
  AGENT_ASSESSMENT_PROMPT,
  AGENT_ASSESSMENT_PROMPT_V2,
  AGENT_DESIGN_PROMPT,
  // Ontwerpen per vorm: every hat reads `<design form="…">`.
  AGENT_ASSESSMENT_PROMPT_V3,
  AGENT_DESIGN_PROMPT_V2,
  AGENT_AI_RESILIENCE_PROMPT_V2,
  AGENT_PROFESSIONAL_PRACTICE_V3_PROMPT,
  AGENT_STUDENT_V3_PROMPT,
  AGENT_INCLUSION_PROMPT_V2,
  GUIDED_REFLECTION_PROMPT,
  GUIDED_REFLECTION_PROMPT_V2,
  AUTHENTIC_ASSESSMENT_PROMPT,
  ARCS_REACTOR_PROMPT,
  FORUM_AUTOGRADER_PROMPT,
  CONTEXTUALIZATION_PROMPT,
  CONTEXTUALIZATION_PROMPT_V2,
  MENTORAI_PROMPT,
  MENTORAI_PROMPT_V2,
  MATH_GRADING_PROMPT,
  THINK_PAIR_SHARE_PROMPT,
  SOCRATIC_PARTNER_PROMPT,
  BLOOM_BY_DESIGN_PROMPT,
  CLEAR_ASSIGNMENT_PROMPT,
  CLEAR_ASSIGNMENT_PROMPT_V2,
  DEFEND_YOUR_WORK_PROMPT,
  DEFEND_YOUR_WORK_PROMPT_V2,
  DEFENSE_REVIEW_PROMPT,
  DIALOGIC_ENCOUNTERS_PROMPT,
  DIALOGIC_ENCOUNTERS_PROMPT_V2,
  DIFFERENTIATION_PROMPT,
  DIFFICULT_CONVERSATION_PROMPT,
  DIFFICULT_CONVERSATION_PROMPT_V2,
  DIFFICULT_CONVERSATION_PROMPT_V3,
  CONVERSATION_PREP_PROMPT,
  CONVERSATION_PREP_PROMPT_V2,
  VISIT_PREP_PROMPT,
  VISIT_REPORT_PROMPT,
  VISIT_PREP_PROMPT_V2,
  VISIT_REPORT_PROMPT_V2,
  GROUP_FEEDBACK_PROMPT,
  ENGAGEMENT_CHECK_PROMPT,
  LESSON_PLAN_PROMPT,
  LESSON_PLAN_PROMPT_V2,
  PEER_TUTORING_PROMPT,
  RUBRIC_BUILDER_PROMPT,
  SCAFFOLDING_FEEDBACK_PROMPT,
  STAGE_ASSESSMENT_PROMPT,
  STAGE_ASSESSMENT_PROMPT_V2,
  STAGE_ASSESSMENT_PROMPT_V3,
  STAGE_ASSESSMENT_PROMPT_V4,
  STAGE_ASSESSMENT_PROMPT_V5,
  STAGE_ASSESSMENT_PROMPT_V6,
  TEST_ITEMS_BLUEPRINT,
  TEST_ITEMS_ITEMS,
  TEST_ITEMS_ITEMS_V2,
  TEST_ITEMS_ITEMS_V3,
  TEST_ANALYSIS_PROMPT,
  PORTFOLIO_COACH_PROMPT,
  PORTFOLIO_DRAFT_PROMPT,
  PORTFOLIO_DRAFT_PROMPT_V2,
  PORTFOLIO_DRAFT_PROMPT_V3,
  PORTFOLIO_DRAFT_PROMPT_V4,
  PORTFOLIO_FOLLOWUP_PROMPT,
  PORTFOLIO_FRAMEWORK_PROMPT,
  PORTFOLIO_FRAMEWORK_PROMPT_V2,
  PORTFOLIO_EVIDENCE_SORT_PROMPT,
  PORTFOLIO_QUOTES_PROMPT,
  PORTFOLIO_COHERENCE_PROMPT,
  PORTFOLIO_COHERENCE_PROMPT_V2,
  PORTFOLIO_PROOFREAD_PROMPT,
  PORTFOLIO_QUESTIONS_PROMPT,
  PORTFOLIO_QUESTIONS_PROMPT_V2,
  PORTFOLIO_REHEARSAL_PROMPT,
  PORTFOLIO_REHEARSAL_PROMPT_V2,
  COURSE_IMPORT_PROMPT,
  COURSE_IMPORT_PROMPT_V2,
  COURSE_IMPORT_PROMPT_V3,
  COURSE_DESIGN_OUTCOMES_PROMPT,
  COURSE_DESIGN_OUTCOMES_PROMPT_V2,
  COURSE_DESIGN_ASSESSMENTS_PROMPT,
  COURSE_DESIGN_ASSESSMENTS_PROMPT_V2,
  COURSE_DESIGN_LESSONS_PROMPT,
  LESSON_METHODS_PROMPT,
  LESSON_METHODS_PROMPT_V2,
  COURSE_EVALUATION_PROMPT,
  ASSESSMENT_DOSSIER_NOTES_PROMPT,
  FEEDFORWARD_PROMPT,
  FEEDFORWARD_PROMPT_V2,
  COGNITIVE_ARCHITECT_ANALYST,
  COGNITIVE_ARCHITECT_GENERATOR,
  COGNITIVE_ARCHITECT_VALIDATOR,
  COGNITIVE_ARCHITECT_ANALYST_GEN,
  COGNITIVE_ARCHITECT_ANALYST_V2,
];

export const PROMPTS: Record<string, PromptDef> = Object.fromEntries(ALL.map((p) => [p.id, p]));

export function getPrompt(id: string): PromptDef {
  const p = PROMPTS[id];
  if (!p) throw new Error(`Unknown prompt id: ${id}`);
  return p;
}

export function getRuntimePrompt(id: string, lang: PromptLanguage): string {
  return getPrompt(id).runtime[lang];
}

export function getVerbatimPrompt(id: string): string {
  return getPrompt(id).verbatim;
}

export type { PromptDef, PromptLanguage };
