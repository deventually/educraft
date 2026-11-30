/**
 * The phase that runs now: its clock, what happens, and the controls. The clock is a timer for
 * screen readers without a live region, so it does not speak every second; a phase change is
 * announced by a toast.
 */
import { Button, Card } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { getMethod } from "~/lib/methods/catalogue";
import { clock, type LessonRun, leftOf, type RunAction } from "~/lib/lessonMode/run";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { LivePrompts } from "./LivePrompts";

export function RunNow({
  run,
  dispatch,
  onLast,
}: {
  run: LessonRun;
  dispatch: (a: RunAction) => void;
  /** The last phase has no "next" button: focus moves to its heading. */
  onLast: () => void;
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
    <div className="grid min-w-0 gap-4">
      <nav aria-label={m.phases}>
        <ol className="flex gap-1.5 overflow-x-auto pb-1">
          {run.phases.map((p, i) => (
            <li key={p.methodId} className="min-w-28 flex-1">
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === run.current ? "step" : undefined}
                className={cn(
                  "w-full rounded-lg border px-2.5 py-1.5 text-left text-xs focus-visible:outline-2 focus-visible:outline-violet-500",
                  i === run.current
                    ? "border-violet-400 bg-violet-50 text-violet-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                <span className="block truncate font-medium">{names.method(p.methodId)}</span>
                <span className="text-slate-600">{fmt(m.minutes, { n: p.plan })}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <Card className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          {fmt(m.now, { n: run.current + 1, total: run.phases.length })}
        </p>
        <h2
          tabIndex={-1}
          data-focus-target
          className="mt-1 font-display text-xl text-slate-900 focus-visible:outline-2 focus-visible:outline-violet-500"
        >
          {name}
        </h2>
        {phase.note && <p className="text-sm text-slate-700">{phase.note}</p>}
        <p
          role="timer"
          aria-label={left < 0 ? m.clockOver : m.clockLabel}
          className={cn(
            "mt-2 font-display text-6xl tabular-nums sm:text-7xl",
            left < 0 ? "text-amber-700" : "text-slate-900",
          )}
        >
          {clock(left)}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => dispatch({ type: "pause" })}
          >
            {run.running ? m.pause : m.resume}
          </Button>
          <Button
            type="button"
            size="sm"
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
              size="sm"
              className="h-auto min-h-8 py-1 text-left"
              onClick={() => go(run.current + 1)}
            >
              {fmt(m.next, { name: names.method(next.methodId) })}
            </Button>
          )}
        </div>
        <h3 className="mt-4 text-sm font-medium text-slate-800">{m.whatHappens}</h3>
        <p className="text-sm text-slate-700">{getMethod(phase.methodId)?.description[locale]}</p>
        <h3 className="mt-4 mb-2 text-sm font-medium text-slate-800">{m.live.heading}</h3>
        <LivePrompts run={run} dispatch={dispatch} phase={run.current} />
      </Card>
    </div>
  );
}
