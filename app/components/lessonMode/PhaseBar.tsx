/**
 * The phases of the lesson as one bar across the page: each phase as wide as its minutes, with
 * how far it has run. The current phase is `aria-current="step"` and in brighter, bolder text,
 * so "now" never rests on colour alone; the fill is decoration.
 */
import { useMethodNames } from "~/components/courses/useMethodNames";
import { type LessonRun, leftOf } from "~/lib/lessonMode/run";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";

/** How much of a phase has run, in percent: done is full, to come is empty. */
function filled(run: LessonRun, index: number): number {
  if (index < run.current) return 100;
  const phase = run.phases[index];
  if (index > run.current || !phase) return 0;
  const total = phase.plan * 60;
  return total
    ? Math.max(4, Math.min(100, Math.round(((total - leftOf(phase)) / total) * 100)))
    : 0;
}

export function PhaseBar({ run, go }: { run: LessonRun; go: (index: number) => void }) {
  const m = useT().lessonMode;
  const names = useMethodNames();
  return (
    <nav aria-label={m.phases}>
      <ol className="flex gap-1 overflow-x-auto pb-0.5">
        {run.phases.map((p, i) => (
          <li key={p.methodId} className="min-w-24" style={{ flex: `${p.plan || 1} 1 0` }}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-current={i === run.current ? "step" : undefined}
              className={cn(
                "flex w-full flex-col gap-2 rounded-md pb-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600",
                i === run.current ? "text-slate-900" : "text-slate-600 hover:text-slate-800",
              )}
            >
              <span aria-hidden className="h-2 overflow-hidden rounded-full bg-slate-300">
                <span
                  className="block h-full rounded-full bg-lime motion-safe:transition-[width]"
                  style={{ width: `${filled(run, i)}%` }}
                />
              </span>
              <span
                className={cn(
                  "truncate text-[13px] leading-tight",
                  i === run.current ? "font-bold" : "font-semibold",
                )}
              >
                {names.method(p.methodId)}
              </span>
              <span className="text-xs tabular-nums">{fmt(m.minutes, { n: p.plan })}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
