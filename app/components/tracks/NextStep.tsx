import { useId } from "react";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { MILESTONES, type MilestoneId } from "~/lib/tracks";
import { fmt } from "~/lib/i18n/format";
import { loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { fmtDate } from "~/lib/portfolio/format";

/**
 * The top of a track: the next step with its hand-in date and the way to its first tool, or,
 * with every milestone resolved, the way to closing. Not shown on a closed track. Named by its
 * eyebrow and heading together, so it never shares a name with the milestone panel below.
 */
export function NextStep({
  trackId,
  next,
}: {
  trackId: string;
  next: { milestone: MilestoneId; due: string | null } | null;
}) {
  const t = useT();
  const m = t.tracks;
  const locale = useLocale();
  const eyebrowId = useId();
  const headingId = useId();
  const def = next && MILESTONES.find((x) => x.id === next.milestone);
  const closing = MILESTONES.find((x) => x.closes);
  const tool = def?.tools?.[0];
  const target = def ?? closing;
  const href = tool
    ? `/tools/${tool.slug}?track=${encodeURIComponent(trackId)}&milestone=${def?.id}`
    : `/tracks/${trackId}?tab=${target?.id}`;
  const cta = tool
    ? loc(tool.label, locale)
    : fmt(m.milestone.cta, { milestone: target ? loc(target.name, locale) : "" });
  return (
    <section
      aria-labelledby={`${eyebrowId} ${headingId}`}
      className="flex flex-wrap items-center gap-x-6 gap-y-5 rounded-[22px] bg-slate-900 p-6 text-white sm:p-8"
    >
      <div className="flex min-w-[min(100%,20rem)] flex-1 flex-col gap-2">
        <p id={eyebrowId} className="text-xs font-semibold uppercase tracking-[0.08em] text-lime">
          {next?.due
            ? `${m.milestone.nextLabel} · ${fmt(m.dueOn, { date: fmtDate(next.due, locale) })}`
            : m.milestone.nextLabel}
        </p>
        <h2
          id={headingId}
          className="font-display text-[clamp(1.35rem,2.4vw,1.75rem)] font-semibold tracking-tight"
        >
          {def ? loc(def.name, locale) : m.close.heading}
        </h2>
        <p className="max-w-[56ch] text-white/85">
          {def ? loc(def.intro, locale) : m.milestone.allDone}
        </p>
      </div>
      <Link
        to={href}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-lime px-5 font-semibold text-lime-ink hover:bg-lime-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
      >
        {cta}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
