import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { fmt } from "~/lib/i18n/format";
import type { Messages } from "~/lib/i18n/messages/nl";
import { useT } from "~/lib/i18n/useT";
import { outcomeHref } from "~/lib/portfolio/tabs";
import type { CriterionBlock } from "~/lib/portfolio/today";
import type { Outcome } from "~/lib/portfolio/types";
import { cn } from "~/lib/utils";

type OutcomeMessages = Messages["portfolioRoute"]["outcomes"];

/**
 * One block per criterion, told apart by more than colour (WCAG 1.4.1): empty is only an edge,
 * "evidence or text" is striped, "the coach sees it" a solid lime, the teacher's own mark solid
 * evergreen. Every edge and fill meets 3:1 on the card (tests/dossier-helder.test.ts).
 */
const BLOCK_CLASS: Record<CriterionBlock, string> = {
  empty: "border-[1.5px] border-slate-400",
  started:
    "border-[1.5px] border-slate-400 bg-[repeating-linear-gradient(135deg,var(--color-lime-deep)_0_3px,transparent_3px_6px)]",
  coach: "border-[1.5px] border-slate-900 bg-lime-deep",
  mine: "bg-violet-600",
};

function Blocks({ blocks }: { blocks: CriterionBlock[] }) {
  return (
    <span className="flex flex-wrap gap-1" aria-hidden>
      {blocks.map((b, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: one block per criterion, in order
        <span key={i} className={cn("h-3.5 w-[30px] rounded-[5px]", BLOCK_CLASS[b])} />
      ))}
    </span>
  );
}

/** "2 leeg, 1 coach ziet het": the blocks in words, for whoever does not see them. */
function blocksText(blocks: CriterionBlock[], t: OutcomeMessages["blocks"]) {
  return (["mine", "coach", "started", "empty"] as const)
    .map((b) => [b, blocks.filter((x) => x === b).length] as const)
    .filter(([, n]) => n > 0)
    .map(([b, n]) => `${n} ${t[b]}`)
    .join(", ");
}

/**
 * The learning outcomes, one card with a row per outcome that leads to its worksheet: its code,
 * how many criteria the teacher marked shown, the words, and one block per criterion, with a
 * legend and the same in words for a screen reader. The outcome of today's step is marked
 * "Vandaag" in words; the lime only repeats it.
 */
export function OutcomeRows({
  dossierId,
  outcomes,
  blocks,
  words,
  today,
}: {
  dossierId: string;
  outcomes: Outcome[];
  blocks: Record<string, CriterionBlock[]>;
  words: Record<string, number>;
  /** The outcome today's step belongs to, if any. */
  today?: string;
}) {
  const t = useT().portfolioRoute.outcomes;
  if (outcomes.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby="outcomes-title">
      <h2
        id="outcomes-title"
        className="font-display text-[1.4rem] font-semibold tracking-tight text-slate-900"
      >
        {t.title}
      </h2>
      <ul className="mt-3.5 divide-y divide-slate-200 overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm">
        {outcomes.map((o) => {
          const b = blocks[o.id] ?? [];
          const shown = b.filter((x) => x === "mine").length;
          const now = o.id === today;
          return (
            <li key={o.id}>
              <Link
                to={outcomeHref(dossierId, o.id, "overview")}
                className={cn(
                  "group flex items-start gap-3.5 px-4 py-4 text-slate-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-600 sm:items-center sm:gap-5 sm:px-[22px] sm:py-[18px]",
                  now ? "bg-lime-soft" : "hover:bg-slate-50",
                )}
              >
                {o.code && (
                  <span
                    className={cn(
                      "grid h-7 min-w-[42px] shrink-0 place-items-center rounded-[9px] px-1.5 text-xs font-bold tracking-wide",
                      now ? "bg-lime text-lime-ink" : "bg-slate-900 text-slate-50",
                    )}
                  >
                    {o.code}
                  </span>
                )}{" "}
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="min-w-[min(100%,220px)] flex-1">
                    <span className="block text-[1.05rem] font-semibold group-hover:underline group-hover:underline-offset-[3px]">
                      {o.title}{" "}
                      {now && (
                        <span className="ml-1.5 inline-flex rounded-full bg-lime px-2.5 py-0.5 align-[2px] text-xs font-semibold text-lime-ink">
                          {t.today}
                        </span>
                      )}
                    </span>
                    <span className="block text-sm text-slate-600 tabular-nums">
                      {fmt(t.status, { shown, total: b.length, words: words[o.id] ?? 0 })}
                      <span className="sr-only">. {blocksText(b, t.blocks)}</span>
                    </span>
                  </span>
                  <Blocks blocks={b} />
                </span>
                {/* The arrow stays on the line of the text, also on a narrow screen. */}
                <ArrowRight className="mt-1 size-4 shrink-0 text-slate-500 sm:mt-0" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
      <p
        className="mt-3.5 flex flex-wrap items-center gap-x-[18px] gap-y-2 text-[13px] text-slate-600"
        aria-hidden
      >
        <span className="font-semibold text-slate-700">{t.legend}</span>
        {(["empty", "started", "coach", "mine"] as const).map((b) => (
          <span key={b} className="inline-flex items-center gap-[7px]">
            <span className={cn("inline-block h-3.5 w-[30px] rounded-[5px]", BLOCK_CLASS[b])} />
            {t.blocks[b]}
          </span>
        ))}
      </p>
    </section>
  );
}
