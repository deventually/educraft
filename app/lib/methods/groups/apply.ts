import type { MethodEntry } from "../catalogue";

/** Applying, investigating and designing. */
export const APPLY: MethodEntry[] = [
  {
    id: "case-discussion",
    name: { nl: "Casusbespreking", en: "Case discussion" },
    description: {
      nl: "Een concrete situatie analyseren en een aanpak onderbouwen.",
      en: "Analysing a concrete situation and justifying an approach.",
    },
    strategies: ["concrete-examples", "elaboration"],
  },
  {
    id: "problem-based-task",
    name: { nl: "Probleemgestuurde opdracht", en: "Problem-based task" },
    description: {
      nl: "Vanuit een probleem bepalen welke kennis nodig is en een oplossing uitwerken.",
      en: "Starting from a problem, deciding which knowledge is needed and working out a solution.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "project",
    name: { nl: "Projectopdracht", en: "Project task" },
    description: {
      nl: "Over meerdere lessen werken aan een samenhangend product of resultaat.",
      en: "Working over several lessons on one coherent product or result.",
    },
    strategies: [],
  },
  {
    id: "practical-task",
    name: { nl: "Praktijkopdracht", en: "Practical task" },
    description: {
      nl: "Een taak uitvoeren die aansluit bij een beroep of dagelijkse situatie.",
      en: "Carrying out a task that fits a profession or an everyday situation.",
    },
    strategies: ["concrete-examples"],
  },
  {
    id: "lab-practical",
    name: { nl: "Practicum", en: "Practical" },
    description: {
      nl: "Werken met apparatuur, materialen of technieken en waarnemingen vastleggen.",
      en: "Working with equipment, materials or techniques and recording observations.",
    },
    strategies: ["concrete-examples"],
  },
  {
    id: "experiment",
    name: { nl: "Experiment", en: "Experiment" },
    description: {
      nl: "Een verwachting toetsen door omstandigheden gericht te veranderen.",
      en: "Testing an expectation by changing conditions on purpose.",
    },
    strategies: ["concrete-examples"],
  },
  {
    id: "research-task",
    name: { nl: "Onderzoeksopdracht", en: "Research task" },
    description: {
      nl: "Een onderzoeksvraag beantwoorden met een passende methode.",
      en: "Answering a research question with a fitting method.",
    },
    strategies: [],
  },
  {
    id: "design-task",
    name: { nl: "Ontwerpopdracht", en: "Design task" },
    description: {
      nl: "Een oplossing ontwerpen, maken, testen en verbeteren.",
      en: "Designing, making, testing and improving a solution.",
    },
    strategies: [],
  },
  {
    id: "simulation",
    name: { nl: "Simulatie", en: "Simulation" },
    description: {
      nl: "Handelen in een nagebootste beroepssituatie of modelomgeving.",
      en: "Acting in a simulated professional situation or model environment.",
    },
    strategies: ["concrete-examples"],
  },
  {
    id: "workplace-learning",
    name: { nl: "Werkplekleren met leeropdracht", en: "Workplace learning with a learning task" },
    description: {
      nl: "Tijdens stage of werk gericht oefenen, feedback verzamelen en reflecteren.",
      en: "Practising on purpose, collecting feedback and reflecting during a placement or at work.",
    },
    strategies: ["concrete-examples"],
  },
];
