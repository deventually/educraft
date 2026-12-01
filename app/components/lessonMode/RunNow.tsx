/**
 * The lesson while it runs: the phases across the page, then the phase that runs now (its clock,
 * what happens and the controls), its statements in a section of their own, and the notes beside
 * them. The clock is a timer for screen readers without a live region, so it does not speak every
 * second; a phase change is announced by a toast.
 */
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Button, Card } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { getMethod } from "~/lib/methods/catalogue";
import { clock, type LessonRun, leftOf, type RunAction } from "~/lib/lessonMode/run";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { LivePrompts } from "./LivePrompts";
import { PhaseBar } from "./PhaseBar";
import { LIME_BUTTON } from "./buttons";

export function RunNow({
  run,
  dispatch,
  onLast,
  aside,
}: {
  run: LessonRun;
  dispatch: (a: RunAction) => void;
  /** The last phase has no "next" button: focus moves to its heading. */
  onLast: () => void;
  /** Beside the phase: the notes. */
  aside: ReactNode;
}) {
  const m = useT().lessonMode;
  const locale = useLocale();
  const names = useMethodNames();
  const { showToast } = useToast();
  const phase = run.phases[run.current];
  if (!phase) return null;
  const left = leftOf(phase);
  const name = names.method(phase.methodId);
  const next = run.phases[run.current + 1];
  const go = (index: number) => {
    const to = run.phases[index];
    if (!to || index === run.current) return;
    dispatch({ type: "go", index });
    if (index === run.phases.length - 1) onLast();
    showToast({
      variant: "info",
      message: fmt(m.nextToast, { n: index + 1, name: names.method(to.methodId) }),
    });
  };
  return (
    <>
      <div className="mt-7">
        <PhaseBar run={run} go={go} />
      </div>
      <div className="mt-6 flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 grow-[999] basis-[560px] flex-col gap-5">
          <Card className="flex flex-col gap-5 rounded-[28px] p-[clamp(22px,3.2vw,40px)]">
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                {fmt(m.now, { n: run.current + 1, total: run.phases.length })}
              </p>
              <h2
                tabIndex={-1}
                data-focus-target
                className="font-display text-[1.6rem] font-semibold leading-tight tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-violet-600"
              >
                {name}
              </h2>
              {phase.note && <p className="text-slate-700">{phase.note}</p>}
            </div>
            <p
              role="timer"
              aria-label={left < 0 ? m.clockOver : m.clockLabel}
              className={cn(
                "text-[clamp(2.75rem,5.5vw,4rem)] font-semibold leading-none tracking-tight tabular-nums",
                left < 0 ? "text-amber-800" : "text-slate-900",
              )}
            >
              {clock(left)}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" variant="secondary" onClick={() => dispatch({ type: "pause" })}>
                {run.running ? m.pause : m.resume}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  dispatch({ type: "addMinutes", minutes: 2 });
                  showToast({ variant: "info", message: fmt(m.plusToast, { name }) });
                }}
              >
                {m.plus}
              </Button>
              {next && (
                <Button
                  type="button"
                  className={cn(
                    LIME_BUTTON,
                    "ml-auto h-auto min-h-14 px-6 py-2 text-left text-[17px]",
                  )}
                  onClick={() => go(run.current + 1)}
                >
                  {fmt(m.next, { name: names.method(next.methodId) })}
                  <ArrowRight className="size-5 shrink-0" aria-hidden />
                </Button>
              )}
            </div>
            <hr className="border-slate-200" />
            <div className="flex flex-col gap-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                {m.whatHappens}
              </h3>
              <p className="max-w-[62ch] text-[1.05rem] text-slate-800">
                {getMethod(phase.methodId)?.description[locale]}
              </p>
            </div>
          </Card>
          <LivePrompts run={run} dispatch={dispatch} phase={run.current} />
        </div>
        <aside className="flex min-w-0 max-w-full grow basis-80 flex-col gap-5">{aside}</aside>
      </div>
    </>
  );
}
