import type { Tool } from "../types";
import {
  COGNITIVE_ARCHITECT_GENERATOR,
  COGNITIVE_ARCHITECT_VALIDATOR,
  COGNITIVE_ARCHITECT_ANALYST_GEN,
} from "~/lib/prompts/cognitive-architect.prompt";
import { COGNITIVE_ARCHITECT_ANALYST_V2 } from "~/lib/prompts/cognitive-architect@v2.prompt";
import { attribution } from "~/lib/prompts/attribution";
import { DEFAULT_MODEL } from "~/lib/ai/models";

const COORDS = { nl: "Instructional Coordinates", en: "Instructional Coordinates" };

export const cognitiveArchitect: Tool = {
  id: "cognitive-architect",
  slug: "cognitive-architect",
  name: { nl: "AI-leeractiviteit ontwerpen", en: "Design an AI learning activity" },
  /** Book/technique name shown small under the task-first name. */
  subtitle: {
    nl: "Cognitive Architect (Science of Learning)",
    en: "Cognitive Architect (Science of Learning)",
  },
  tagline: {
    nl: "Ontwerp in vier fasen een AI-ondersteunde leeractiviteit op basis van de leerwetenschap (zes leerprincipes en Rosenshine).",
    en: "Design an AI-supported learning activity in four stages, grounded in the science of learning (six learning principles and Rosenshine).",
  },
  icon: "layers",
  userType: "instructor",
  mode: "one-shot",
  theory: {
    name: {
      nl: "Science of Learning (zes principes) + Rosenshine",
      en: "Science of Learning (six principles) + Rosenshine",
    },
    summary: {
      nl: "Diagnosticeer een bestaande activiteit met de Cognitive Engagement Rubric en herontwerp deze tot een Socratische AI-dialoog die diep cognitief werk afdwingt.",
      en: "Diagnose an existing activity with the Cognitive Engagement Rubric and redesign it into a Socratic AI dialogue that forces deep cognitive work.",
    },
    keyCitations: [
      "Rosenshine (2012)",
      "Weinstein et al. (2018)",
      "Karpicke & Roediger (2008)",
      "Schmidt & Bjork (1992)",
    ],
  },
  attribution: attribution({
    chapterTitle:
      "From Oracle to Socratic Partner: Redesigning Instruction with AI Through the Science of Learning",
    authors: "Andy Van Schaack & Roman Sarlo",
    sourcePages: "Appendices A–D, pp. 324–338",
    evaluatedWith: {
      nl: "Model-agnostisch (Claude, GPT-4, of gelijkwaardig)",
      en: "Model-agnostic (Claude, GPT-4, or equivalent)",
    },
    adapted: true,
    adaptation: {
      nl: "In het boek is elke fase een apart gesprek: de analist interviewt de docent met één vraag tegelijk. Bij ons vult de docent de gegevens in een formulier in en voert LimeOnIt de vier fasen na elkaar uit, waarbij elke fase de uitvoer van de vorige gebruikt, in het Nederlands.",
      en: "In the book each stage is a separate conversation: the analyst interviews the teacher one question at a time. With us the teacher fills in the details in a form and LimeOnIt runs the four stages in turn, each stage using the previous one's output, in Dutch.",
    },
  }),
  usesContextProfile: true,
  defaultOutputLanguage: "nl",
  defaultModel: DEFAULT_MODEL,
  defaultMaxTokens: 12288, // nulmeting 2026-11-04: 6144 truncated the stage 3–4 artefacts.
  defaultTemperature: 0.4,
  courseActions: ["activity"],
  enabled: true,
  phase: 1,
  inputs: [
    {
      name: "gradeSubject",
      // From the teaching context when one is selected; stays editable.
      prefillFromProfile: { source: "courseName" },
      label: { nl: "Niveau & vak", en: "Level & subject" },
      kind: "text",
      required: true,
      placeholder: { nl: "bijv. hbo jaar 2, Databases", en: "e.g. hbo year 2, Databases" },
      group: COORDS,
    },
    {
      name: "learningObjective",
      prefillFromCourse: { source: "learningOutcomes" },
      label: { nl: "Leerdoel", en: "Learning objective" },
      kind: "textarea",
      required: true,
      rows: 2,
      help: {
        nl: "Met actiewerkwoorden: wat moeten studenten kunnen?",
        en: "With action verbs: what should students be able to do?",
      },
      group: COORDS,
    },
    {
      name: "legacyActivity",
      label: { nl: "Huidige activiteit (optioneel)", en: "Current activity (optional)" },
      kind: "textarea",
      rows: 2,
      help: { nl: "Laat leeg voor een nieuw ontwerp.", en: "Leave empty for a new design." },
      placeholder: {
        nl: "bijv. Lees hoofdstuk 4 en beantwoord de vragen",
        en: "e.g. Read chapter 4 and answer the questions",
      },
      group: COORDS,
    },
    {
      name: "instructionalPhase",
      label: { nl: "Instructiefase", en: "Instructional phase" },
      kind: "select",
      required: true,
      options: [
        {
          value: "Introduction",
          label: { nl: "Introductie (eerste kennismaking)", en: "Introduction (first encounter)" },
        },
        { value: "Guided Practice", label: { nl: "Begeleide oefening", en: "Guided practice" } },
        {
          value: "Independent Practice",
          label: { nl: "Zelfstandige oefening", en: "Independent practice" },
        },
        { value: "Review", label: { nl: "Herhaling / review", en: "Review" } },
      ],
      defaultValue: "Guided Practice",
      group: COORDS,
    },
    {
      name: "sourceMaterials",
      label: { nl: "Bronmateriaal", en: "Source materials" },
      kind: "textarea",
      required: true,
      rows: 3,
      help: {
        nl: "Beschrijf of plak de teksten, datasets, casussen of opgaven waarmee studenten werken.",
        en: "Describe or paste the texts, datasets, cases or exercises students work with.",
      },
      group: COORDS,
    },
    {
      name: "preferredApproach",
      label: { nl: "Gewenste aanpak (optioneel)", en: "Preferred approach (optional)" },
      kind: "text",
      placeholder: {
        nl: "bijv. studenten interviewen de auteur; Socratische dialoog",
        en: "e.g. students interview the author; Socratic dialogue",
      },
      group: COORDS,
    },
  ],
  stages: [
    {
      id: "analyst",
      name: { nl: "1. Instructional Analyst", en: "1. Instructional Analyst" },
      description: {
        nl: "Verzamelt de coördinaten en levert het Instructional Coordinates Document met CER-diagnose.",
        en: "Collects the coordinates and delivers the Instructional Coordinates Document with a CER diagnosis.",
      },
      systemPromptId: COGNITIVE_ARCHITECT_ANALYST_V2.id,
      output: {
        kind: "structured-sections",
        hint: {
          nl: "Instructional Coordinates Document (secties 1–7) met CER-diagnose en Priority Principles.",
          en: "Instructional Coordinates Document (sections 1–7) with CER diagnosis and Priority Principles.",
        },
      },
    },
    {
      id: "generator",
      name: { nl: "2. Student Prompt Generator", en: "2. Student Prompt Generator" },
      description: {
        nl: "Zet het Coordinates Document om in een inzetbare Student System Prompt.",
        en: "Turns the Coordinates Document into a deployable Student System Prompt.",
      },
      systemPromptId: COGNITIVE_ARCHITECT_GENERATOR.id,
      consumes: [{ placeholder: "coordinatesDocument", fromStageId: "analyst" }],
      output: {
        kind: "markdown",
        hint: {
          nl: "Een kant-en-klare Student System Prompt (800–1500 woorden) + Instructor Notes.",
          en: "A ready-to-use Student System Prompt (800–1500 words) + Instructor Notes.",
        },
      },
    },
    {
      id: "validator",
      name: { nl: "3. Quality Validator (optioneel)", en: "3. Quality Validator (optional)" },
      description: {
        nl: "Toetst de Student System Prompt aan de Cognitive Engagement Rubric.",
        en: "Checks the Student System Prompt against the Cognitive Engagement Rubric.",
      },
      systemPromptId: COGNITIVE_ARCHITECT_VALIDATOR.id,
      optional: true,
      consumes: [
        { placeholder: "coordinatesDocument", fromStageId: "analyst" },
        { placeholder: "studentPrompt", fromStageId: "generator" },
      ],
      output: {
        kind: "structured-sections",
        hint: {
          nl: "Quality Validation Report met principle-ratings, CEI% en status.",
          en: "Quality Validation Report with principle ratings, CEI% and status.",
        },
      },
    },
    {
      id: "transcript-analyst",
      name: { nl: "4. Transcript Analyst (optioneel)", en: "4. Transcript Analyst (optional)" },
      description: {
        nl: "Genereert een prompt om studenttranscripten te beoordelen op beheersing en leerattitudes.",
        en: "Generates a prompt to assess student transcripts for mastery and learning attitudes.",
      },
      systemPromptId: COGNITIVE_ARCHITECT_ANALYST_GEN.id,
      optional: true,
      consumes: [
        { placeholder: "coordinatesDocument", fromStageId: "analyst" },
        { placeholder: "studentPrompt", fromStageId: "generator" },
      ],
      output: {
        kind: "markdown",
        hint: {
          nl: "Een kant-en-klare Transcript Analyst Prompt.",
          en: "A ready-to-use Transcript Analyst Prompt.",
        },
      },
    },
  ],
};
