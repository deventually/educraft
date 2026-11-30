import type { MethodEntry } from "../catalogue";

/** Organising, remembering, checking and reflecting. */
export const ORGANISE: MethodEntry[] = [
  {
    id: "mind-map",
    name: { nl: "Mindmap", en: "Mind map" },
    description: {
      nl: "Ideeën en associaties rond een centraal onderwerp ordenen.",
      en: "Ordering ideas and associations around a central topic.",
    },
    strategies: ["dual-coding"],
  },
  {
    id: "concept-map",
    name: { nl: "Conceptmap", en: "Concept map" },
    description: {
      nl: "Begrippen verbinden en de relaties ertussen benoemen.",
      en: "Connecting concepts and naming the relations between them.",
    },
    strategies: ["dual-coding", "elaboration"],
  },
  {
    id: "sort-and-match",
    name: { nl: "Sorteer- en koppelopdracht", en: "Sorting and matching task" },
    description: {
      nl: "Begrippen, voorbeelden, afbeeldingen of stappen bij elkaar plaatsen.",
      en: "Putting concepts, examples, images or steps together.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "summarise-to-schema",
    name: { nl: "Samenvatten / van tekst naar schema", en: "Summarising / from text to diagram" },
    description: {
      nl: "De kern selecteren en in eigen woorden of een schema weergeven.",
      en: "Selecting the core and putting it in your own words or in a diagram.",
    },
    strategies: ["dual-coding", "elaboration"],
  },
  {
    id: "retrieval-quiz",
    name: { nl: "Ophaalquiz", en: "Retrieval quiz" },
    description: {
      nl: "Eerder geleerde kennis zonder hulpmiddelen ophalen en antwoorden bespreken.",
      en: "Recalling earlier learning without aids and discussing the answers.",
    },
    strategies: ["retrieval"],
  },
  {
    id: "vote-with-discussion",
    name: { nl: "Stemvraag met overleg", en: "Poll question with discussion" },
    description: {
      nl: "Eerst individueel antwoorden, argumenten vergelijken en vervolgens opnieuw stemmen.",
      en: "Answering individually first, comparing arguments and then voting again.",
    },
    strategies: ["retrieval", "elaboration"],
  },
  {
    id: "write-test-questions",
    name: { nl: "Zelf toetsvragen maken", en: "Writing your own test questions" },
    description: {
      nl: "Vragen met antwoorden en toelichting ontwerpen over de leerstof.",
      en: "Designing questions with answers and an explanation about the subject matter.",
    },
    strategies: ["retrieval", "elaboration"],
  },
  {
    id: "exit-ticket",
    name: { nl: "Exit ticket / éénminuutbriefje", en: "Exit ticket / one-minute paper" },
    description: {
      nl: "Kort opschrijven wat geleerd is en welke vraag nog openstaat.",
      en: "Briefly writing down what was learned and which question is still open.",
    },
    strategies: ["retrieval"],
  },
  {
    id: "learning-log",
    name: { nl: "Leerlogboek", en: "Learning log" },
    description: {
      nl: "Vastleggen wat geleerd is, wat lastig blijft en wat de volgende stap is.",
      en: "Recording what was learned, what stays hard and what the next step is.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "intervision",
    name: { nl: "Intervisie", en: "Peer consultation" },
    description: {
      nl: "Met medestudenten een eigen praktijkvraag onderzoeken volgens een vaste gespreksstructuur.",
      en: "Examining your own practice question with fellow students by a fixed conversation structure.",
    },
    strategies: ["elaboration"],
  },
];
