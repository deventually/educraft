import { describe, expect, it } from "vitest";
import { answersOf } from "~/components/vote/answers";
import { CourseDataSchema } from "~/lib/courses/schema";
import { getMessages } from "~/lib/i18n";
import { emptyLive, LiveSchema, liveReducer } from "~/lib/lessonMode/live";
import { preparedOf } from "~/lib/lessonMode/prepared";
import { runFromLesson, runReducer, screenOf } from "~/lib/lessonMode/run";
import { TeacherVoteSchema } from "~/lib/vote/schema";

// Seam: the colours stay the default, but a statement can have its own words with them
// ("Klopt", "Weet ik niet", "Klopt niet"), through the run, the lesson, the screen and the vote.
const words = { green: "Klopt", mixed: "Weet ik niet", red: "Klopt niet" };

describe("own words with the colours", () => {
  it("go with the statement in the run", () => {
    const s = liveReducer(emptyLive(), { type: "prompt", phase: 0, text: "3NF?", words });
    expect(s.prompts[0]?.words).toEqual(words);
    expect(LiveSchema.safeParse(s).success).toBe(true);
    const plain = liveReducer(emptyLive(), { type: "prompt", phase: 0, text: "3NF?" });
    expect(plain.prompts[0]).not.toHaveProperty("words");
  });

  it("are kept with the lesson and come back in the next run", () => {
    const run = runFromLesson({
      methods: [{ methodId: "lecture", prompts: [{ text: "3NF?", words: { red: "Nee" } }] }],
    });
    expect(run.live.prompts[0]?.words).toEqual({ red: "Nee" });
    expect(preparedOf(run)[0]?.prompts).toEqual([{ text: "3NF?", words: { red: "Nee" } }]);
    const parse = (w: unknown) =>
      CourseDataSchema.safeParse({
        outcomes: [],
        assessments: [],
        activities: [
          {
            id: "l1",
            title: "Les",
            kind: "lesson",
            outcomeIds: [],
            methods: [{ methodId: "lecture", prompts: [{ text: "3NF?", words: w }] }],
          },
        ],
      }).success;
    expect(parse(words)).toBe(true);
    expect(parse({ green: "x".repeat(61) })).toBe(false);
    expect(parse({ blue: "Nee" })).toBe(false);
  });

  it("go to the presenter screen with the statement", () => {
    let r = runReducer(runFromLesson({ methods: [{ methodId: "lecture", minutes: 20 }] }), {
      type: "start",
    });
    r = runReducer(r, { type: "prompt", phase: 0, text: "3NF?", words });
    r = runReducer(r, { type: "show", id: 1 });
    expect(screenOf(r)).toMatchObject({ prompt: "3NF?", words });
  });

  it("go to the class's phones with the question", () => {
    const ask = (w: unknown) =>
      TeacherVoteSchema.safeParse({
        intent: "ask",
        code: "ABC234",
        question: { id: "1:1", text: "3NF?", words: w },
      });
    expect(ask(words).success).toBe(true);
    expect(ask({ green: "x".repeat(61) }).success).toBe(false);
  });

  it("are the answers' words, each still with its colour; missing ones stay the default", () => {
    const m = getMessages("nl").vote;
    const answers = answersOf(null, m, { red: "Klopt niet" });
    expect(answers.map((a) => a.label)).toEqual(["Eens, ik snap het", "Twijfel", "Klopt niet"]);
    expect(answers.every((a) => a.colour)).toBe(true);
  });
});
