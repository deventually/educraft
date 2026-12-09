/**
 * Lesson mode, the teacher's screen (step L1): the plan before the lesson, the phase with its
 * clock during it, notes on the side, and what the lesson took afterwards. The presenter screen
 * is a second window of the same browser.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button, Card, PageTitle } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { courseTabHref } from "~/lib/courses/tabs";
import { endsAt, overBy, runFromLesson } from "~/lib/lessonMode/run";
import type { Activity } from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { cn } from "~/lib/utils";
import { useT } from "~/lib/i18n/useT";
import { useMethodNames } from "~/components/courses/useMethodNames";
import type { KeptTime } from "~/lib/lessonMode/history";
import type { LessonLook } from "~/lib/lessonMode/look";
import { FloatingTimer } from "./FloatingTimer";
import { BlendedAround } from "./BlendedAround";
import { ColleagueNotes, type ColleagueTime } from "./ColleagueNotes";
import { LastTime } from "./LastTime";
import { OtherGroups } from "./OtherGroups";
import { LivePrompts } from "./LivePrompts";
import { RunLabel } from "./RunLabel";
import { RunNotes } from "./RunNotes";
import { RunNow } from "./RunNow";
import { RunSummary } from "./RunSummary";
import { runKey, useLessonRun } from "./useLessonRun";
import { usePrepared } from "./usePrepared";
import { LIME_BUTTON } from "./buttons";
import "./dark.css";

/** The window name of the presenter screen, so a second click reuses it. */
const SCREEN_WINDOW = "limeonit-presenter";

export interface TeachLessonProps {
  course: { id: string; name: string };
  lesson: Pick<Activity, "id" | "title" | "goal" | "methods" | "prepare" | "followUp">;
  /** The schedule's lesson length in minutes. */
  limit?: number;
  /** What the teacher kept the last time they gave this lesson, and which notes they share. */
  last?: { id?: string; look: LessonLook; at: string; shared?: number[] } | null;
  /** Notes colleagues of the course shared on this lesson. */
  colleagues?: ColleagueTime[];
  /** The latest time of each other group, to compare. */
  others?: KeptTime[];
  /** Who this time is for, e.g. "batch 1"; each label has its own run. */
  label?: string | null;
  /** The labels used before, to pick again. */
  labels?: string[];
}

export function TeachLesson({
  course,
  lesson,
  limit,
  last,
  label = null,
  labels = [],
  others = [],
  colleagues = [],
}: TeachLessonProps) {
  const t = useT();
  const m = t.lessonMode;
  const names = useMethodNames();
  const { showToast } = useToast();
  const fresh = useCallback(() => runFromLesson(lesson, limit, label), [lesson, limit, label]);
  const key = runKey(course.id, lesson.id, label);
  const { run, dispatch, clear } = useLessonRun(key, fresh);
  // Before the lesson, statements are prepared with the lesson itself, for every next time.
  const prepare = usePrepared(run, dispatch);
  const minutes = Math.round(endsAt(run) / 60);
  const over = Math.round(overBy(run) / 60);
  const screenHref = `/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(lesson.id)}/screen${label ? `?${new URLSearchParams({ label })}` : ""}`;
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
    <div ref={root} className="lesson-dark min-h-dvh w-full min-w-0">
      <main className="mx-auto flex w-full max-w-6xl flex-col px-4 pt-6 pb-12">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={courseTabHref(course.id, "plan")}
            className="mr-auto inline-flex min-h-6 items-center gap-1.5 rounded-md text-sm font-medium text-slate-700 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {m.back}
          </Link>
          <a
            href={screenHref}
            target={SCREEN_WINDOW}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 hover:border-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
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
                className="aria-pressed:border-lime aria-pressed:bg-lime aria-pressed:text-lime-ink"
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
                aria-pressed={run.screenClock}
                className="aria-pressed:border-lime aria-pressed:bg-lime aria-pressed:text-lime-ink"
                onClick={() => {
                  dispatch({ type: "screenClock" });
                  showToast({
                    variant: "info",
                    message: run.screenClock ? m.screenClockOff : m.screenClockOn,
                  });
                }}
              >
                {m.screenClock}
              </Button>
              <FloatingTimer
                title={lesson.title}
                run={run}
                dispatch={dispatch}
                onLast={moveFocus}
              />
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

        <div className="mt-7 flex flex-wrap items-end gap-x-8 gap-y-3">
          <div className="flex min-w-[min(100%,320px)] grow flex-col gap-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">
              {fmt(m.eyebrow, { course: course.name })}
            </p>
            <PageTitle>
              {label ? fmt(t.lessonLabel.title, { title: lesson.title, label }) : lesson.title}
            </PageTitle>
            {lesson.goal && <p className="text-[1.05rem] text-slate-700">{lesson.goal}</p>}
          </div>
          <p className="text-sm text-slate-700 tabular-nums">
            {limit ? fmt(m.endsOf, { n: minutes, total: limit }) : fmt(m.ends, { n: minutes })}
            {over > 0 && (
              <span className="ml-2 font-semibold text-amber-800">{fmt(m.over, { n: over })}</span>
            )}
          </p>
        </div>

        {run.stage === "ready" && (
          <RunLabel courseId={course.id} lessonId={lesson.id} label={label} labels={labels} />
        )}
        {run.stage === "ready" && last && <LastTime {...last} />}
        {run.stage === "ready" && others.length > 0 && <OtherGroups others={others} />}
        {run.stage === "ready" && colleagues.length > 0 && (
          <ColleagueNotes colleagues={colleagues} />
        )}
        {run.stage === "ready" && <BlendedAround part="prepare" of={lesson.prepare} />}
        {run.stage === "ready" && (
          <Card className="mt-6 p-6 sm:p-7">
            <h2
              tabIndex={-1}
              data-focus-target
              className="font-display text-lg font-semibold tracking-tight text-slate-900"
            >
              {m.ready.heading}
            </h2>
            <ol className="mt-3 grid gap-2">
              {run.phases.map((p, i) => (
                <li
                  key={p.methodId}
                  className="flex flex-wrap gap-x-3 rounded-[14px] bg-slate-100 px-4 py-3 text-sm"
                >
                  <span className="text-slate-500">{i + 1}.</span>
                  <span className="font-medium text-slate-800">{names.method(p.methodId)}</span>
                  {p.note && <span className="text-slate-600">{p.note}</span>}
                  <span className="ml-auto text-slate-600">{fmt(m.minutes, { n: p.plan })}</span>
                  <details className="mt-1 basis-full [&[open]>summary]:mb-2">
                    <summary className="cursor-pointer rounded-md font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-600">
                      {fmt(m.live.prepareCount, {
                        n: run.live.prompts.filter((x) => x.phase === i).length,
                      })}
                      <span className="sr-only">: {names.method(p.methodId)}</span>
                    </summary>
                    <p className="mb-3 text-slate-700">{m.live.prepareHint}</p>
                    <LivePrompts run={run} dispatch={prepare} phase={i} live={false} />
                  </details>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-slate-700">{m.ready.hint}</p>
            <Button
              type="button"
              className={cn(LIME_BUTTON, "mt-4")}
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
          <RunNow
            voteKey={key}
            run={run}
            dispatch={dispatch}
            onLast={moveFocus}
            aside={<RunNotes run={run} dispatch={dispatch} />}
          />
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
        {run.stage !== "running" && <BlendedAround part="followUp" of={lesson.followUp} />}
      </main>
    </div>
  );
}
