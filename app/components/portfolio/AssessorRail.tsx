import { Form, Link, useFetcher } from "react-router";
import { AiCallField } from "~/components/AiLeaveGuard";
import { useActionToast } from "~/components/Toast";
import { Button } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { fmtDate } from "~/lib/portfolio/format";
import type { CriterionThread } from "~/lib/portfolio/thread";
import type { Criterion, Verdict } from "~/lib/portfolio/types";
import { cn } from "~/lib/utils";

/** A dot per knot of the thread: filled when done, amber when partly, hollow when open. */
const DOT = {
  done: "border-emerald-600 bg-emerald-600",
  half: "border-amber-600 bg-amber-100",
  open: "border-slate-500 bg-white",
};

const VERDICT_DOT: Record<Verdict, keyof typeof DOT> = {
  shown: "done",
  partial: "half",
  missing: "open",
};

/**
 * Beside the chapter on the worksheet: every criterion of the learning outcome as an assessor
 * reads it. Per criterion the thread (evidence, in the text, the coach's verdict), the coach's
 * advice under it, and the teacher's own tick, which saves itself. The coach advises; only the
 * tick says shown.
 */
export function AssessorRail({
  dossierId,
  outcomeId,
  criteria,
  threads,
  confirmed,
  hasChapter,
  stored,
  proofread = false,
  evidenceHref,
}: {
  dossierId: string;
  outcomeId: string;
  criteria: Criterion[];
  threads: CriterionThread[];
  confirmed: boolean;
  hasChapter: boolean;
  /** The coach's latest reading of this chapter. */
  stored?: { at: number; modelName: string; overall: string; provisional?: true };
  /** True once the chapter was proofread: the button then says "again". */
  proofread?: boolean;
  evidenceHref: string;
}) {
  const t = useT();
  const tw = t.portfolioWorksheet;
  const tc = t.portfolio.coach;
  const locale = useLocale();
  const byId = new Map(threads.map((th) => [th.criterionId, th]));
  const done = threads.filter((th) => th.shown).length;

  return (
    <section
      aria-labelledby="assessor-title"
      className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4"
    >
      <h2
        id="assessor-title"
        className="text-xs font-semibold uppercase tracking-wide text-amber-800"
      >
        {tw.title}
      </h2>
      <p className="mt-1 text-lg font-medium text-slate-900">
        {fmt(tw.count, { done, total: criteria.length })}
      </p>
      <p className="mt-1 text-sm text-slate-600">{tw.intro}</p>

      <div id="coach-title" className="mt-3 scroll-mt-4">
        {!confirmed && (
          <p className="text-sm text-slate-700">
            {tc.needsConfirm}{" "}
            <Link
              to={`/portfolio/${dossierId}/framework`}
              className="font-medium text-violet-700 underline underline-offset-2"
            >
              {t.portfolio.frameworkLink}
            </Link>
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {confirmed && (
            <Form method="post">
              <input type="hidden" name="intent" value="review" />
              <AiCallField />
              <input type="hidden" name="outcomeId" value={outcomeId} />
              <Button type="submit" disabled={!hasChapter}>
                {stored ? tw.rerun : tw.run}
              </Button>
            </Form>
          )}
          <Form method="post">
            <input type="hidden" name="intent" value="proofread" />
            <AiCallField />
            <input type="hidden" name="outcomeId" value={outcomeId} />
            <Button type="submit" variant="secondary" disabled={!hasChapter}>
              {proofread ? t.portfolio.proofread.rerun : t.portfolio.proofread.run}
            </Button>
          </Form>
        </div>
        {!hasChapter && <p className="mt-1 text-sm text-slate-600">{tc.needsChapter}</p>}
        {stored && (
          <p className="mt-2 text-sm text-slate-600">
            {fmt(tc.reviewedAt, { date: fmtDate(stored.at, locale), model: stored.modelName })}
            {stored.provisional && (
              <>
                {" "}
                <strong className="font-medium text-amber-900">{tc.reviewedProvisional}</strong>
              </>
            )}
          </p>
        )}
        {stored?.overall && <p className="mt-2 text-sm text-slate-900">{stored.overall}</p>}
      </div>

      <ol aria-label={tw.criteria} id="status-title" className="mt-4 scroll-mt-4 space-y-3">
        {criteria.map((c, i) => {
          const thread = byId.get(c.id);
          return thread ? (
            <CriterionCard
              key={c.id}
              n={i + 1}
              criterion={c}
              thread={thread}
              outcomeId={outcomeId}
              evidenceHref={evidenceHref}
            />
          ) : null;
        })}
      </ol>
    </section>
  );
}

function Knot({ label, state, dot }: { label: string; state: string; dot: keyof typeof DOT }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 font-medium text-slate-700">
        <span aria-hidden className={cn("inline-block size-2.5 rounded-full border-2", DOT[dot])} />
        {label}
      </dt>
      <dd className="mt-0.5 text-slate-600">{state}</dd>
    </div>
  );
}

function CriterionCard({
  n,
  criterion: c,
  thread,
  outcomeId,
  evidenceHref,
}: {
  n: number;
  criterion: Criterion;
  thread: CriterionThread;
  outcomeId: string;
  evidenceHref: string;
}) {
  const t = useT();
  const tw = t.portfolioWorksheet;
  const tc = t.portfolio.coach;
  const r = thread.review;
  const suffix = fmt(tw.forCriterion, { n });
  const count = thread.evidence.length;

  const show = (quote: string) => {
    const text = document.getElementById(`chapter-${outcomeId}`);
    if (!(text instanceof HTMLTextAreaElement)) return;
    const at = text.value.indexOf(quote);
    text.focus();
    if (at >= 0) text.setSelectionRange(at, at + quote.length);
  };

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-medium text-slate-900">
        {n}. {c.text}
      </h3>
      {c.strongLevel && (
        <p className="mt-1 text-xs text-slate-600">
          {fmt(t.portfolio.outcome.strongLevel, { text: c.strongLevel })}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <Knot
          label={tw.evidence}
          dot={count ? "done" : "open"}
          state={
            count === 0
              ? tw.evidenceNone
              : count === 1
                ? tw.evidenceOne
                : fmt(tw.evidenceMany, { n: count })
          }
        />
        <Knot
          label={tw.inText}
          dot={thread.inText === "yes" ? "done" : "open"}
          state={tw.inTextState[thread.inText]}
        />
        <Knot
          label={tw.coach}
          dot={r ? VERDICT_DOT[r.verdict] : "open"}
          state={r ? tc.verdict[r.verdict] : tw.coachNone}
        />
      </dl>

      {r && (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm text-slate-800">
          {thread.quote && (
            <figure>
              <figcaption className="text-xs font-medium text-slate-600">{tc.quote}</figcaption>
              <blockquote className="mt-1 border-l-4 border-violet-200 pl-3 italic">
                {thread.quote}
              </blockquote>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-2"
                aria-label={`${tw.show}${suffix}`}
                onClick={() => show(thread.quote ?? "")}
              >
                {tw.show}
              </Button>
            </figure>
          )}
          {r.quoteUnverified && <p className="text-slate-700">{tc.quoteUnverified}</p>}
          {r.gap && (
            <div>
              <h4 className="text-xs font-medium text-slate-600">{tc.gap}</h4>
              <p>{r.gap}</p>
            </div>
          )}
          <AdviceList
            title={r.verdict === "shown" ? tw.strongTitle : tc.strengthen}
            items={r.strengthen}
          />
          <AdviceList title={tc.evidenceNeeded} items={r.evidenceNeeded} />
        </div>
      )}

      {count === 0 && (
        <Link
          to={evidenceHref}
          aria-label={`${tw.addEvidence}${fmt(tw.addEvidenceFor, { n })}`}
          className="mt-3 inline-block text-sm font-medium text-violet-700 underline underline-offset-2"
        >
          {tw.addEvidence}
        </Link>
      )}
      <ShownTick criterionId={c.id} shown={thread.shown} label={tw.mine} suffix={suffix} />
    </li>
  );
}

function AdviceList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="text-xs font-medium text-slate-600">{title}</h4>
      <ul className="list-disc pl-5">
        {items.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  );
}

/** The teacher's own mark: one tick that saves itself, reported by the toast. */
function ShownTick({
  criterionId,
  shown,
  label,
  suffix,
}: {
  criterionId: string;
  shown: boolean;
  label: string;
  suffix: string;
}) {
  const t = useT();
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  useActionToast(fetcher.data, (d) =>
    d.ok
      ? { variant: "success", message: t.portfolio.toastSaved }
      : { variant: "error", message: d.error ?? t.error.generic },
  );
  // While the save runs, show the tick as sent; afterwards the saved status decides.
  const checked = fetcher.formData ? fetcher.formData.get("status") === "shown" : shown;
  const id = `status-${criterionId}`;
  return (
    <div className="mt-3 flex items-center gap-2">
      <input
        id={id}
        type="checkbox"
        className="size-4 accent-violet-600"
        checked={checked}
        aria-label={`${label}${suffix}`}
        onChange={(e) =>
          fetcher.submit(
            {
              intent: "setStatus",
              criterionId,
              status: e.target.checked ? "shown" : "not-started",
            },
            { method: "post" },
          )
        }
      />
      <label htmlFor={id} className="text-sm font-medium text-slate-900">
        {label}
      </label>
    </div>
  );
}
