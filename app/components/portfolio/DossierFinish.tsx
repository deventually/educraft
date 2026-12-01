import { Form, Link } from "react-router";
import { Trash2 } from "lucide-react";
import { Button, Input, Label } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";
import type { ReadinessItem } from "~/lib/portfolio/readiness";
import { LIMITS } from "~/lib/portfolio/schema";
import type { Framework, Reference } from "~/lib/portfolio/types";
import { CoherencePanel } from "./CoherencePanel";
import { DossierExport } from "./DossierExport";
import { DossierReviewPanel } from "./DossierReviewPanel";
import { ReadinessCheck } from "./ReadinessCheck";
import { WordImport } from "./WordImport";

const card = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const linkClass = "font-medium text-violet-700 underline underline-offset-2";

/**
 * Inleveren (BDB/BKE step 6): only what is still open, with "Los op" to the place that fixes
 * it, and what is in order folded away. Then practising the final interview and the download,
 * the whole dossier assessed, Word and back one fold away, and the references (a "Los op" lands
 * there, so they stay open).
 */
export function DossierFinish({
  dossierId,
  framework,
  readiness,
  open,
  aiUsed,
  aiRequired,
  practise,
  dossierReview,
  canReviewAll,
  coherenceReady,
  chapters,
  references,
}: {
  dossierId: string;
  framework: Framework;
  readiness: ReadinessItem[];
  /** Open spots left in the whole dossier. */
  open: number;
  aiUsed: boolean;
  aiRequired: boolean;
  /** The rehearsal assessment of this dossier (P29.3). */
  practise: string;
  dossierReview: Parameters<typeof DossierReviewPanel>[0]["rows"];
  canReviewAll: boolean;
  /** De rode draad (step 7): at least two chapters with text. */
  coherenceReady: boolean;
  chapters: { outcomeId: string; text: string }[];
  references: Reference[];
}) {
  const t = useT();
  const tf = t.portfolioReadiness.finish;
  return (
    <>
      <p className="mt-6 max-w-prose text-sm text-slate-600">{tf.intro}</p>
      <ReadinessCheck dossierId={dossierId} items={readiness} framework={framework} />

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className={card} aria-labelledby="practise-title">
          <h2 id="practise-title" className="font-medium text-slate-900">
            {tf.practiseTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{tf.practiseIntro}</p>
          <Link to={practise} className={`mt-2 inline-block text-sm ${linkClass}`}>
            {tf.practise}
          </Link>
        </section>
        <section className={card} aria-labelledby="download-title">
          <h2 id="download-title" className="font-medium text-slate-900">
            {tf.downloadTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{tf.downloadIntro}</p>
          <DossierExport
            dossierId={dossierId}
            readiness={readiness}
            open={open}
            aiUsed={aiUsed}
            aiRequired={aiRequired}
          />
        </section>
      </div>

      <DossierReviewPanel
        dossierId={dossierId}
        outcomes={framework.outcomes}
        rows={dossierReview}
        canRun={canReviewAll}
      />

      <CoherencePanel dossierId={dossierId} outcomes={framework.outcomes} ready={coherenceReady} />

      <details className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <summary className="cursor-pointer font-medium text-slate-900">{tf.more}</summary>
        {framework.outcomes.length > 0 && (
          <WordImport outcomes={framework.outcomes} chapters={chapters} references={references} />
        )}
      </details>

      <section className="mt-8" aria-labelledby="references-title">
        <h2 id="references-title" className="text-lg font-medium text-slate-900">
          {t.portfolio.referencesTitle}
        </h2>
        {references.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">{t.portfolio.referencesEmpty}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {references.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 text-sm">
                <span className="text-slate-800">{r.apa}</span>
                <Form method="post">
                  <input type="hidden" name="intent" value="removeReference" />
                  <input type="hidden" name="referenceId" value={r.id} />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    aria-label={`${t.portfolio.referenceRemove}: ${r.apa}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </Form>
              </li>
            ))}
          </ul>
        )}
        <Form method="post" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <input type="hidden" name="intent" value="addReference" />
          <div className="flex-1">
            <Label htmlFor="reference-apa">{t.portfolio.referenceLabel}</Label>
            <Input id="reference-apa" name="apa" required maxLength={LIMITS.reference} />
          </div>
          <Button type="submit" variant="secondary">
            {t.portfolio.referenceAdd}
          </Button>
        </Form>
      </section>
    </>
  );
}
