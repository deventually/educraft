import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { fmt } from "~/lib/i18n/format";
import type { Messages } from "~/lib/i18n/messages/nl";
import { useT } from "~/lib/i18n/useT";
import { outcomeLabel } from "~/lib/portfolio/format";
import { dossierHref, outcomeHref } from "~/lib/portfolio/tabs";
import type { CriterionBlock, TodayItem } from "~/lib/portfolio/today";
import type { Outcome } from "~/lib/portfolio/types";

type RouteMessages = Messages["portfolioRoute"];
const linkClass = "font-medium text-violet-700 underline underline-offset-2";

/** Where a step of "Vandaag" is done. */
function todayHref(dossierId: string, item: TodayItem): string {
  switch (item.kind) {
    case "framework":
      return `/portfolio/${encodeURIComponent(dossierId)}/framework`;
    case "required":
      return `/portfolio/${encodeURIComponent(dossierId)}/evidence`;
    case "finish":
      return dossierHref(dossierId, "finish", "readiness");
    case "tick":
      return outcomeHref(dossierId, item.outcomeId, "overview", "status-title");
    case "read":
      return outcomeHref(dossierId, item.outcomeId, "overview", "coach-title");
    case "begin":
      return outcomeHref(dossierId, item.outcomeId, "overview");
    default:
      return outcomeHref(dossierId, item.outcomeId, "overview", "chapter-title");
  }
}

/** The title, the why and the button text of a step, in the reader's words. */
function todayText(item: TodayItem, outcome: string, t: RouteMessages["today"]["items"]) {
  const m = t[item.kind];
  const vars = {
    outcome,
    n: "n" in item ? item.n : 0,
    detail: "detail" in item ? item.detail : "",
  };
  const title = "n" in item && item.n === 1 && "titleOne" in m ? m.titleOne : m.title;
  return {
    title: fmt(title, vars),
    why: fmt(m.why, vars),
    cta: fmt(m.cta, vars),
  };
}

/**
 * "Vandaag" (BDB/BKE step 3): one next step and how long it takes, with two others under
 * "Liever iets anders doen?". It replaces the route, the milestones and the day plan as the
 * way in; those stay one fold away under More.
 */
