import type { MethodEntry } from "../catalogue";

/** Discussing, arguing and presenting. */
export const DISCUSS: MethodEntry[] = [
  {
    id: "group-discussion",
    name: { nl: "Groepsdiscussie", en: "Group discussion" },
    description: {
      nl: "Standpunten en argumenten over een vraagstuk uitwisselen.",
      en: "Exchanging positions and arguments on an issue.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "structured-debate",
    name: { nl: "Gestructureerd debat", en: "Structured debate" },
    description: {
      nl: "Vanuit toegewezen posities argumenteren volgens afgesproken regels.",
      en: "Arguing from assigned positions by agreed rules.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "take-a-stand",
    name: { nl: "Stellingenspel / positie kiezen", en: "Statement game / taking a stand" },
    description: {
      nl: "Een positie innemen bij een stelling en deze toelichten.",
      en: "Taking a position on a statement and explaining it.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "socratic-dialogue",
    name: { nl: "Socratisch gesprek", en: "Socratic dialogue" },
    description: {
      nl: "Begrippen, aannames en redeneringen onderzoeken met verdiepende vragen.",
      en: "Examining concepts, assumptions and reasoning with probing questions.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "fishbowl",
    name: { nl: "Binnenkring–buitenkring / fishbowl", en: "Inner circle–outer circle / fishbowl" },
    description: {
      nl: "Een kleine groep bespreekt een onderwerp; anderen observeren en reageren daarna.",
      en: "A small group discusses a topic; the others observe and respond afterwards.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "role-play",
    name: { nl: "Rollenspel", en: "Role play" },
    description: {
      nl: "Een situatie oefenen vanuit een toegewezen rol.",
      en: "Practising a situation from an assigned role.",
    },
    strategies: ["concrete-examples"],
  },
  {
    id: "dilemma-discussion",
    name: { nl: "Dilemmagesprek", en: "Dilemma discussion" },
    description: {
      nl: "Een lastige keuze onderzoeken vanuit verschillende belangen en waarden.",
      en: "Examining a hard choice from different interests and values.",
    },
    strategies: ["concrete-examples", "elaboration"],
  },
  {
    id: "pitch",
    name: { nl: "Pitch", en: "Pitch" },
    description: {
      nl: "Een idee, oplossing of standpunt kort en overtuigend presenteren.",
      en: "Presenting an idea, a solution or a position briefly and convincingly.",
    },
    strategies: [],
  },
  {
    id: "presentation-with-questions",
    name: { nl: "Presentatie met vragenronde", en: "Presentation with a round of questions" },
    description: {
      nl: "Bevindingen presenteren en vragen van anderen beantwoorden.",
      en: "Presenting findings and answering questions from others.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "journal-club",
    name: { nl: "Journal club / artikelbespreking", en: "Journal club / article discussion" },
    description: {
      nl: "Een wetenschappelijk artikel kritisch bespreken op methode, resultaten en betekenis.",
      en: "Critically discussing a research article on its method, results and meaning.",
    },
    strategies: ["elaboration"],
  },
];
