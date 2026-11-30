import type { MethodEntry } from "../catalogue";

/** Working together and exchanging knowledge. */
export const COLLABORATE: MethodEntry[] = [
  {
    id: "think-pair-share",
    name: { nl: "Denken–delen–uitwisselen", en: "Think–pair–share" },
    description: {
      nl: "Eerst individueel nadenken, daarna overleggen in tweetallen en vervolgens plenair bespreken.",
      en: "Thinking individually first, then conferring in pairs and then discussing with the whole group.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "jigsaw",
    name: { nl: "Expertgroepen / legpuzzelmethode", en: "Expert groups / jigsaw" },
    description: {
      nl: "Iedere deelnemer verdiept zich in een deelonderwerp en legt dat vervolgens aan anderen uit.",
      en: "Each participant studies one subtopic and then explains it to the others.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "placemat",
    name: { nl: "Placemat", en: "Placemat" },
    description: {
      nl: "Eerst individueel ideeën noteren en daarna een gezamenlijk antwoord formuleren.",
      en: "Writing down ideas individually first and then wording a shared answer.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "snowball",
    name: { nl: "Sneeuwbalmethode", en: "Snowball" },
    description: {
      nl: "Vanuit individuele antwoorden via steeds grotere groepen tot gezamenlijke inzichten komen.",
      en: "Moving from individual answers to shared insights through ever larger groups.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "brainstorm",
    name: { nl: "Brainstorm", en: "Brainstorm" },
    description: {
      nl: "Ideeën verzamelen en deze daarna ordenen en beoordelen.",
      en: "Collecting ideas and then ordering and judging them.",
    },
    strategies: [],
  },
  {
    id: "peer-teaching",
    name: { nl: "Elkaar lesgeven", en: "Teaching each other" },
    description: {
      nl: "Leerlingen of studenten bereiden uitleg voor en geven die aan elkaar.",
      en: "Students prepare an explanation and give it to each other.",
    },
    strategies: ["retrieval", "elaboration"],
  },
  {
    id: "peer-feedback",
    name: { nl: "Peerfeedback", en: "Peer feedback" },
    description: {
      nl: "Elkaars werk bespreken aan de hand van vooraf afgesproken criteria.",
      en: "Discussing each other's work against criteria agreed beforehand.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "collaborative-writing",
    name: { nl: "Gezamenlijke schrijfopdracht", en: "Collaborative writing task" },
    description: {
      nl: "Samen een tekst, verslag of advies schrijven.",
      en: "Writing a text, a report or an advice together.",
    },
    strategies: ["elaboration"],
  },
  {
    id: "gallery-walk",
    name: { nl: "Gallery walk / posterparade", en: "Gallery walk / poster parade" },
    description: {
      nl: "Langs producten of posters lopen en vragen of feedback achterlaten.",
      en: "Walking past products or posters and leaving questions or feedback.",
    },
    strategies: [],
  },
  {
    id: "world-cafe",
    name: { nl: "World café", en: "World café" },
    description: {
      nl: "Aan wisselende tafels deelvragen bespreken en inzichten met elkaar verbinden.",
      en: "Discussing sub-questions at changing tables and connecting the insights.",
    },
    strategies: ["elaboration"],
  },
];
