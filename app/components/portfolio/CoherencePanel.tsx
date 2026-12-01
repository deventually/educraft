import { Link, useFetcher } from "react-router";
import { Button } from "~/components/ui";
import { useActionToast } from "~/components/Toast";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { outcomeLabel } from "~/lib/portfolio/format";
import { outcomeHref } from "~/lib/portfolio/tabs";
import type { Outcome } from "~/lib/portfolio/types";
import type { CoherenceFinding } from "~/lib/portfolio/coherence";

type Result =
  | { ok: true; findings: CoherenceFinding[]; dropped: number }
  | { ok: false; error: string };

const linkClass = "font-medium text-violet-700 underline underline-offset-2";

/**
 * De rode draad (BDB/BKE step 7), in Inleveren: one button that reads all chapters side by
 * side, and what it found in the chapters' own words, each with a way to its chapter. Advice
 * only; the toast says how much was found, the list stays until the next search.
 */
export function CoherencePanel({
  dossierId,
  outcomes,
  ready,
}: {
  dossierId: string;
  outcomes: Outcome[];
  /** At least two chapters with text. */
  ready: boolean;
}) {
  const t = useT().portfolioCoherence;
  const fetcher = useFetcher<Result>();
  const busy = fetcher.state !== "idle";
  const result = fetcher.data;
  useActionToast(result, (r) => {
    if (!r.ok) return { variant: "error", message: r.error };
    const n = r.findings.length;
    if (n === 0) return { variant: "success", message: t.none };
    return { variant: "success", message: n === 1 ? t.foundOne : fmt(t.found, { n }) };
  });
  const byId = new Map(outcomes.map((o) => [o.id, o]));
  const label = (id: string) => {
    const o = byId.get(id);
    return o ? outcomeLabel(o) : "";
  };
  const done = result?.ok ? result : undefined;
  return (
    <section className="mt-8" aria-labelledby="coherence-title">
      <h2 id="coherence-title" className="text-lg font-medium text-slate-900">
        {t.title}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-slate-600">{t.intro}</p>
      <fetcher.Form
        method="post"
        action={`/portfolio/${dossierId}/coherence`}
        className="mt-3"
        // Busy, the button stays focusable (aria-disabled) so focus never drops to the page.
        onSubmit={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <Button
          type="submit"
          variant="secondary"
          disabled={!ready}
          aria-disabled={busy || undefined}
        >
          {busy ? t.pending : done ? t.rerun : t.run}
        </Button>
      </fetcher.Form>
      {!ready && <p className="mt-2 text-sm text-slate-600">{t.errors.notReady}</p>}
      {done && done.findings.length === 0 && (
        <p className="mt-3 text-sm text-slate-800">{t.none}</p>
      )}
      {done && done.findings.length > 0 && (
        <ul aria-label={t.listLabel} className="mt-4 space-y-3">
          {done.findings.map((f) => (
            <li
              // Findings have no id; the list is replaced whole on every search.
              key={`${f.kind}-${f.title}-${f.explain}`}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                {t.kinds[f.kind]}
              </p>
              <h3 className="mt-1 font-medium text-slate-900">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-800">{f.explain}</p>
              {f.quotes.map((q) => (
                <figure key={`${q.outcomeId}-${q.text}`} className="mt-2 text-sm">
                  <figcaption className="text-slate-600">
                    {fmt(t.inChapter, { outcome: label(q.outcomeId) })}
                  </figcaption>
                  <blockquote className="border-l-4 border-slate-200 pl-3 text-slate-800">
                    {q.text}
                  </blockquote>
                </figure>
              ))}
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {[...new Set(f.quotes.map((q) => q.outcomeId))].map((id) => (
                  <Link
                    key={id}
                    to={outcomeHref(dossierId, id, "overview")}
                    className={`inline-block py-0.5 ${linkClass}`}
                  >
                    {fmt(t.open, { outcome: label(id) })}
                  </Link>
                ))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {done && done.dropped > 0 && (
        <p className="mt-2 text-xs text-slate-600">
          {done.dropped === 1 ? t.droppedOne : fmt(t.dropped, { n: done.dropped })}
        </p>
      )}
    </section>
  );
}
