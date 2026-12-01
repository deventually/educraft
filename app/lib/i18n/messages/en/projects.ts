import type { Messages } from "../nl";

export const projects: Messages["projects"] = {
  delete: "Delete",
  deleteBody: "This result will be permanently deleted.",
  deleteTitle: "Delete result?",
  emptyAction: "Choose a tool",
  emptyBody:
    "Everything you make with a tool appears here automatically. You can read it again, copy, export and delete it.",
  emptyTitle: "Nothing saved yet",
  filterLegend: "Show",
  filters: {
    all: "All",
    chats: "Conversations",
    lessons: "Lessons and assignments",
    reviews: "Assessments",
    tests: "Tests and rubrics",
  },
  languages: { en: "English", nl: "Dutch" },
  listLabel: "Your work",
  madeWith: "Made with {model}, in {language}.",
  newWork: "Make something new",
  noneBody: "Try another word, or show everything again.",
  noneTitle: "Nothing found",
  periods: {
    earlier: "Earlier",
    lastWeek: "Last week",
    thisWeek: "This week",
    today: "Today",
  },
  searchLabel: "Search your work",
  searchPlaceholder: "Search by title, tool or course",
  showAll: "Show all",
  shown: "{shown} of {total} shown",
  subtitle: "Everything you make with a tool shows up here by itself.",
  toastDeleted: "Result deleted.",
};
