import { Link, useActionData, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import type { Route } from "./+types/portfolio.$id";
import { dossierReviewOverview, loadDossier, saveIntent } from "~/server/portfolio.server";
import { TabNav } from "~/components/TabNav";
import { DOSSIER_NAV_TABS, dossierHref, dossierTab } from "~/lib/portfolio/tabs";
import { DossierGrill, grillDone, grillPending } from "~/components/portfolio/DossierGrill";
import { DossierFinish } from "~/components/portfolio/DossierFinish";
import { DossierMore } from "~/components/portfolio/DossierMore";
import { DossierPlaces, TodayCard } from "~/components/portfolio/DossierToday";
import { OutcomeRows } from "~/components/portfolio/DossierOutcomes";
import { dossierGrillView } from "~/lib/portfolio/dossierGrill";
import { coherenceReady } from "~/lib/portfolio/coherence";
import { readinessCheck, readinessSummary } from "~/lib/portfolio/readiness";
import { openSpots } from "~/lib/portfolio/openSpots";
import { dossierPart } from "~/lib/portfolio/dossierPart";
import { wordCount } from "~/lib/portfolio/progress";
import { criterionBlocks, todayItems } from "~/lib/portfolio/today";
import { useFormToast } from "~/components/Toast";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import { daysUntil } from "~/lib/portfolio/anchors";
import { DeadlineNote } from "~/components/portfolio/StartWizard";
import { dayPlan, isoDay } from "~/lib/portfolio/plan";

export function meta({ loaderData: data }: Route.MetaArgs) {
  return [{ title: `${data?.name ?? "BDB/BKE"} — LimeOnIt` }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { dossier } = await loadDossier(request, params.id);
  const d = dossier.data;
  const today = isoDay(Date.now());
  const readiness = readinessCheck(d);
  return {
    id: dossier.id,
    name: dossier.name,
    framework: d.framework,
    // "Vandaag" (BDB/BKE step 3): the next step and a few others, derived, never stored.
    todayItems: todayItems(d),
    blocks: Object.fromEntries(d.framework.outcomes.map((o) => [o.id, criterionBlocks(d, o)])),
    words: Object.fromEntries(
      d.framework.outcomes.map((o) => [
        o.id,
        wordCount(d.chapters.find((ch) => ch.outcomeId === o.id)?.text ?? ""),
      ]),
    ),
    evidenceCount: d.evidence.length,
    deadline: d.deadline,
    daysLeft: d.deadline ? daysUntil(d.deadline, Date.now()) : undefined,
    plan: dayPlan(d, today),
    today,
    // Finishing: practise the final interview with the rehearsal of this dossier (P29.3).
    practise: `/portfolio/${dossier.id}/rehearsal`,
    readiness,
    readinessOpen: readinessSummary(readiness).open,
    dossierReview: dossierReviewOverview(d),
    canReviewAll:
      d.framework.confirmedAt !== undefined && d.chapters.some((ch) => ch.text.trim() !== ""),
    // De rode draad (step 7) needs at least two chapters with text.
    coherenceReady: coherenceReady(d),
    openSpots: openSpots(d).length,
    // Each outcome handed in on its own: its open spots decide final or draft.
    partOpenSpots: Object.fromEntries(
      d.framework.outcomes.map((o) => {
        const part = dossierPart(d, o.id);
        return [o.id, part ? openSpots(part).length : 0];
      }),
    ),
    references: d.references,
    // Back from Word compares the file with these, in the browser.
    chapters: d.chapters.map(({ outcomeId, text }) => ({ outcomeId, text })),
    coachMode: d.coachMode,
    grill: dossierGrillView(d),
    aiUsed: d.aiLog.length > 0,
    aiRequired: !!d.framework.requirements.aiDisclosureRequired,
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  return saveIntent(request, params.id);
}

/**
 * The dossier (BDB/BKE steps 3 and 6). "Je dossier": one card Vandaag with the next step, the
 * learning outcomes with a block per criterion, the pile and handing in, and More for what is
 * rarely needed. "Inleveren": only what is still open, then practising and the download.
 */
export default function PortfolioOverview({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const actionData = useActionData<typeof action>();
  const tr = t.portfolio.dossierReview;
  useFormToast(actionData, {
    pending: (fd) => {
      const intent = String(fd?.get("intent") ?? "");
      const message = intent === "reviewAll" ? tr.pending : grillPending(intent, t.portfolioGrill);
      return { variant: "pending", message: message ?? t.toast.saving };
    },
    result: (r) => {
      if (!r) return null;
      if (!r.ok) return { variant: "error", message: r.error };
      if (/^(grillDossier|draftDossier|saveDossierAnswers)$/.test(r.intent)) {
        const message = grillDone(r, t.portfolioGrill, t.portfolioGuided);
        return { variant: r.failed ? "error" : "success", message };
      }
      if (r.intent !== "reviewAll") return { variant: "success", message: t.portfolio.toastSaved };
      return r.failed
        ? {
            variant: "error",
            message: fmt(tr.doneWithFailures, { n: r.reviewed ?? 0, failed: r.failed }),
          }
        : { variant: "success", message: fmt(tr.done, { n: r.reviewed ?? 0 }) };
    },
  });
  const d = loaderData;
  const { id, framework } = d;
  const [params] = useSearchParams();
  const tab = dossierTab(params.get("tab"));
  const next = d.todayItems[0];
  const todayOutcome = next && "outcomeId" in next ? next.outcomeId : undefined;
  return (
    <div className="w-full min-w-0">
      <Link
        to="/portfolio"
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t.portfolio.backToList}
      </Link>
      <h1 className="mt-2 font-display text-2xl font-medium tracking-tight text-slate-900">
        {d.name}
      </h1>
      {d.deadline && d.daysLeft !== undefined && (
        <DeadlineNote deadline={d.deadline} daysLeft={d.daysLeft} className="mt-1" />
      )}

      <div className="mt-6">
        <TabNav
          label={t.portfolioRoute.tabs.dossierLabel}
          current={tab}
          tabs={DOSSIER_NAV_TABS.map((x) => ({
            id: x,
            label: t.portfolioRoute.tabs[x],
            href: dossierHref(id, x),
          }))}
        />
      </div>

      {tab === "overview" && (
        <>
          <TodayCard dossierId={id} items={d.todayItems} outcomes={framework.outcomes} />
          <OutcomeRows
            dossierId={id}
            outcomes={framework.outcomes}
            blocks={d.blocks}
            words={d.words}
            today={todayOutcome}
          />
          <DossierPlaces dossierId={id} evidence={d.evidenceCount} open={d.readinessOpen} />
          <DossierMore
            dossierId={id}
            framework={framework}
            coachMode={d.coachMode}
            plan={d.plan}
            today={d.today}
            partOpenSpots={d.partOpenSpots}
            ai={d.aiUsed && d.aiRequired}
          />
        </>
      )}

      {tab === "write" && (
        <DossierGrill
          // New questions or drafted parts remount it, so the answers show what was saved.
          key={d.grill
            .map((o) => o.sections.map((s) => `${s.questions.length}${s.drafted}`))
            .join()}
          dossierId={id}
          outcomes={d.grill}
          confirmed={framework.confirmedAt !== undefined}
          draftMode={d.coachMode === "draft"}
          focusAfter={actionData?.ok ? actionData.intent : undefined}
        />
      )}

      {tab === "finish" && (
        <DossierFinish
          dossierId={id}
          framework={framework}
          readiness={d.readiness}
          open={d.openSpots}
          aiUsed={d.aiUsed}
          aiRequired={d.aiRequired}
          practise={d.practise}
          dossierReview={d.dossierReview}
          canReviewAll={d.canReviewAll}
          coherenceReady={d.coherenceReady}
          chapters={d.chapters}
          references={d.references}
        />
      )}
    </div>
  );
}
