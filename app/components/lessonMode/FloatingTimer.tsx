/**
 * The floating timer: a small window with the phase, its clock and the controls, that stays on
 * top of the teacher's own presentation. It renders into that window with a portal, so it is the
 * same run as the teacher screen. Students never see it: it is on the teacher's laptop.
 */
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { clock, type LessonRun, leftOf, type RunAction } from "~/lib/lessonMode/run";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { LIME_BUTTON } from "./buttons";
import { useFloatingWindow } from "./useFloatingWindow";
import { usePhaseControls } from "./usePhaseControls";

interface Props {
  run: LessonRun;
  dispatch: (a: RunAction) => void;
  onLast: () => void;
}

export function FloatingTimer({ title, ...props }: Props & { title: string }) {
  const m = useT().lessonMode;
  const locale = useLocale();
  const { showToast } = useToast();
  const { win, open, close } = useFloatingWindow(fmt(m.floating.title, { lesson: title }), locale);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        aria-pressed={win !== null}
        className="aria-pressed:border-lime aria-pressed:bg-lime aria-pressed:text-lime-ink"
        onClick={async () => {
          if (win) return close();
          if (!(await open())) showToast({ variant: "error", message: m.floating.blocked });
        }}
      >
        {m.floating.open}
        <span className="sr-only"> ({m.floating.hint})</span>
      </Button>
      {win && createPortal(<SmallTimer {...props} />, win.document.body)}
    </>
  );
}

function SmallTimer({ run, dispatch, onLast }: Props) {
  const m = useT().lessonMode;
  const names = useMethodNames();
  const { go, addTwo } = usePhaseControls(run, dispatch, onLast);
  const phase = run.phases[run.current];
  if (!phase) return null;
  const left = leftOf(phase);
  const next = run.phases[run.current + 1];
  return (
    <main className="lesson-dark flex min-h-dvh flex-col gap-3 p-4">
      <p className="text-sm text-slate-700">
        {fmt(m.screen.phase, { n: run.current + 1, total: run.phases.length })} ·{" "}
        <span className="font-semibold text-slate-900">{names.method(phase.methodId)}</span>
      </p>
      <p
        role="timer"
        aria-label={left < 0 ? m.clockOver : m.clockLabel}
        className={cn(
          "text-5xl font-semibold leading-none tracking-tight tabular-nums",
          left < 0 ? "text-amber-800" : "text-slate-900",
        )}
      >
        {clock(left)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => dispatch({ type: "pause" })}
        >
          {run.running ? m.pause : m.resume}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={addTwo}>
          {m.plus}
        </Button>
        {next && (
          <Button
            type="button"
            size="sm"
            className={cn(LIME_BUTTON, "h-auto min-h-9 py-1.5 text-left")}
            onClick={() => go(run.current + 1)}
          >
            {fmt(m.next, { name: names.method(next.methodId) })}
            <ArrowRight className="size-4 shrink-0" aria-hidden />
          </Button>
        )}
      </div>
    </main>
  );
}