export function TodayCard({
  dossierId,
  items,
  outcomes,
}: {
  dossierId: string;
  items: TodayItem[];
  outcomes: Outcome[];
}) {
  const t = useT().portfolioRoute.today;
  const label = (item: TodayItem) => {
    const o = "outcomeId" in item ? outcomes.find((x) => x.id === item.outcomeId) : undefined;
    return o ? outcomeLabel(o) : "";
  };
  const [first, ...rest] = items;
  if (!first) return null;
  const main = todayText(first, label(first), t.items);
  return (
    <section
      className="mt-6 rounded-2xl border border-violet-200 bg-violet-50 p-5"
      aria-labelledby="today-title"
    >
      <p className="text-sm font-medium text-violet-900">{fmt(t.eyebrow, { n: first.minutes })}</p>
      <h2 id="today-title" className="mt-1 font-display text-xl font-medium text-slate-900">
        {main.title}
      </h2>
      <p className="mt-1 text-sm text-slate-700">{main.why}</p>
      <Link
        to={todayHref(dossierId, first)}
        className="mt-3 inline-flex items-center gap-1 rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
      >
        {main.cta}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
      {rest.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-slate-800">
            {t.others}
          </summary>
          <ul className="mt-2 space-y-2">
            {rest.slice(0, 2).map((item) => {
              const x = todayText(item, label(item), t.items);
              return (
                <li key={item.kind} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-slate-800">
                    {x.title}{" "}
                    <span className="text-slate-600">· {fmt(t.minutes, { n: item.minutes })}</span>
                  </span>
                  <Link
                    to={todayHref(dossierId, item)}
                    aria-label={`${x.cta}: ${x.title}`}
                    className={linkClass}
                  >
                    {x.cta}
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}

const BLOCK_CLASS: Record<CriterionBlock, string> = {
  empty: "border border-slate-300 bg-white",
  started: "bg-violet-200",
  coach: "bg-violet-400",
  mine: "bg-emerald-600",
};

function Blocks({ blocks }: { blocks: CriterionBlock[] }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {blocks.map((b, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: one block per criterion, in order
        <span key={i} className={`h-2.5 w-6 rounded-sm ${BLOCK_CLASS[b]}`} />
      ))}
    </span>
  );
}

/** "2 leeg, 1 coach ziet het": the blocks in words, for whoever does not see them. */
function blocksText(blocks: CriterionBlock[], t: RouteMessages["outcomes"]["blocks"]) {
  return (["mine", "coach", "started", "empty"] as const)
    .map((b) => [b, blocks.filter((x) => x === b).length] as const)
    .filter(([, n]) => n > 0)
    .map(([b, n]) => `${n} ${t[b]}`)
    .join(", ");
}

/**
 * The learning outcomes, each one row that leads to its worksheet: how many criteria the teacher
 * marked shown, the words, and one block per criterion (empty, evidence or text, the coach sees
 * it, the teacher's own mark), with a legend and the same in words for a screen reader.
 */
export function OutcomeRows({
  dossierId,
  outcomes,
  blocks,
  words,
}: {
  dossierId: string;
  outcomes: Outcome[];
  blocks: Record<string, CriterionBlock[]>;
  words: Record<string, number>;
}) {
  const t = useT().portfolioRoute.outcomes;
  if (outcomes.length === 0) return null;
  return (
    <section className="mt-8" aria-labelledby="outcomes-title">
      <h2 id="outcomes-title" className="text-lg font-medium text-slate-900">
        {t.title}
      </h2>
      <ul className="mt-3 space-y-2">
        {outcomes.map((o) => {
          const b = blocks[o.id] ?? [];
          const shown = b.filter((x) => x === "mine").length;
          return (
            <li key={o.id}>
              <Link
                to={outcomeHref(dossierId, o.id, "overview")}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-violet-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900">{outcomeLabel(o)}</span>
                  <span className="block text-sm text-slate-700">
                    {fmt(t.status, { shown, total: b.length, words: words[o.id] ?? 0 })}
                    <span className="sr-only">. {blocksText(b, t.blocks)}</span>
                  </span>
                </span>
                <Blocks blocks={b} />
              </Link>
            </li>
          );
        })}
      </ul>
      <p
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600"
        aria-hidden
      >
        <span>{t.legend}</span>
        {(["empty", "started", "coach", "mine"] as const).map((b) => (
          <span key={b} className="inline-flex items-center gap-1">
            <span className={`inline-block h-2.5 w-4 rounded-sm ${BLOCK_CLASS[b]}`} />
            {t.blocks[b]}
          </span>
        ))}
      </p>
    </section>
  );
}

/** De stapel and Inleveren side by side: the two other places of the dossier. */
export function DossierPlaces({
  dossierId,
  evidence,
  open,
}: {
  dossierId: string;
  /** How many evidence items the dossier holds. */
  evidence: number;
  /** How many points of "Klaar om in te leveren?" are still open. */
  open: number;
}) {
  const t = useT().portfolioRoute;
  const card = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      <section className={card} aria-labelledby="pile-title">
        <h2 id="pile-title" className="font-medium text-slate-900">
          {t.pile.title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{t.pile.intro}</p>
        <p className="mt-2 text-sm text-slate-800">
          {evidence === 1 ? t.pile.countOne : fmt(t.pile.count, { n: evidence })}
        </p>
        <Link
          to={`/portfolio/${encodeURIComponent(dossierId)}/evidence`}
          className={`mt-2 inline-block text-sm ${linkClass}`}
        >
          {t.pile.cta}
        </Link>
      </section>
      <section className={card} aria-labelledby="finish-card-title">
        <h2 id="finish-card-title" className="font-medium text-slate-900">
          {t.finishCard.title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{t.finishCard.intro}</p>
        <p className="mt-2 text-sm text-slate-800">
          {open === 0
            ? t.finishCard.none
            : open === 1
              ? t.finishCard.openOne
              : fmt(t.finishCard.open, { n: open })}
        </p>
        <Link
          to={dossierHref(dossierId, "finish")}
          className={`mt-2 inline-block text-sm ${linkClass}`}
        >
          {t.finishCard.cta}
        </Link>
      </section>
    </div>
  );
}
