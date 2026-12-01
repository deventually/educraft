import { Link } from "react-router";
import { ArrowRight, Layers, Send, type LucideIcon } from "lucide-react";
import { fmt } from "~/lib/i18n/format";
import type { Messages } from "~/lib/i18n/messages/nl";
import { useT } from "~/lib/i18n/useT";
import { outcomeLabel } from "~/lib/portfolio/format";
import { dossierHref, outcomeHref } from "~/lib/portfolio/tabs";
import type { TodayItem } from "~/lib/portfolio/today";
import type { Outcome } from "~/lib/portfolio/types";

type RouteMessages = Messages["portfolioRoute"];
/** Focus on the dark Vandaag block: lime shows on ink, evergreen does not. */
const onInk = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime";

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
      className="mt-8 flex flex-wrap items-center gap-6 rounded-[28px] bg-slate-900 p-[clamp(22px,3.4vw,40px)] text-slate-50 shadow-lg"
      aria-labelledby="today-title"
    >
      <div className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-3">
        <p className="text-xs font-semibold tracking-[0.08em] text-lime uppercase">
          {fmt(t.eyebrow, { n: first.minutes })}
        </p>
        <h2
          id="today-title"
          className="font-display text-[clamp(1.4rem,2.6vw,1.9rem)] leading-tight font-semibold tracking-tight text-balance"
        >
          {main.title}
        </h2>
        <p className="max-w-[54ch] text-[1.05rem] text-slate-200">{main.why}</p>
      </div>
      <div className="flex flex-col items-start gap-3">
        <Link
          to={todayHref(dossierId, first)}
          className={`inline-flex min-h-14 items-center gap-2 rounded-full bg-lime px-[26px] text-[17px] font-semibold text-lime-ink hover:bg-lime-deep ${onInk}`}
        >
          {main.cta}
          <ArrowRight className="size-5" aria-hidden />
        </Link>
        {rest.length > 0 && (
          <details className="group">
            <summary
              className={`cursor-pointer rounded text-sm font-semibold text-slate-200 underline underline-offset-[3px] hover:text-slate-50 ${onInk}`}
            >
              {t.others}
            </summary>
            <ul className="mt-3 space-y-2">
              {rest.slice(0, 2).map((item) => {
                const x = todayText(item, label(item), t.items);
                return (
                  <li
                    key={item.kind}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
                  >
                    <span>
                      {x.title}{" "}
                      <span className="text-slate-300">
                        · {fmt(t.minutes, { n: item.minutes })}
                      </span>
                    </span>
                    <Link
                      to={todayHref(dossierId, item)}
                      aria-label={`${x.cta}: ${x.title}`}
                      className={`rounded font-semibold text-lime underline underline-offset-2 ${onInk}`}
                    >
                      {x.cta}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </div>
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
  return (
    <div className="mt-10 grid gap-5 md:grid-cols-2">
      <Place
        id="pile-title"
        icon={Layers}
        title={t.pile.title}
        intro={t.pile.intro}
        to={`/portfolio/${encodeURIComponent(dossierId)}/evidence`}
        cta={t.pile.cta}
      >
        <span className="font-semibold tabular-nums">
          {evidence === 1 ? t.pile.countOne : fmt(t.pile.count, { n: evidence })}
        </span>
      </Place>
      <Place
        id="finish-card-title"
        icon={Send}
        title={t.finishCard.title}
        intro={t.finishCard.intro}
        to={dossierHref(dossierId, "finish")}
        cta={t.finishCard.cta}
      >
        {open === 0 ? (
          <span className="font-semibold">{t.finishCard.none}</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[13px] font-semibold text-amber-800">
            <span className="size-1.5 rounded-full bg-amber-800" aria-hidden />
            {open === 1 ? t.finishCard.openOne : fmt(t.finishCard.open, { n: open })}
          </span>
        )}
      </Place>
    </div>
  );
}

/** One place as a card: an icon tile, the title and why, a fact and a button-shaped link. */
function Place({
  id,
  icon: Icon,
  title,
  intro,
  to,
  cta,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  intro: string;
  to: string;
  cta: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="flex flex-col gap-3.5 rounded-[22px] border border-slate-200 bg-white p-[clamp(20px,3vw,32px)] shadow-sm"
      aria-labelledby={id}
    >
      <div className="flex items-start gap-3.5">
        <span
          className="grid size-[42px] shrink-0 place-items-center rounded-[13px] bg-slate-100 text-slate-900"
          aria-hidden
        >
          <Icon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id={id}
            className="font-display text-[1.13rem] font-semibold tracking-tight text-slate-900"
          >
            {title}
          </h2>
          <p className="text-slate-700">{intro}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-3 text-sm text-slate-900">
        {children}
        <Link
          to={to}
          className="ml-auto inline-flex min-h-9 items-center rounded-full border border-slate-300 bg-white px-3.5 font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
        >
          {cta}
        </Link>
      </div>
    </section>
  );
}
