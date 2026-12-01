import { useId } from "react";
import type { DesignBalance as Balance } from "~/lib/courses/balance";
import { STRATEGIES } from "~/lib/methods/strategies";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";

/**
 * "Leerstrategieën in je ontwerp" (design routes, step 4): per learning strategy how many lessons
 * use it, and where the lessons take place. It only counts (`designBalance`); a strategy no lesson
 * uses yet reads "nog niet".
 */
export function DesignBalance({ balance }: { balance: Balance }) {
  const t = useT();
  const b = t.courseTools.balance;
  const locale = useLocale();
  const id = useId();
  const count = (n: number) => (n === 0 ? b.none : n === 1 ? b.one : fmt(b.lessons, { n }));
  return (
    <section
      aria-labelledby={id}
      className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 id={id} className="font-display text-lg font-semibold text-slate-900">
        {b.title}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{b.intro}</p>
      {balance.lessons === 0 ? (
        <p className="mt-3 text-sm text-slate-600">{b.empty}</p>
      ) : (
        <dl className="mt-4 grid gap-2 text-sm">
          {balance.strategies.map((s) => (
            <div key={s.id} className="flex items-center gap-3">
              <dt className="min-w-0 flex-1 text-slate-700">
                {STRATEGIES.find((x) => x.id === s.id)?.name[locale]}
              </dt>
              <dd
                className={cn(
                  "flex shrink-0 items-center gap-3",
                  s.lessons ? "font-semibold text-slate-900" : "text-slate-600",
                )}
              >
                <span aria-hidden className="h-1.5 w-12 rounded-full bg-slate-200 sm:w-16">
                  <span
                    className="block h-full rounded-full bg-violet-600"
                    style={{ width: `${Math.round((s.lessons / balance.lessons) * 100)}%` }}
                  />
                </span>
                <span className="w-16 text-right tabular-nums">{count(s.lessons)}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-4 border-t border-slate-200 pt-4 text-sm text-slate-600">
        <span className="font-semibold text-slate-800">{b.placesTitle}:</span>{" "}
        {fmt(b.places, {
          online: balance.places.online,
          onSite: balance.places["on-site"],
          unsaid: balance.places.unsaid,
        })}
      </p>
    </section>
  );
}
