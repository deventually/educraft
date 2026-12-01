import type { Messages } from "../nl";

/**
 * The course as a workplace (P27.4) and the design on one page (design routes, steps 2 to 4):
 * the lessons and tests per week as cards, with their tool buttons, the methods by goal or
 * learning strategy, and the meter of learning strategies.
 */
export const courseTools: Messages["courseTools"] = {
  add: {
    lesson: "Add a lesson or assignment",
    test: "Add a test",
  },
  allDisciplines: "All disciplines",
  balance: {
    empty:
      "No lesson with methods yet. Choose a method for a lesson, and you will see here which learning strategies it uses.",
    intro:
      "Which of the six learning strategies your lessons use. The six come from The Pedagogical Promptbook, appendix G. Which method goes with which strategy is a first proposal.",
    lessons: "{n} lessons",
    none: "not yet",
    one: "1 lesson",
    places: "{online} online · {onSite} on site · {unsaid} not said",
    placesTitle: "Where your lessons are",
    title: "Learning strategies in your design",
  },
  card: {
    close: "Close",
    deepen: "Deepen with",
    details: "Details of {title}",
    material: "Material",
    more: "More: title, kind, hours and discipline",
    moveTo: "Move to week",
    noWeek: "No week",
    outcomes: "Contributes to",
    over: "{n} min longer than the lesson",
    place: "Where",
    places: { "on-site": "On site", online: "Online", unsaid: "Not said" },
    saves: "What you change here saves itself.",
    stillOpen: "Still open",
    timeline: "Build-up of {title}",
  },
  discipline: "Show discipline",
  empty: "No lessons or tests yet. Add your first lesson or test below.",
  intro:
    "Your lessons and tests by week, as cards. A card holds the lesson goal, the methods, the material and the tools that fit it.",
  made: "Made",
  outcomeUse: {
    lesson: "1 lesson or assignment",
    lessons: "{n} lessons and assignments",
    noLesson: "in no lesson yet",
    noTest: "no test yet",
    test: "1 test",
    tests: "{n} tests",
  },
  parts: "Parts",
  picker: {
    add: "Add",
    byGoal: "What do you want to achieve?",
    byStrategy: "Which learning strategy?",
    choose: "Goal or learning strategy",
    intro: "Choose a goal or a learning strategy. You get methods from the fixed list.",
    open: "Choose a method by goal",
    spacedHint:
      "Spaced practice is a matter of planning: use one of these methods on the material of earlier weeks.",
  },
  sizeTitle: { lesson: "Your lesson", test: "Your test", workshop: "Your workshop" },
  solveWith: "Solve with {tool}",
  thisWeek: "This week",
  title: "Lessons and tests by week",
  unscheduled: "No week",
  weekCount: {
    assignment: "1 assignment",
    assignments: "{n} assignments",
    lesson: "1 lesson",
    lessons: "{n} lessons",
    test: "1 test",
    tests: "{n} tests",
  },
};
