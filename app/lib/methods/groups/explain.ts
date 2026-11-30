import type { MethodEntry } from "../catalogue";

/** Explaining, modelling and practising. */
export const EXPLAIN: MethodEntry[] = [
  {
    id: "lecture",
    name: { nl: "Klassikale uitleg / minicollege", en: "Whole-class explanation / mini-lecture" },
    description: {
      nl: "De docent legt een afgebakend onderwerp uit.",
      en: "The teacher explains a well-defined topic.",
    },
    strategies: [],
  },
  {
    id: "demonstration",
    name: { nl: "Demonstratie", en: "Demonstration" },
    description: {
      nl: "De docent doet een handeling, techniek of proef voor.",
      en: "The teacher shows an action, a technique or an experiment.",
    },
    strategies: ["concrete-examples"],
  },
  {
    id: "think-aloud-modelling",
    name: { nl: "Hardop denkend voordoen", en: "Thinking aloud while modelling" },
    description: {
      nl: "De docent maakt de aanpak, afwegingen en denkstappen bij een probleem zichtbaar.",
      en: "The teacher makes the approach, the considerations and the thinking steps for a problem visible.",
    },
    strategies: ["concrete-examples"],
  },
  {
    id: "class-dialogue",
    name: { nl: "Onderwijsleergesprek", en: "Guided class dialogue" },
    description: {
      nl: "De docent bouwt met gerichte vragen samen met de groep begrip op.",
      en: "The teacher builds understanding together with the group through targeted questions.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "guided-practice",
    name: { nl: "Begeleid oefenen", en: "Guided practice" },
    description: {
      nl: "Leerlingen of studenten oefenen met aanwijzingen en feedback.",
      en: "Students practise with prompts and feedback.",
    },
    strategies: [],
  },
  {
    id: "independent-practice",
    name: { nl: "Zelfstandige verwerking", en: "Independent practice" },
    description: {
      nl: "Individueel opdrachten maken na instructie.",
      en: "Working on tasks individually after instruction.",
    },
    strategies: [],
  },
  {
    id: "paired-practice",
    name: { nl: "Oefenen in tweetallen", en: "Practising in pairs" },
    description: {
      nl: "Samen oefenen en elkaar ondersteunen of controleren.",
      en: "Practising together and supporting or checking each other.",
    },
    strategies: [],
  },
  {
    id: "stations",
    name: { nl: "Circuit / stationswerk", en: "Circuit / station work" },
    description: {
      nl: "Groepjes rouleren langs verschillende opdrachten.",
      en: "Small groups rotate through different tasks.",
    },
    strategies: ["interleaving"],
  },
  {
    id: "error-analysis",
    name: { nl: "Foutenanalyse", en: "Error analysis" },
    description: {
      nl: "Fouten in een uitwerking opsporen, verklaren en herstellen.",
      en: "Finding, explaining and correcting the errors in a worked answer.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "worked-examples-comparison",
    name: { nl: "Uitgewerkte voorbeelden vergelijken", en: "Comparing worked examples" },
    description: {
      nl: "Verschillende oplossingen bestuderen en de aanpakken vergelijken.",
      en: "Studying different solutions and comparing the approaches.",
    },
    strategies: ["concrete-examples", "elaboration"],
  },
];
