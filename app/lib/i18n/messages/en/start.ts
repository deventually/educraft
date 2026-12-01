import type { Messages } from "../nl";

export const start: Messages["start"] = {
  allTools: "All tools",
  ask: "What do you want to work on?",
  askHint: "For example: write test questions, a rubric or prepare a lesson.",
  begin: {
    door: "Choose a door",
    doorHint: "Optional. The door gives you an example and the tools that fit.",
    doors: {
      assess: {
        example: "The test is fixed: an observed customer conversation with assessment criteria.",
        hint: "test or final product",
        placeholder: "Tell how you assess, or what students make at the end",
        title: "I know how I'll assess",
      },
      do: {
        example:
          "I want to do a role play about customer conversations, vocational level 3, two hours.",
        hint: "teaching method, learning strategy or case",
        placeholder: "Which teaching method, learning strategy or case do you have in mind?",
        title: "I know what I want to do",
      },
      happening: {
        example:
          "Question 7 of the final assignment, on normalisation, went wrong for nearly everyone.",
        hint: "evaluation, test results, motivation",
        placeholder: "What do you see happening? Tell it, or paste an evaluation",
        title: "Something is going on",
      },
      learn: {
        example:
          "Databases 1 for year 1, three weeks. Students design a data model, query a database and assess someone else's model.",
        hint: "learning outcome, topic or framework",
        placeholder: "Tell or paste your learning outcomes, your topic or the framework",
        title: "I know what they need to learn",
      },
      material: {
        example: "I have the slides of my lesson on normalisation. It is now an hour of lecturing.",
        hint: "lesson, slides, assignment or guide",
        placeholder: "Tell what you have, and add your file",
        title: "I already have material",
      },
    },
    errorEmpty: "First tell in a few words what you want to make.",
    errorInvalid: "That didn't work. Please try again.",
    example: "For example: {example}",
    file: "Your material (optional)",
    fileFailed: "This file could not be read. You can also paste the text on the course.",
    fileHelp:
      "Word or PDF. The file is read in your browser; your course takes the text over when importing.",
    fileRead: "Read: {name}",
    intro:
      "Tell it in your own words, or choose a door first. You get a course with a proposal that you tick and adjust.",
    submit: "Make a proposal",
    tell: "Tell what you want to make",
    title: "Where do you start?",
    tools: "Or start with a tool",
    untitled: "New design",
  },
  course: "For course (optional)",
  courseNone: "No course",
  courses: "Your courses",
  coursesAll: "All courses",
  findingsCount: "{count} points of attention",
  findingsCountOne: "1 point of attention",
  findingsNone: "No points of attention",
  firstCourse: "Create your first course",
  firstCourseBody:
    "A course is your home base: the tools then fill in your learning outcomes for you. After that you can also import your course regulations (OER) or study guide.",
  firstCourseTitle: "Start with a course",
  noResults: "No tool found for this question. Try other words or see all tools.",
  open: "Open",
  recent: "Recently made",
  recentAll: "All in {place}",
  results: "These fit",
  searchPlaceholder: "Search for a tool",
  submit: "Search",
  title: "Start",
  week: "This week",
  weekEmpty:
    "Nothing open: your courses have no points of attention and you have not made anything yet.",
  weekFindings: "Open points of attention",
};
