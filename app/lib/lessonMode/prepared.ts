/**
 * Statements prepared before the lesson belong to the lesson's design (the methods of the
 * course's lesson), so they are there every time it is given, for every group. A statement
 * added during the lesson stays with that run only. Pure.
 */
import type { CourseData, PreparedPrompt } from "~/lib/courses/types";
import type { LessonRun } from "./run";

export interface PreparedPhase {
  methodId: string;
  prompts: PreparedPrompt[];
}

/** The run's statements per phase, as the lesson keeps them: words and answers only. */
export function preparedOf(run: LessonRun): PreparedPhase[] {
  return run.phases.map((phase, i) => ({
    methodId: phase.methodId,
    prompts: run.live.prompts
      .filter((p) => p.phase === i)
      .map((p) => ({ text: p.text, ...(p.choices ? { choices: p.choices } : {}) })),
  }));
}

/**
 * The course with these statements on the lesson's methods; `null` when the lesson is not
 * there or the phases are not its methods in its order. An empty list takes them away.
 */
export function withPrepared(
  d: CourseData,
  lessonId: string,
  phases: PreparedPhase[],
): CourseData | null {
  const lesson = d.activities.find((a) => a.id === lessonId && a.kind === "lesson");
  const methods = lesson?.methods ?? [];
  const same =
    methods.length > 0 &&
    methods.length === phases.length &&
    methods.every((m, i) => m.methodId === phases[i]?.methodId);
  if (!lesson || !same) return null;
  const next = methods.map((m, i) => {
    const { prompts: _old, ...rest } = m;
    const prompts = phases[i]?.prompts ?? [];
    return prompts.length ? { ...rest, prompts } : rest;
  });
  return {
    ...d,
    activities: d.activities.map((a) => (a.id === lessonId ? { ...a, methods: next } : a)),
  };
}
