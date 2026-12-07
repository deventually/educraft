import { useState } from "react";
import { Link, useActionData, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import type { Route } from "./+types/courses.$id";
import { blueprintOffer, coursePack, loadCourse, saveCourseIntent } from "~/server/courses.server";
import { dossierTargets } from "~/server/courseEvidence.server";
import { loadReviewPanel } from "~/server/agentReview.server";
import { listProfiles } from "~/server/repositories/profiles.server";
import { getBreakWeeks } from "~/server/repositories/settings.server";
import { currentCourseWeek } from "~/server/courseWeek.server";
import { courseWeekDates } from "~/lib/calendar/weeks";
import { listLinkedWork } from "~/server/repositories/courses.server";
import { becomesLesson, courseLessonAction } from "~/server/lessonFromWork.server";
import { getToolBySlug } from "~/lib/registry";
import { checkAlignment, coverageMatrix } from "~/lib/courses/alignment";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { useFormToast } from "~/components/Toast";
import { OutcomesSection } from "~/components/courses/OutcomesSection";
import { ActivitiesSection } from "~/components/courses/ActivitiesSection";
import { CoverageMatrix } from "~/components/courses/CoverageMatrix";
import { FindingsList } from "~/components/courses/FindingsList";
import { CourseDesignAssessments } from "~/components/courses/CourseDesignAssessments";
import { CourseDesignLessons, useLessonsProposal } from "~/components/courses/CourseDesignLessons";
import { CourseImport, useImportProposal } from "~/components/courses/CourseImport";
import { CourseStart } from "~/components/courses/CourseStart";
import { useDesignChain } from "~/components/courses/useDesignChain";
import { CourseReviewPanel } from "~/components/courses/CourseReviewPanel";
import { DesignBalance } from "~/components/courses/DesignBalance";
import { designBalance } from "~/lib/courses/balance";
import { courseToolsFor } from "~/server/courseTools.server";
import { isFeatureOn } from "~/server/availability.server";
import { shareAction, shareControls } from "~/server/sharing.server";
import { managesCourse, memberAction, memberControls } from "~/server/courseMembers.server";
import { CourseProgress } from "~/components/courses/CourseProgress";
import { canDesignAssessments } from "~/lib/courses/designAssessments";
import { canDesignLessons } from "~/lib/courses/designLessons";
import { courseProgress, isEmptyCourse } from "~/lib/courses/progress";
import { CourseSettingsTab } from "~/components/courses/CourseSettingsTab";
import { CopiedNotice } from "~/components/courses/CourseCopy";
import { ArchivedNotice } from "~/components/courses/ArchivedNotice";
import { restoreOnPage } from "~/server/designList.server";
import { copyRunAction } from "~/server/courseCopy.server";
import { cardAction, copyTargets } from "~/server/courseCards.server";
import { cardOrigins, placeAction, placeTargets } from "~/server/coursePlacement.server";
import { CardOrigins } from "~/components/courses/CardOrigin";
import { improvementAction } from "~/server/courseImprovements.server";
import { blendedAction } from "~/server/courseBlended.server";
import { courseEvaluationAction } from "~/server/courseEvaluation.server";
import { CourseImprovements } from "~/components/courses/CourseImprovements";
import { CourseEvaluationPanel } from "~/components/courses/CourseEvaluationPanel";
import { CourseTabs } from "~/components/courses/CourseTabs";
import { courseTab } from "~/lib/courses/tabs";
import { courseProgrammeAction } from "~/server/programmes.server";
import { placeOptions, programmesOfCourse } from "~/server/repositories/programmes.server";
import { linesOfCourse } from "~/server/repositories/learningLines.server";
import { privacyPageFor } from "~/server/privacyGate.server";
import { NO_COURSE_TOOLS } from "~/lib/registry/courseActions";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import { PageTitle } from "~/components/ui";

export function meta({ loaderData: data }: Route.MetaArgs) {
  return [{ title: `${data?.course.name ?? "Cursus"} — LimeOnIt` }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { user, course } = await loadCourse(request, params.id);
  const members = await memberControls(user, course);
  const profiles = (await listProfiles(user.id)).map((p) => ({ id: p.id, name: p.name }));
  const items = [...course.data.activities, ...course.data.assessments];
  const linkedWork = await Promise.all(
    (await listLinkedWork(user.id, course.id)).map(async (w) => {
      const blueprint = await blueprintOffer(user.id, w.generationId, course.data);
      return {
        generationId: w.generationId,
        toolName: getToolBySlug(w.toolSlug)?.name ?? w.toolSlug,
        itemId: w.itemId,
        itemTitle: items.find((i) => i.id === w.itemId)?.title ?? null,
        createdAt: w.createdAt,
        // Work that can become a lesson and is at none yet offers "Neem op als les".
        asLesson: w.itemId === null && becomesLesson(w.toolSlug, w.stageId),
        ...(blueprint && { blueprint }),
      };
    }),
  );
  return {
    course: {
      id: course.id,
      name: course.name,
      contextProfileId: course.contextProfileId,
      data: course.data,
    },
    profiles,
    // Archived (design routes, part 4): said on the page; the owner or a co-owner puts it back.
    archived: course.archivedAt ? { canRestore: course.role !== "editor" } : null,
    findings: checkAlignment(course.data),
    matrix: coverageMatrix(course.data),
    linkedWork,
    dossiers: await dossierTargets(user),
    review: await loadReviewPanel(user, course),
    pack: await coursePack(course),
    // The overview before sending (anonymiseerpoort step 4) shows what the gate will replace.
    privacy: await privacyPageFor(user),
    // The course wizard (switched off by the admin: only the document and an empty start).
    courseDesign: await isFeatureOn(user, "courseDesign"),
    // The AI's methods for a lesson: its own switch (BESLUIT-2026-11-30-5).
    lessonMethods: await isFeatureOn(user, "lessonMethods"),
    tools: await courseToolsFor(user),
    copyTargets: await copyTargets(user.id, course.id),
    // "Onderbrengen bij een cursus" (deel 6): only a workshop, single lesson or single test.
    placeTargets: await placeTargets(user.id, course),
    // "Kopie van" and "Gekopieerd naar" on the cards (deel 7).
    origins: await cardOrigins(user.id, course.id),
    // The Monday of each course week (P22.1), or null without a start date.
    weekDates: course.data.startDate
      ? courseWeekDates(course.data.startDate, await getBreakWeeks(), COURSE_LIMITS.week)
      : null,
    currentWeek: await currentCourseWeek(course.data.startDate),
    // Sharing and choosing members are for the owner and co-owners (BESLUIT-2026-11-10-5).
    sharing: managesCourse(members)
      ? await shareControls(user, "course", course.id)
      : { teams: [], sharedWith: [] },
    members,
    programmes: {
      placed: await programmesOfCourse(course.id),
      options: await placeOptions(user.id),
      lines: await linesOfCourse(user, course.id),
    },
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  // The owner and the course's members get here; the repositories refuse an editor's share
  // or choice of members (BESLUIT-2026-11-10-5).
  const { user, course } = await loadCourse(request, params.id);
  return (
    (await shareAction(request, user, "course", course.id)) ??
    (await memberAction(request, user, course)) ??
    (await courseProgrammeAction(request, user, course.id)) ??
    (await copyRunAction(request, user, course)) ??
    (await cardAction(request, user, course)) ??
    (await restoreOnPage(request, user, course.id)) ??
    (await placeAction(request, user, course)) ??
    (await improvementAction(request, user, course)) ??
    (await blendedAction(request, user, course)) ??
    (await courseEvaluationAction(request, user, course)) ??
    (await courseLessonAction(request, user.id, course.id)) ??
    saveCourseIntent(request, params.id)
  );
}

/**
 * One course (brief P20, 20.3) in three tabs (design routes, step 2, BESLUIT-2026-11-30-1): the
 * design on one page (how to start, the progress, the learning outcomes beside the lessons and
 * tests per week as cards), the check (improvements, matrix, findings, review team), and the
 * settings and sharing a teacher rarely needs. The tab lives in the URL (`?tab=`).
 */
export default function CoursePage({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const c = t.courses;
  const actionData = useActionData<typeof action>();
  useFormToast(actionData, {
    pending: (fd) => {
      const d = t.courseDesign;
      const waits: Record<string, string> = {
        "import-extract": c.import.pending,
        "design-outcomes": d.pending,
        "design-assessments": d.assessments.pending,
        "design-lessons": d.lessons.pending,
        "propose-methods": d.methods.pending,
        review: t.agents.panel.pending,
        "evaluate-course": t.courseEvaluation.pending,
      };
      return { variant: "pending", message: waits[String(fd?.get("intent"))] ?? t.toast.saving };
    },
    result: (r) => {
      if (!r) return null;
      // The gate's question takes focus itself; a toast would say it twice.
      if (!r.ok) return "privacyReview" in r ? null : { variant: "error", message: r.error };
      if (r.intent === "import-extract") {
        const ready = r.flagged ? fmt(c.import.readyCheck, { n: r.flagged }) : c.import.ready;
        return { variant: "success", message: r.clipped ? `${ready} ${c.import.clipped}` : ready };
      }
      const d = t.courseDesign;
      const readies: Record<string, string | undefined> = {
        "design-outcomes": d.ready,
        "design-assessments": d.assessments.ready,
        "design-lessons": d.lessons.ready,
        "propose-methods": d.methods.ready,
      };
      const ready = readies[r.intent ?? ""];
      if (ready && "clipped" in r)
        return { variant: "success", message: r.clipped ? `${ready} ${c.import.clipped}` : ready };
      if (r.intent === "apply-methods")
        return {
          variant: "success",
          message: r.count ? fmt(d.methods.added, { n: r.count }) : d.methods.cleared,
        };
      if (r.intent === "import-apply")
        return { variant: "success", message: fmt(c.import.done, r.added) };
      if (r.intent === "design-lessons-apply")
        return { variant: "success", message: fmt(d.lessons.added, { n: r.added }) };
      if (r.intent === "evaluate-course")
        return { variant: "success", message: t.courseEvaluation.done };
      if (r.intent === "use-as-evidence") return { variant: "success", message: c.evidence.done };
      if (r.intent === "review" || r.intent === "decide")
        return { variant: r.partial ? "info" : "success", message: r.message };
      // "Kopiëren naar" asks where the outcomes go: the card shows it and takes focus.
      if ("ask" in r) return null;
      // Sharing, members, programmes, improvements and cards say themselves what they did.
      if ("message" in r) return { variant: "success", message: r.message };
      if (r.intent === "addAsLesson")
        return { variant: "success", message: t.resultActions.toastLesson };
      if (r.intent === "import-blueprint")
        return { variant: "success", message: fmt(c.blueprint.done, { n: r.added }) };
      return { variant: "success", message: c.toastSaved };
    },
  });
  const proposal = useImportProposal(actionData);
  useDesignChain(actionData);
  // "Later" in the wizard: the proposal left for now (the step itself stays on the overview).
  const [later, setLater] = useState<object | null>(null);
  const lessonsProposal = useLessonsProposal(actionData);
  const lessons = lessonsProposal === later ? null : lessonsProposal;
  const designed = proposal?.source === "design" ? proposal : null;
  // Step 1 proposes outcomes, step 2 tests: each step shows its own proposal.
  const designedTests = designed?.assessments.length ? designed : null;
  const aiNotes = (intent: string) =>
    actionData && !actionData.ok && actionData.intent === intent && "notes" in actionData
      ? actionData.notes
      : undefined;
  const {
    course,
    profiles,
    findings,
    matrix,
    linkedWork = [],
    dossiers = [],
    review = null,
    pack,
    courseDesign = false,
    lessonMethods = false,
    weekDates = null,
    tools = NO_COURSE_TOOLS,
    currentWeek = null,
    sharing = { teams: [], sharedWith: [] },
    members = null,
    programmes = { placed: [], options: [] },
  } = loaderData;
  const isOwner = (members?.myRole ?? "owner") === "owner";
  const { data } = course;
  const round = { answer: actionData, privacy: loaderData.privacy };
  const [params] = useSearchParams();
  const tab = courseTab(params.get("tab"));

  return (
    <div className="w-full min-w-0">
      <Link
        to="/courses"
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {c.back}
      </Link>
      <PageTitle className="mt-2">{course.name}</PageTitle>
      {loaderData.archived && <ArchivedNotice canRestore={loaderData.archived.canRestore} />}
      {members && members.myRole !== "owner" && (
        <p className="mt-2 max-w-[65ch] text-sm text-slate-600">
          {fmt(t.courseMembers.youAre, {
            owner: members.ownerName,
            role: t.courseMembers.roles[members.myRole].toLowerCase(),
          })}
        </p>
      )}
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link
          to="/help/courses"
          className="font-medium text-violet-700 underline underline-offset-2"
        >
          {c.help}
        </Link>
        <Link
          to="/help/course-design"
          className="font-medium text-violet-700 underline underline-offset-2"
        >
          {c.helpDesign}
        </Link>
      </p>

      <div className="mt-6">
        <CourseTabs courseId={course.id} current={tab} findings={findings.length} />
      </div>

      <div className="mt-6 space-y-10">
        {tab === "design" && (
          <>
            {isEmptyCourse(data) && (
              <CourseStart
                courseId={course.id}
                data={data}
                design={courseDesign}
                proposal={designedTests ? null : designed}
                notes={aiNotes("design-outcomes")}
              />
            )}
            {courseDesign && canDesignAssessments(data) && (
              <CourseDesignAssessments
                proposal={designedTests === later ? null : designedTests}
                notes={aiNotes("design-assessments")}
                onLater={() => setLater(designedTests)}
              />
            )}
            {courseDesign && canDesignLessons(data) && (
              <CourseDesignLessons
                schedule={data.schedule}
                proposal={lessons}
                notes={aiNotes("design-lessons")}
                onLater={() => setLater(lessons)}
              />
            )}
            <CourseProgress courseId={course.id} progress={courseProgress(data, findings)} />
            <div className="grid gap-10 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:items-start">
              <div className="grid gap-6">
                <OutcomesSection
                  data={data}
                  pack={pack}
                  courseId={course.id}
                  tools={tools.outcome}
                />
                <DesignBalance balance={designBalance(data)} />
              </div>
              <CardOrigins value={loaderData.origins ?? { copies: {}, open: [] }}>
                <ActivitiesSection
                  data={data}
                  courseId={course.id}
                  tools={tools}
                  work={linkedWork}
                  weekDates={weekDates}
                  currentWeek={currentWeek}
                  ai={lessonMethods}
                  targets={loaderData.copyTargets}
                  detach={isOwner}
                />
              </CardOrigins>
            </div>
            <CourseImport
              courseName={course.name}
              startOpen={data.outcomes.length === 0}
              proposal={designed ? null : proposal}
              notes={aiNotes("import-extract")}
              {...round}
            />
          </>
        )}
        {tab === "check" && (
          <>
            {params.get("copied") === "1" && <CopiedNotice />}
            <CourseImprovements data={data} />
            <CourseEvaluationPanel
              data={data}
              result={
                actionData?.intent === "evaluate-course" && actionData.ok
                  ? actionData.evaluation
                  : null
              }
              models={review?.models}
              {...round}
            />
            <CoverageMatrix data={data} matrix={matrix} />
            <FindingsList data={data} findings={findings} courseId={course.id} tools={tools} />
            {review && (
              <CourseReviewPanel
                {...review}
                {...round}
                data={data}
                courseId={course.id}
                tools={tools}
              />
            )}
          </>
        )}
        {tab === "settings" && (
          <CourseSettingsTab
            course={course}
            profiles={profiles}
            isOwner={isOwner}
            dossiers={dossiers}
            linkedWork={linkedWork}
            programmes={programmes}
            sharing={sharing}
            members={members}
            placeTargets={loaderData.placeTargets}
          />
        )}
      </div>
    </div>
  );
}
