import type { Messages } from "../nl";

/** The course wizard: how a new course starts, step 1 (outcomes), 2 (tests) and 3 (lessons). */
export const courseDesign: Messages["courseDesign"] = {
  assessments: {
    again: "New proposal",
    errors: {
      failed: "Could not propose a test programme. Try again, or add the tests yourself.",
      invalid: "Name the assessment forms and what should change in 500 characters each at most.",
      nothing: "The AI needs more to propose a test programme. Read the note below.",
      notReady:
        "A test programme can be proposed when the course has learning outcomes and no tests yet.",
      quota:
        "AI limit reached: your allowance for this month is used up, or you used a lot of AI today (then it works again tomorrow). The Usage page shows your month.",
    },
    forms: "Assessment forms you use",
    formsHelp:
      "Optional. For example: knowledge test, professional product, presentation. The AI then chooses from these forms.",
    intro:
      "The learning outcomes are set. How do you know students master them? The AI proposes summative tests with a weight, and formative practice moments before them. You choose what goes in.",
    pending: "The AI is proposing a test programme…",
    proposalIntro:
      "The AI made this test programme for your learning outcomes. Tick what goes into the course and edit where needed. The weights are a proposal: you decide as the examiner.",
    ready: "Test programme ready. Choose what goes into the course.",
    remark: "What should change?",
    remarkHelp:
      "Optional. Say what you want to change in the proposal below, for example: one final assignment instead of two tests, or no presentations. The AI keeps the rest as it is where it can.",
    submit: "Propose a test programme",
    title: "Next step: the test programme",
    uncovered: "These learning outcomes are in no summative test: {list}",
    weight: "Weight (the AI's proposal)",
    weightsOff: "The proposed weights do not add up to 100%. Adjust them before you add.",
  },
  description: {
    course: "What is the course about?",
    lesson: "What is the lesson about?",
    test: "What is the test about?",
    workshop: "What is the workshop about?",
  },
  descriptionHelp: {
    course:
      "Two to five sentences: what is the course about, and what should students be able to do at the end? The AI also uses the course's teaching context and disciplines.",
    lesson:
      "Two to five sentences: what is the lesson about, and what should students be able to do at the end of it? The AI also uses the teaching context and the length of the lesson.",
    test: "Two to five sentences: what does the test assess, and what should students show? The AI also uses the teaching context.",
    workshop:
      "Two to five sentences: what is the workshop about, and what should participants be able to do at the end? The AI also uses the teaching context and the length of the workshop.",
  },
  ec: "Study load (EC)",
  errors: {
    failed: "Could not propose learning outcomes. Try again, or write them yourself.",
    invalid: "Describe the course in a few sentences (2000 characters at most).",
    nothing:
      "The AI needs more to propose learning outcomes. Read the note below and add to your description.",
    quota:
      "AI limit reached: your allowance for this month is used up, or you used a lot of AI today (then it works again tomorrow). The Usage page shows your month.",
  },
  later: "Later",
  laterHelp:
    "You leave this proposal for now. The step stays here on Design, and you can start it again at any time.",
  lessons: {
    added:
      "{n} lessons and assignments added. You find them by week on Design; from each lesson, Prepare a lesson takes it further.",
    apply: "Add lessons",
    errors: {
      failed: "Could not propose a lesson series. Try again, or add the lessons yourself.",
      invalid: "Enter whole numbers and describe your wishes in 500 characters at most.",
      nothing: "The AI needs more to propose a lesson series. Read the note below.",
      notReady:
        "A lesson series can be proposed when the course has learning outcomes and tests, and no lessons yet.",
      quota:
        "AI limit reached: your allowance for this month is used up, or you used a lot of AI today (then it works again tomorrow). The Usage page shows your month.",
    },
    intro:
      "The learning outcomes and tests are set. How do students get there? The AI proposes lessons and assignments per week, each with a lesson goal, that teach the learning outcomes before they are tested. You choose what goes in.",
    late: "Learning outcome {n} is tested in week {week} ({test}), but only comes up in a lesson after that.",
    lessonN: "Lesson {n}",
    noWeek: "No week",
    numbersHelp: "Optional. What you fill in here also goes into the timetable.",
    pending: "The AI is proposing a lesson series…",
    proposalIntro:
      "The AI made this lesson series for your learning outcomes and tests. Tick what goes into the course and edit where needed; you work out each lesson later with Prepare a lesson.",
    ready: "Lesson series ready. Choose what goes into the course.",
    sessionsPerWeek: "Teaching sessions per week",
    submit: "Propose a lesson series",
    title: "Next step: the lesson series",
    untaught: "These learning outcomes are in no lesson: {list}",
    week: "Week {n}",
    weeks: "Number of weeks",
    wishes: "Wishes for the planning",
    wishesHelp:
      "Optional. For example: week 4 is a project week, or every week starts with a lecture.",
  },
  methods: {
    add: "Add method",
    added: "{n} methods are now in the lesson.",
    addTitle: "Add a method yourself",
    apply: "Put in the lesson",
    ask: "Have methods proposed",
    cleared: "The methods were taken out of the lesson.",
    errors: {
      duplicate: "This method is already in the lesson.",
      failed: "Proposing methods did not work. Try again, or add them yourself.",
      full: "A lesson has at most 8 methods. Take one out first.",
      invalid: "Enter whole minutes and describe your wishes in at most 500 characters.",
      nothing: "The AI needs more to propose methods. Read the explanation below.",
      notReady: "Methods can be proposed for a lesson of this course, not for an assignment.",
      quota:
        "AI limit reached: your allowance for this month is used up, or you used a lot of AI today (then it works again tomorrow). The Usage page shows your month.",
    },
    lessonMinutes: "How long is the lesson? (minutes)",
    lessonMinutesHelp: "Optional. What you enter here also goes into the timetable.",
    method: "Method",
    minutes: "Minutes",
    minutesShort: "{n} min",
    noSource: "A proposal of the app, without a source.",
    note: "What is it about?",
    notNow: "Not now",
    overBy: "The proposal runs {n} minutes over the lesson. Untick something or make it shorter.",
    pending: "The AI is proposing methods…",
    proposalIntro:
      "The AI proposes this build-up. Tick what goes into the lesson and adjust the minutes. You work out the content later with Prepare a lesson.",
    proposalTitle: "Proposal: methods for {title}",
    ready: "Methods ready. Choose what goes into the lesson.",
    source: {
      assessment: "What this rests on: a test of the course.",
      context: "What this rests on: your teaching context.",
      goal: "What this rests on: the lesson goal.",
      outcome: "What this rests on: a learning outcome of the lesson.",
      strategy: "What this rests on: the learning strategy of this method.",
      wishes: "What this rests on: your wish for this lesson.",
    },
    strategies: "Learning strategies",
    submit: "Propose methods",
    title: "Methods",
    total: "{n} minutes in all",
    totalOf: "{n} of {total} minutes",
    why: "Why?",
    wishes: "Wishes for this lesson",
    wishesHelp: "Optional. For example: more working together, or no group work.",
  },
  numbersHelp: "Optional. What you fill in here also goes into the course details and schedule.",
  pending: "The AI is proposing learning outcomes…",
  proposalIntro:
    "The AI made this proposal from your description. Tick what goes into the course and edit the text where needed; it all stays yours.",
  proposalTitle: "AI proposal",
  ready: "Proposal ready. Choose what goes into the course.",
  start: {
    blank: {
      body: "You write the learning outcomes yourself.",
      cta: "To learning outcomes",
      title: "Start empty",
    },
    design: {
      body: {
        course:
          "Describe the course in a few sentences. The AI proposes learning outcomes with success criteria; you choose and edit.",
        lesson:
          "Describe the lesson in a few sentences. The AI proposes one or two lesson goals with success criteria; you choose and edit.",
        test: "Describe the test in a few sentences. The AI proposes the learning outcomes it assesses, with success criteria; you choose and edit.",
        workshop:
          "Describe the workshop in a few sentences. The AI proposes a few learning outcomes with success criteria; you choose and edit.",
      },
      title: "Design in broad outline",
    },
    document: {
      body: "Already have a programme regulation, study guide or test blueprint? Take the learning outcomes and tests from it.",
      cta: "To import",
      title: "Start from a document",
    },
    intro: {
      course: "Your course is still empty. Choose how to start; you can change everything later.",
      lesson:
        "Your lesson has no learning outcomes yet. Choose how to start; you can change everything later.",
      test: "Your test has no learning outcomes yet. Choose how to start; you can change everything later.",
      workshop:
        "Your workshop is still empty. Choose how to start; you can change everything later.",
    },
    title: "How do you want to start?",
  },
  submit: "Propose learning outcomes",
  weeks: "Number of weeks",
};
