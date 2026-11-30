import { useId, useState } from "react";
import { Copy } from "lucide-react";
import { useToast } from "~/components/Toast";
import { Button, Label } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { outcomeLabel } from "~/lib/portfolio/format";
import type { PileNeed, pileSorted } from "~/lib/portfolio/pile";
import type { Outcome } from "~/lib/portfolio/types";

type OutcomeView = Pick<Outcome, "id" | "code" | "title"> & {
  criteria: { id: string; text: string }[];
};

/** A request for feedback, ready to copy: one point per criterion of the form. No AI. */
function Request({ outcome }: { outcome: OutcomeView }) {
  const t = useT().portfolioBatch.pile;
  const id = useId();
  const label = outcomeLabel(outcome);
  const criteria = outcome.criteria.map((c, i) => `${i + 1}. ${c.text}`).join("\n");
  const [text, setText] = useState(() => fmt(t.letter, { outcome: label, criteria }));
  const { showToast } = useToast();
  async function copy() {
    await navigator.clipboard?.writeText(text);
    showToast({ variant: "success", message: t.copied });
  }
  return (
    <div className="mt-2 space-y-2">
      <Label htmlFor={id}>{fmt(t.letterLabel, { outcome: label })}</Label>
      <textarea
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={12}
        aria-describedby={`${id}-note`}
        className="block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-800 focus-visible:outline-2 focus-visible:outline-violet-700"
      />
      <p id={`${id}-note`} className="text-slate-600">
        {t.letterNote}
      </p>
      <Button type="button" size="sm" onClick={copy}>
        <Copy className="size-4" aria-hidden />
        {t.copy}
      </Button>
    </div>
  );
}

/**
 * "Dit vraagt je formulier nog" on de stapel (BDB/BKE step 4): each required line without
 * evidence, with its learning outcome. A line that asks for someone else's feedback gets
 * "Vraag erom": a request built from the form's criteria, for the teacher to edit and copy.
 */
export function PileNeeds({ outcomes, needs }: { outcomes: OutcomeView[]; needs: PileNeed[] }) {
  const t = useT().portfolioBatch.pile;
  const [asking, setAsking] = useState<number | null>(null);
  const byId = new Map(outcomes.map((o) => [o.id, o]));
  return (
    <section className="mt-8" aria-labelledby="pile-needs-title">
      <h2 id="pile-needs-title" className="text-lg font-medium text-slate-900">
        {t.title}
      </h2>
      {needs.length === 0 ? (
        <p className="mt-1 text-sm text-slate-600">{t.none}</p>
      ) : (
        <>
          <p className="mt-1 max-w-prose text-sm text-slate-600">{t.intro}</p>
          <ul className="mt-3 space-y-2">
            {needs.map((n, i) => {
              const outcome = byId.get(n.outcomeId);
              return (
                <li
                  key={`${n.outcomeId}-${n.line}`}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-medium text-slate-900">{n.line}</span>
                      {outcome && (
                        <span className="text-slate-600"> · {outcomeLabel(outcome)}</span>
                      )}
                    </span>
                    {n.feedback && outcome && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-expanded={asking === i}
                        aria-label={fmt(t.askLabel, { line: n.line })}
                        onClick={() => setAsking(asking === i ? null : i)}
                      >
                        {t.ask}
                      </Button>
                    )}
                  </div>
                  {asking === i && outcome && <Request outcome={outcome} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

/** What is on the pile, per learning outcome, folded away: it needs nothing from you. */
export function PileSorted({
  outcomes,
  sorted,
}: {
  outcomes: OutcomeView[];
  sorted: ReturnType<typeof pileSorted>;
}) {
  const t = useT().portfolioBatch.pile;
  if (sorted.count === 0) return null;
  const byId = new Map(outcomes.map((o) => [o.id, o]));
  return (
    <details className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <summary className="cursor-pointer font-medium text-slate-900">
        {sorted.count === 1 ? t.sortedOne : fmt(t.sorted, { n: sorted.count })}
      </summary>
      <ul className="mt-3 space-y-2 text-sm">
        {sorted.groups.map((g) => {
          const o = g.outcomeId ? byId.get(g.outcomeId) : undefined;
          return (
            <li key={g.outcomeId ?? "none"}>
              <span className="block font-medium text-slate-900">
                {o ? outcomeLabel(o) : t.unsorted}
              </span>
              <span className="block text-slate-700">{g.titles.join(" · ")}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
