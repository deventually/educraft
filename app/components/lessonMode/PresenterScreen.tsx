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
import { ColourLegend } from "./LivePrompts";
import { openChannel, runKey, type ScreenMessage } from "./useLessonRun";

export function PresenterScreen({ course, lesson }: Omit<TeachLessonProps, "limit">) {
  const m = useT().lessonMode;
  const s = m.screen;
  const locale = useLocale();
  const names = useMethodNames();
  const [state, setState] = useState<ScreenState | null>(null);
  useEffect(() => {
    const c = openChannel(runKey(course.id, lesson.id));
    if (!c) return;
    c.onmessage = (e: MessageEvent<ScreenMessage>) => {
      if (e.data?.type === "state") setState(e.data.state);
    };
    c.postMessage({ type: "hello" } satisfies ScreenMessage);
    return () => c.close();
  }, [course.id, lesson.id]);

  const methods = lesson.methods ?? [];
  const phase = methods[state?.current ?? 0];
  const shown = state && !state.blank && !state.done && phase;
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto] gap-6 bg-slate-950 p-6 text-slate-50 sm:p-10">
      <header className="flex flex-wrap items-baseline justify-between gap-3 text-slate-300">
        <p className="text-base">
          {lesson.title}
          {shown && ` · ${fmt(s.phase, { n: (state?.current ?? 0) + 1, total: methods.length })}`}
        </p>
        {shown && (
          <p
            role="timer"
            aria-label={state.left < 0 ? m.clockOver : m.clockLabel}
            className={cn(
              "font-display text-6xl tabular-nums sm:text-8xl",
              state.left < 0 ? "text-amber-300" : "text-slate-100",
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
                <p className="mt-6 max-w-[38ch] text-3xl leading-snug sm:text-5xl">
                  {state.prompt}
                </p>
                <div className="mt-8">
                  <ColourLegend dark />
                </div>
                <p className="mt-6 text-lg text-slate-300 sm:text-xl">{m.live.screenTip}</p>
              </>
            ) : (
              <>
                {phase.note && (
                  <p className="mt-4 max-w-[40ch] text-2xl sm:text-3xl">{phase.note}</p>
                )}
                <p className="mt-4 max-w-[45ch] text-xl text-slate-300 sm:text-2xl">
                  {getMethod(phase.methodId)?.description[locale]}
                </p>
              </>
            )}
          </>
        ) : (
          <h1 className={cn("text-2xl sm:text-4xl", state?.blank ? "sr-only" : "text-slate-200")}>
            {state?.blank ? s.hidden : state?.done ? s.done : s.waiting}
          </h1>
        )}
      </main>
      <footer className="flex justify-end">
        <button
          type="button"
          onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-lime-300"
        >
          {s.fullscreen}
        </button>
      </footer>
    </div>
  );
}
