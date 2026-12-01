import type { Messages } from "../nl";

export const adminSetup: Messages["adminSetup"] = {
  allDone: {
    body: "Every required step is done. Add new colleagues, teams and programmes on their own pages.",
    title: "Setup is done",
  },
  heading: "Set up in six steps",
  intro:
    "Set up the institution from top to bottom. A step is done once it has been done; skip the optional steps if your institution has no faculties.",
  list: "Setup",
  numbers: {
    divisions: { one: "faculty", other: "faculties" },
    heading: "At a glance",
    programmes: { one: "programme", other: "programmes" },
    teams: { one: "team", other: "teams" },
    users: { one: "user", other: "users" },
  },
  progress: "{done} of {total} required steps done",
  status: {
    done: "Done",
    next: "Up next",
    optional: "Optional",
    todo: "To do",
  },
  steps: {
    divisions: {
      action: "To Faculties and programmes",
      body: "One per faculty. Programmes and teams go under them later.",
      title: "Create the faculties",
    },
    kind: {
      action: "To Faculties and programmes",
      body: "For example faculty, college or location: the layer between the institution and its programmes.",
      title: "Choose the word for the layer under the institution",
    },
    link: {
      action: "To Teams",
      body: "Open a team and click Add programme. A team lead can also do this for their own team.",
      title: "Link each team to its programmes",
    },
    people: {
      action: "To Users",
      body: "Create accounts or invitation links for the teachers.",
      title: "Invite colleagues",
    },
    programmes: {
      action: "To Faculties and programmes",
      body: "Click New programme in a faculty. Full-time, part-time and dual each separately. You link a team later.",
      title: "Create the programmes",
    },
    teams: {
      action: "To Teams",
      body: "A team per programme or per module, with a lead. Every team has at least one member.",
      title: "Create teams and add colleagues",
    },
  },
};
