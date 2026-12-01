import { Form, Link } from "react-router";
import { ChevronDown } from "lucide-react";
import { Button } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { fmtDate, outcomeLabel } from "~/lib/portfolio/format";
import type { DayPlan as Plan } from "~/lib/portfolio/plan";
import { startHref } from "~/lib/portfolio/start";
import { dossierHref } from "~/lib/portfolio/tabs";
import type { DossierData, Framework } from "~/lib/portfolio/types";
import { DayPlan } from "./DayPlan";
import { PartExport } from "./DossierExport";

const linkClass = "font-medium text-violet-700 underline underline-offset-2";

/**
 * "Meer" (BDB/BKE step 3): everything a teacher rarely needs, one fold away instead of on the
 * dossier's first screen. Hidden, not removed: the framework and the start, the planning with
 * the day plan, how the coach is used, Grill me over the whole dossier, quotes from feedback,
 * one learning outcome as its own document, and the guide.
 */
export function DossierMore({
  dossierId,
  framework,
  coachMode,
  plan,
  today,
  partOpenSpots,
  ai,
}: {
  dossierId: string;
  framework: Framework;
  coachMode: DossierData["coachMode"];
  plan: Plan;
  today: string;
  partOpenSpots: Record<string, number>;
  /** The form asks for the AI disclosure and AI was used: every part includes it. */
  ai: boolean;
}) {
  const t = useT();
  const tm = t.portfolioRoute.more;
  const locale = useLocale();
  const base = `/portfolio/${encodeURIComponent(dossierId)}`;
  const item = "rounded-[14px] bg-slate-50 p-4";
  return (
    <details className="group mt-10 rounded-[22px] border border-slate-200 bg-white shadow-sm">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-[22px] px-[22px] py-4 font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{tm.summary}</span>
        <ChevronDown
          className="size-5 shrink-0 text-slate-500 group-open:rotate-180 motion-safe:transition-transform"
          aria-hidden
        />
      </summary>
      <ul className="space-y-3 px-[22px] pb-[22px] text-sm">
        <li className={item}>
          <h3 className="font-medium text-slate-900">{tm.framework}</h3>
          <p className="text-slate-700">
            {framework.confirmedAt
              ? fmt(
                  framework.provisional
                    ? t.portfolio.frameworkProvisional
                    : t.portfolio.frameworkConfirmed,
                  { date: fmtDate(framework.confirmedAt, locale) },
                )
              : t.portfolio.frameworkNotConfirmed}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4">
            <Link to={`${base}/framework`} className={linkClass}>
              {t.portfolio.frameworkLink}
            </Link>
            <Link to={startHref(dossierId, "track")} className={linkClass}>
              {t.portfolioStart.open}
            </Link>
          </p>
        </li>
        <li className={item}>
          <h3 className="font-medium text-slate-900">{tm.planning}</h3>
          <DayPlan
            dossierId={dossierId}
            plan={plan}
            outcomes={framework.outcomes}
            today={today}
            className="mt-2"
          />
        </li>
        <li className={item}>
          <Form method="post">
            <input type="hidden" name="intent" value="coachMode" />
            <fieldset>
              <legend className="font-medium text-slate-900">{t.portfolio.mode.legend}</legend>
              <div className="mt-2 space-y-1">
                {(["coach", "draft"] as const).map((mode) => (
                  <label key={mode} className="flex items-center gap-2 text-slate-700">
                    <input
                      type="radio"
                      name="mode"
                      value={mode}
                      defaultChecked={coachMode === mode}
                    />
                    {t.portfolio.mode[mode]}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" variant="secondary" size="sm" className="mt-2">
              {t.portfolio.mode.save}
            </Button>
          </Form>
        </li>
        <li className={item}>
          <h3 className="font-medium text-slate-900">{tm.write}</h3>
          <p className="text-slate-700">{tm.writeIntro}</p>
          <p className="mt-1 flex flex-wrap gap-x-4">
            <Link to={dossierHref(dossierId, "write")} className={linkClass}>
              {tm.grill}
            </Link>
            <Link to={`${base}/quotes`} className={linkClass}>
              {t.portfolioQuotes.title}
            </Link>
          </p>
        </li>
        {framework.outcomes.length > 0 && (
          <li className={item}>
            <h3 className="font-medium text-slate-900">{tm.parts}</h3>
            <p className="text-slate-700">{tm.partsIntro}</p>
            <ul className="mt-1 space-y-1">
              {framework.outcomes.map((o) => (
                <li key={o.id}>
                  <span className="font-medium text-slate-800">{outcomeLabel(o)}</span>
                  <PartExport
                    dossierId={dossierId}
                    outcomeId={o.id}
                    label={outcomeLabel(o)}
                    open={partOpenSpots[o.id] ?? 0}
                    ai={ai}
                  />
                </li>
              ))}
            </ul>
          </li>
        )}
        <li className={item}>
          <Link to="/help/bdb-bke" className={linkClass}>
            {tm.guide}
          </Link>
        </li>
      </ul>
    </details>
  );
}
