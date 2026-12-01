import { isFeatureOn } from "~/server/availability.server";
import { Link, useActionData } from "react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { z } from "zod";
import type { Route } from "./+types/tracks.$id";
import { requireTracksUser, trackVisitAction } from "~/server/tracks.server";
import { rubricChoices, trackSecondAssessorAction } from "~/server/trackSecondAssessor.server";
import { trackCloseAction, trackOnStageAction } from "~/server/trackOnStage.server";
import { getTrackRetentionDays } from "~/server/repositories/settings.server";
import { getTrack, listRounds, updateTrackData } from "~/server/repositories/tracks.server";
import { getCourse } from "~/server/repositories/courses.server";
import { getAssessmentModel } from "~/server/repositories/assessmentModels.server";
import { IsoDateSchema } from "~/lib/calendar/weeks";
import { MILESTONES, MilestoneIdSchema, nextStep, openMilestone, progress } from "~/lib/tracks";
import { MilestonePanel } from "~/components/tracks/MilestonePanel";
import { MilestoneRoute } from "~/components/tracks/MilestoneRoute";
import { NextStep } from "~/components/tracks/NextStep";
import { Badge } from "~/components/ui";
import { useFormToast } from "~/components/Toast";
import { getMessages } from "~/lib/i18n";
import { getLocale } from "~/lib/i18n/locale.server";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";

export function meta() {
  return [{ title: "Traject — LimeOnIt" }];
}

const notFound = () => new Response("Not Found", { status: 404 });
export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireTracksUser(request);
  const track = await getTrack(user.id, params.id ?? "");
  if (!track) throw notFound();
  const milestone = openMilestone(track, new URL(request.url).searchParams.get("tab"));
  const panel = MILESTONES.find((x) => x.id === milestone)?.panel;
  const [rounds, course, model, rubrics, rubricsOn, retentionDays] = await Promise.all([
    listRounds(user.id, track.id),
    track.courseId ? getCourse(user.id, track.courseId) : null,
    track.assessmentModelId ? getAssessmentModel(user.id, track.assessmentModelId) : null,
    // The rubrics only on the tab that compares with them (P38.5).
    panel === "second-assessor" ? rubricChoices(user) : [],
    // The rubrics live under Hulpmiddelen: without it the link would be a 404.
    isFeatureOn(user, "utilities"),
    getTrackRetentionDays(),
  ]);
  return {
    milestone,
    rubrics,
    rubricsOn,
    retentionDays,
    track: {
      id: track.id,
      code: track.code,
      kind: track.kind,
      courseName: course?.name ?? null,
      modelName: model?.name ?? null,
      // The criteria from the linked assessment model, for the OnStage texts (P38.7).
      criteria: model?.data.framework ?? "",
      closedAt: track.closedAt,
      purgeAfter: track.purgeAfter,
    },
    data: track.data,
    rounds: rounds.map((r) => ({
      id: r.id,
      milestone: r.milestone,
      round: r.round,
      feedback: r.feedback,
      createdAt: r.createdAt,
    })),
  };
}

const MilestoneFormSchema = z.object({
  milestone: MilestoneIdSchema,
  status: z.enum(["open", "done", "skipped"]),
  due: z.union([z.literal(""), IsoDateSchema]),
});

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireTracksUser(request);
  const track = await getTrack(user.id, params.id ?? "");
  if (!track) throw notFound();
  const locale = getLocale(request);
  const sa = await trackSecondAssessorAction(request, user, track, locale);
  if (sa) return sa;
  const visit = await trackVisitAction(request, user, track, locale);
  if (visit) return visit;
  const onstage = await trackOnStageAction(request, user, track, locale);
  if (onstage) return onstage;
  const close = await trackCloseAction(request, user, track, locale);
  if (close) return close;
  const fd = await request.formData();
  const m = getMessages(locale).tracks;
  if (fd.get("intent") !== "milestone")
    return { ok: false as const, intent: "milestone" as const, error: m.errorInvalid };
  const form = MilestoneFormSchema.safeParse({
    milestone: fd.get("milestone"),
    status: fd.get("status"),
    due: fd.get("due") ?? "",
  });
  if (!form.success)
    return { ok: false as const, intent: "milestone" as const, error: m.errorInvalid };
  const { milestone, status, due } = form.data;
  const { [milestone]: _old, ...deadlines } = track.data.deadlines;
  await updateTrackData(user.id, track.id, {
    ...track.data,
    status: { ...track.data.status, [milestone]: status },
    deadlines: due ? { ...deadlines, [milestone]: due } : deadlines,
  });
  return { ok: true as const, intent: "milestone" as const };
}

export default function TrackPage({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const m = t.tracks;
  const actionData = useActionData<typeof action>();
  const { milestone, track, data } = loaderData;
  const doneMessage = {
    "second-assessor": m.secondAssessor.done,
    visit: m.visits.done,
    onstage: m.onstage.done,
    close: m.close.done,
    milestone: m.toastSaved,
  };
  useFormToast(actionData, {
    result: (d) =>
      d
        ? d.ok
          ? { variant: "success", message: doneMessage[d.intent] }
          : { variant: "error", message: d.error }
        : null,
  });
  const state = { data, closedAt: track.closedAt };
  const next = nextStep(state);
  const kind = track.kind === "thesis" ? m.kindThesis : m.kindInternship;

  return (
    <div className="flex w-full min-w-0 flex-col gap-7">
      <div className="flex flex-col gap-3">
        <Link
          to="/tracks"
          className="inline-flex items-center gap-1 self-start text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {m.allTracks}
        </Link>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="flex min-w-[min(100%,20rem)] flex-1 flex-col gap-3">
            <h1 className="font-display text-2xl font-medium tracking-tight text-slate-900">
              {fmt(m.title, { code: track.code })}
            </h1>
            <ul className="flex flex-wrap gap-1.5">
              {track.closedAt && (
                <li>
                  <Badge className="bg-slate-900 text-white">{m.closed}</Badge>
                </li>
              )}
              <li>
                <Badge>{kind}</Badge>
              </li>
              {track.courseName && (
                <li>
                  <Badge>{fmt(m.courseChip, { course: track.courseName })}</Badge>
                </li>
              )}
              {track.modelName && (
                <li>
                  <Badge>{fmt(m.modelChip, { model: track.modelName })}</Badge>
                </li>
              )}
              <li>
                <Badge className="gap-1 bg-violet-50 text-violet-700">
                  <ShieldCheck className="size-3.5" aria-hidden />
                  {m.codeOnly}
                </Badge>
              </li>
            </ul>
          </div>
          <Link
            to="/help/supervision-track"
            className="text-sm font-semibold text-violet-600 underline-offset-2 hover:underline"
          >
            {m.help}
          </Link>
        </div>
      </div>
      {!track.closedAt && <NextStep trackId={track.id} next={next} />}
      <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <MilestoneRoute
          trackId={track.id}
          data={data}
          current={milestone}
          next={next?.milestone ?? null}
          progress={progress(state)}
        />
        <MilestonePanel data={loaderData} milestone={milestone} />
      </div>
    </div>
  );
}
