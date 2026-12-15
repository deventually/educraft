/**
 * The presenter screen (step L1): a second window for the projector. It hears the teacher page
 * over a channel between windows of the same browser and shows only the phase, what happens and
 * the clock; never the teacher's notes.
 */
import { useEffect, useState } from "react";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { clock, type ScreenState } from "~/lib/lessonMode/run";
import { getMethod } from "~/lib/methods/catalogue";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import type { TeachLessonProps } from "./TeachLesson";
import { VoteResults } from "~/components/vote/VoteResults";
import { ColourLegend } from "./LivePrompts";
import "./dark.css";
import { openChannel, runKey, type ScreenMessage } from "./useLessonRun";
import { AnswerList, ScreenVoteCard, useHeardVote } from "./ScreenVote";

export function PresenterScreen({
  course,
  lesson,
  label = null,
}: Pick<TeachLessonProps, "course" | "lesson" | "label">) {
  const t = useT();
  const m = t.lessonMode;
  const s = m.screen;
  const locale = useLocale();
  const names = useMethodNames();
  const [state, setState] = useState<ScreenState | null>(null);
  useEffect(() => {
    const c = openChannel(runKey(course.id, lesson.id, label));
    if (!c) return;
    c.onmessage = (e: MessageEvent<ScreenMessage>) => {
      if (e.data?.type === "state") setState(e.data.state);
    };
    c.postMessage({ type: "hello" } satisfies ScreenMessage);
    return () => c.close();
  }, [course.id, lesson.id, label]);

  const vote = useHeardVote(runKey(course.id, lesson.id, label));
  const methods = lesson.methods ?? [];
  const phase = methods[state?.current ?? 0];
  const shown = state && !state.blank && !state.done && phase;
  return (
    <div className="lesson-dark grid min-h-dvh grid-rows-[auto_1fr_auto] gap-6 p-6 sm:p-10">
      <header className="flex flex-wrap items-baseline justify-between gap-3 text-slate-700">
        <p className="text-base">
          {label ? fmt(t.lessonLabel.title, { title: lesson.title, label }) : lesson.title}
          {shown && ` · ${fmt(s.phase, { n: (state?.current ?? 0) + 1, total: methods.length })}`}
        </p>
        {/* A teacher page from before the clock could go off sends no `clock`: show it. */}
        {shown && state.clock !== false && (
          <p
            role="timer"
            aria-label={state.left < 0 ? m.clockOver : m.clockLabel}
            className={cn(
              "font-display text-6xl tabular-nums sm:text-8xl",
              state.left < 0 ? "text-amber-800" : "text-slate-900",
            )}
          >
            {clock(state.left)}
          </p>
        )}
      </header>
      <main className="min-w-0">
        {shown ? (
          <>
            <h1 className="font-display text-4xl leading-tight sm:text-6xl">
              {names.method(phase.methodId)}
            </h1>
            {state.prompt ? (
              <>
                <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
                  <div className="min-w-0 grow basis-[28rem]">
                    <p className="mt-6 max-w-[38ch] text-3xl leading-snug sm:text-5xl">
                      {state.prompt}
                    </p>
                    <div className="mt-8">
                      {vote?.results ? (
                        <VoteResults
                          results={vote.results}
                          choices={state.choices}
                          words={state.words}
                          big
                        />
                      ) : state.choices ? (
                        <AnswerList choices={state.choices} />
                      ) : (
                        <ColourLegend big words={state.words} />
                      )}
                    </div>
                    {!vote && !state.choices && (
                      <p className="mt-6 text-lg text-slate-700 sm:text-xl">{m.live.screenTip}</p>
                    )}
                  </div>
                  {vote && <ScreenVoteCard vote={vote} />}
                </div>
              </>
            ) : (
              <>
                {phase.note && (
                  <p className="mt-4 max-w-[40ch] text-2xl sm:text-3xl">{phase.note}</p>
                )}
                <p className="mt-4 max-w-[45ch] text-xl text-slate-700 sm:text-2xl">
                  {getMethod(phase.methodId)?.description[locale]}
                </p>
              </>
            )}
          </>
        ) : (
          <h1 className={cn("text-2xl sm:text-4xl", state?.blank ? "sr-only" : "text-slate-800")}>
            {state?.blank ? s.hidden : state?.done ? s.done : s.waiting}
          </h1>
        )}
      </main>
      <footer className="flex justify-end">
        <button
          type="button"
          onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
          className="rounded-full border border-slate-300 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:border-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
        >
          {s.fullscreen}
        </button>
      </footer>
    </div>
  );
}
