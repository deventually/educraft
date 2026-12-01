/**
 * Lesson mode, the teacher's screen (step L1): the plan before the lesson, the phase with its
 * clock during it, notes on the side, and what the lesson took afterwards. The presenter screen
 * is a second window of the same browser.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button, Card } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { courseTabHref } from "~/lib/courses/tabs";
import { endsAt, overBy, runFromLesson } from "~/lib/lessonMode/run";
import type { Activity } from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { useMethodNames } from "~/components/courses/useMethodNames";
import type { LessonLook } from "~/lib/lessonMode/look";
import { LastTime } from "./LastTime";
import { LivePrompts } from "./LivePrompts";
import { RunNotes } from "./RunNotes";
import { RunNow } from "./RunNow";
import { RunSummary } from "./RunSummary";
import { runKey, useLessonRun } from "./useLessonRun";

/** The window name of the presenter screen, so a second click reuses it. */
const SCREEN_WINDOW = "limeonit-presenter";

export interface TeachLessonProps {
  course: { id: string; name: string };
  lesson: Pick<Activity, "id" | "title" | "goal" | "methods">;
  /** The schedule's lesson length in minutes. */
  limit?: number;
  /** What the teacher kept the last time they gave this lesson. */
  last?: { look: LessonLook; at: string } | null;
}

export function TeachLesson({ course, lesson, limit, last }: TeachLessonProps) {
  const t = useT();
  const m = t.lessonMode;
  const names = useMethodNames();
  const { showToast } = useToast();
  const fresh = useCallback(() => runFromLesson(lesson, limit), [lesson, limit]);
  const { run, dispatch, clear } = useLessonRun(runKey(course.id, lesson.id), fresh);
  const minutes = Math.round(endsAt(run) / 60);
  const over = Math.round(overBy(run) / 60);
  const screenHref = `/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(lesson.id)}/screen`;
  const first = run.phases[0];
  // A button that starts, ends or resumes the lesson goes away; focus moves to the heading of
  // what replaced it, so keyboard and screen reader users are not left on the page's top.
  const root = useRef<HTMLDivElement>(null);
  const [moves, setMoves] = useState(0);
  const moveFocus = useCallback(() => setMoves((n) => n + 1), []);
  useEffect(() => {
    if (moves) root.current?.querySelector<HTMLElement>("[data-focus-target]")?.focus();
  }, [moves]);

  return (
    <div ref={root} className="w-full min-w-0">
      <Link
        to={courseTabHref(course.id, "plan")}
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {m.back}
      </Link>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-violet-700">
        {fmt(m.eyebrow, { course: course.name })}
      </p>
      <h1 className="font-display text-2xl font-medium tracking-tight text-slate-900">
        {lesson.title}
      </h1>
      {lesson.goal && <p className="mt-1 text-sm text-slate-700">{lesson.goal}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-slate-600">
          {limit ? fmt(m.endsOf, { n: minutes, total: limit }) : fmt(m.ends, { n: minutes })}
          {over > 0 && (
            <span className="ml-2 font-medium text-amber-800">{fmt(m.over, { n: over })}</span>
          )}
        </p>
        <a
          href={screenHref}
          target={SCREEN_WINDOW}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-violet-500"
        >
          {m.screen.open}
          <ExternalLink className="size-3.5" aria-hidden />
          <span className="sr-only">({m.screen.openHint})</span>
        </a>
        {run.stage === "running" && (
          <>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-pressed={run.blank}
              onClick={() => {
                dispatch({ type: "blank" });
                showToast({ variant: "info", message: run.blank ? m.blankOff : m.blankOn });
              }}
            >
              {m.blank}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                dispatch({ type: "end" });
                moveFocus();
              }}
            >
              {m.end}
            </Button>
          </>
        )}
      </div>

      {run.stage === "ready" && last && <LastTime look={last.look} at={last.at} />}
      {run.stage === "ready" && (
        <Card className="mt-4 p-4">
          <h2 tabIndex={-1} data-focus-target className="font-medium text-slate-900">
            {m.ready.heading}
          </h2>
          <ol className="mt-2 grid gap-1.5">
            {run.phases.map((p, i) => (
              <li
                key={p.methodId}
                className="flex flex-wrap gap-x-3 rounded-lg bg-slate-50 px-3 py-2 text-sm"
              >
                <span className="text-slate-500">{i + 1}.</span>
                <span className="font-medium text-slate-800">{names.method(p.methodId)}</span>
                {p.note && <span className="text-slate-600">{p.note}</span>}
                <span className="ml-auto text-slate-600">{fmt(m.minutes, { n: p.plan })}</span>
                <details className="mt-1 basis-full [&[open]>summary]:mb-2">
                  <summary className="cursor-pointer text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500">
                    {fmt(m.live.prepareCount, {
                      n: run.live.prompts.filter((x) => x.phase === i).length,
                    })}
                    <span className="sr-only">: {names.method(p.methodId)}</span>
                  </summary>
                  <LivePrompts run={run} dispatch={dispatch} phase={i} live={false} />
                </details>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-slate-600">{m.ready.hint}</p>
          <Button
            type="button"
            className="mt-3"
            onClick={() => {
              dispatch({ type: "start" });
              moveFocus();
              if (first)
                showToast({
                  variant: "info",
                  message: fmt(m.ready.started, { name: names.method(first.methodId) }),
                });
            }}
          >
            {m.ready.start}
          </Button>
        </Card>
      )}

      {run.stage === "running" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <RunNow run={run} dispatch={dispatch} onLast={moveFocus} />
          <RunNotes run={run} dispatch={dispatch} />
        </div>
      )}

      {run.stage === "done" && (
        <RunSummary
          run={run}
          resume={() => {
            dispatch({ type: "resume" });
            moveFocus();
          }}
          clear={() => {
            clear();
            moveFocus();
          }}
        />
      )}
    </div>
  );
}
