import { useId } from "react";
import type { DesignBalance as Balance } from "~/lib/courses/balance";
import { STRATEGIES } from "~/lib/methods/strategies";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";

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
    <section aria-labelledby={id} className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 id={id} className="text-lg font-medium text-slate-900">
        {b.title}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{b.intro}</p>
      {balance.lessons === 0 ? (
        <p className="mt-3 text-sm text-slate-600">{b.empty}</p>
      ) : (
        <dl className="mt-3 grid gap-1 text-sm">
          {balance.strategies.map((s) => (
            <div key={s.id} className="flex justify-between gap-3">
              <dt className="text-slate-700">
                {STRATEGIES.find((x) => x.id === s.id)?.name[locale]}
              </dt>
              <dd className={s.lessons ? "font-medium text-slate-900" : "text-slate-500"}>
                {count(s.lessons)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-3 text-sm text-slate-600">
        <span className="font-medium text-slate-800">{b.placesTitle}:</span>{" "}
        {fmt(b.places, {
          online: balance.places.online,
          onSite: balance.places["on-site"],
          unsaid: balance.places.unsaid,
        })}
      </p>
    </section>
  );
}
