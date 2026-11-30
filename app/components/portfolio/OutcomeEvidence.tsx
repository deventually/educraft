import { Form, Link } from "react-router";
import { Button, Card } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";
import type { RequirementState } from "~/lib/portfolio/requirements";
import type { EvidenceItem, Outcome } from "~/lib/portfolio/types";
import { EvidenceFields, EvidenceRow } from "./EvidenceRow";
import { EvidenceSuggestions, type EvidenceSuggestionView } from "./EvidenceSuggestions";
import { RequiredEvidence } from "./RequiredEvidence";
import { type ToolHintView, ToolHints } from "./ToolHints";

/**
 * The evidence tab of a learning outcome: what the form requires, per criterion what could
 * serve as evidence, the evidence linked so far and a form to add more.
 */
export function OutcomeEvidence({
  dossierId,
  outcome,
  evidence,
  unlinked,
  required,
  suggestions,
  toolHints,
  courseHints,
  anchor,
  courses,
  full,
}: {
  dossierId: string;
  outcome: Outcome;
  /** Evidence linked to a criterion of this outcome. */
  evidence: EvidenceItem[];
  /** Evidence linked to no criterion yet. */
  unlinked: EvidenceItem[];
  required: RequirementState[];
  suggestions: Record<string, EvidenceSuggestionView[]>;
  toolHints: Record<string, ToolHintView[]>;
  courseHints: string[];
  anchor?: Record<string, string>;
  courses: Record<string, string | null>;
  /** The dossier holds as much evidence as it may. */
  full: boolean;
}) {
  const t = useT();
  const to = t.portfolio.outcome;
  const row = (e: EvidenceItem) => (
    <EvidenceRow
      key={e.id}
      item={e}
      outcomeId={outcome.id}
      criteria={outcome.criteria}
      courses={courses}
    />
  );
  return (
    <>
      <RequiredEvidence
        outcomeId={outcome.id}
        items={required}
        evidence={[...evidence, ...unlinked].map(({ id, title }) => ({ id, title }))}
      />
      <section className="mt-6" aria-labelledby="per-criterion-title">
        <h2 id="per-criterion-title" className="text-lg font-medium text-slate-900">
          {t.portfolioRoute.tabs.perCriterionTitle}
        </h2>
        <ol className="mt-3 space-y-3">
          {outcome.criteria.map((c, i) => (
            <li key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-slate-900">
                <span className="font-medium">{i + 1}.</span> {c.text}
              </p>
              <EvidenceSuggestions
                criterionId={c.id}
                n={i + 1}
                suggestions={suggestions[c.id] ?? []}
                className="mt-3"
              />
              <ToolHints
                hints={toolHints[c.id] ?? []}
                step="evidence"
                from={{ dossierId, criterionId: c.id }}
                course={courseHints.includes(c.id)}
                anchor={anchor}
                className="mt-3"
              />
            </li>
          ))}
        </ol>
      </section>
      <section className="mt-8" aria-labelledby="evidence-title">
        <h2 id="evidence-title" className="text-lg font-medium text-slate-900">
          {to.evidenceTitle}
        </h2>
        {evidence.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">{to.evidenceEmpty}</p>
        ) : (
          <ul className="mt-3 space-y-3">{evidence.map(row)}</ul>
        )}
        {unlinked.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-medium text-slate-900">{to.unlinkedTitle}</h3>
            <ul className="mt-2 space-y-3">{unlinked.map(row)}</ul>
          </>
        )}

        <p className="mt-6 text-sm text-slate-700">
          {t.portfolioBatch.openHint}{" "}
          <Link
            to={`/portfolio/${dossierId}/evidence`}
            className="font-medium text-violet-700 underline underline-offset-2"
          >
            {t.portfolioBatch.open}
          </Link>{" "}
          {t.portfolioQuotes.openHint}{" "}
          <Link
            to={`/portfolio/${dossierId}/quotes`}
            className="font-medium text-violet-700 underline underline-offset-2"
          >
            {t.portfolioQuotes.title}
          </Link>
        </p>
        {!full && (
          <Card className="mt-4 p-5">
            <h3
              id="add-evidence-title"
              className="scroll-mt-4 text-base font-medium text-slate-900"
            >
              {to.addEvidenceTitle}
            </h3>
            {/* Keyed on the evidence count: a saved item resets the form. */}
            <Form key={evidence.length + unlinked.length} method="post" className="mt-3 grid gap-3">
              <input type="hidden" name="intent" value="addEvidence" />
              <input type="hidden" name="outcomeId" value={outcome.id} />
              <EvidenceFields prefix="new-evidence" criteria={outcome.criteria} />
              <div>
                <Button type="submit">{to.addEvidence}</Button>
              </div>
            </Form>
          </Card>
        )}
      </section>
    </>
  );
}
