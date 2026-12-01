import { Link } from "react-router";
import { Check } from "lucide-react";
import { MILESTONES, type MilestoneId, type TrackData } from "~/lib/tracks";
import { fmt } from "~/lib/i18n/format";
import { loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { fmtDate } from "~/lib/portfolio/format";
import { cn } from "~/lib/utils";

/**
 * The route of a track: every milestone as a link, its stand in words ("Klaar", "Nu",
 * "Optioneel"), never by colour alone. The milestone on screen is `aria-current="page"`.
 */
export function MilestoneRoute({
  trackId,
  data,
  current,
  next,
  progress,
}: {
  trackId: string;
  data: TrackData;
  current: MilestoneId;
  next: MilestoneId | null;
  progress: { resolved: number; total: number };
}) {
  const t = useT();
  const m = t.tracks;
  const locale = useLocale();
  const statusLabel = {
    done: m.milestone.statusDone,
    skipped: m.milestone.statusSkipped,
  };
  const sub = (id: MilestoneId, optional: boolean) => {
    const status = data.status[id] ?? "open";
    const due = data.deadlines[id];
    const word =
      status !== "open"
        ? statusLabel[status]
        : id === next
          ? m.milestone.now
          : optional
            ? m.milestone.optional
            : m.milestone.statusOpen;
    return due && status !== "skipped"
      ? `${word} · ${fmt(m.dueOn, { date: fmtDate(due, locale) })}`
      : word;
  };
  return (
    <nav
      aria-label={m.route}
      className="rounded-[22px] border border-slate-200 bg-white p-3 shadow-sm"
    >
      <div className="flex flex-col gap-2 px-3 pb-3 pt-2">
        <p className="text-sm font-semibold text-slate-900">{fmt(m.progress, progress)}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden>
          <div
            className="h-full rounded-full bg-violet-600"
            style={{ width: `${Math.round((progress.resolved / progress.total) * 100)}%` }}
          />
        </div>
      </div>
      <ol>
        {MILESTONES.map((x, i) => {
          const status = data.status[x.id] ?? "open";
          const resolved = status !== "open";
          const isCurrent = x.id === current;
          return (
            <li key={x.id} className="relative">
              <Link
                to={`/tracks/${trackId}?tab=${x.id}`}
                aria-current={isCurrent ? "page" : undefined}
                preventScrollReset
                className={cn(
                  "flex items-start gap-3 rounded-2xl px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600",
                  isCurrent ? "bg-lime-soft ring-1 ring-inset ring-slate-400" : "hover:bg-slate-50",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "relative z-10 grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                    resolved
                      ? "border-violet-600 bg-violet-600 text-white"
                      : x.id === next
                        ? "border-lime-deep bg-lime text-lime-ink"
                        : "border-slate-400 bg-white text-slate-700",
                  )}
                >
                  {resolved ? <Check className="size-4" /> : i + 1}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium text-slate-900">{loc(x.name, locale)}</span>
                  <span className="sr-only">: </span>
                  <span className="text-sm text-slate-600">{sub(x.id, Boolean(x.optional))}</span>
                </span>
              </Link>
              {i < MILESTONES.length - 1 && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute -bottom-2.5 left-[25px] top-[38px] w-0.5 bg-slate-300"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
