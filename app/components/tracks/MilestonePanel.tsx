import { type ReactNode, useEffect, useId, useRef } from "react";
import { Form, Link } from "react-router";
import { ArrowRight, Check } from "lucide-react";
import { SecondAssessorPanel } from "~/components/tracks/SecondAssessorPanel";
import { VisitsPanel } from "~/components/tracks/VisitsPanel";
import { OnStagePanel } from "~/components/tracks/OnStagePanel";
import { CloseTrack } from "~/components/tracks/CloseTrack";
import { Markdown } from "~/components/Markdown";
import { Button, Input, Label } from "~/components/ui";
import {
  MILESTONES,
  type MilestoneId,
  type MilestonePanel as PanelKind,
  type TrackData,
} from "~/lib/tracks";
import { fmt } from "~/lib/i18n/format";
import { loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { fmtDate } from "~/lib/portfolio/format";
import { cn } from "~/lib/utils";

interface Round {
  id: string;
  milestone: string;
  round: number;
  feedback: { text: string };
  createdAt: Date;
}

interface PanelData {
  rubrics: Parameters<typeof SecondAssessorPanel>[0]["rubrics"];
  rubricsOn: boolean;
  retentionDays: number;
  track: {
    id: string;
    code: string;
    criteria: string;
    closedAt: Date | null;
    purgeAfter: Date | null;
  };
  data: TrackData;
  rounds: Round[];
}

const linkButton =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";

/** The working panel of a milestone, by its data (`Milestone.panel`). */
function Panel({ kind, data }: { kind: PanelKind; data: PanelData }) {
  const panels: Record<PanelKind, () => ReactNode> = {
    "second-assessor": () => (
      <SecondAssessorPanel rubrics={data.rubrics} rubricsOn={data.rubricsOn} />
    ),
    visits: () => <VisitsPanel visits={data.data.visits} />,
    onstage: () => (
      <OnStagePanel
        criteria={data.track.criteria}
        confirmed={data.data.onstage}
        rounds={data.rounds}
      />
    ),
  };
  return panels[kind]();
}

/** The stand of a milestone as pills that are real radio buttons, with its hand-in date. */
function StandForm({ milestone, data }: { milestone: MilestoneId; data: TrackData }) {
  const m = useT().tracks;
  const status = data.status[milestone] ?? "open";
  const options = [
    { value: "open", label: m.milestone.statusOpen },
    { value: "done", label: m.milestone.statusDone },
    { value: "skipped", label: m.milestone.statusSkipped },
  ];
  return (
    <Form
      method="post"
      key={milestone}
      className="flex flex-wrap items-end gap-x-5 gap-y-4 rounded-2xl bg-slate-50 p-4"
    >
      <input type="hidden" name="intent" value="milestone" />
      <input type="hidden" name="milestone" value={milestone} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-800">{m.milestone.stand}</legend>
        <div className="inline-flex flex-wrap gap-1 rounded-[22px] border border-slate-400 bg-white p-1">
          {options.map((o) => (
            <label
              key={o.value}
              className="group relative inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-100 has-checked:bg-slate-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet-600"
            >
              <input
                type="radio"
                name="status"
                value={o.value}
                defaultChecked={status === o.value}
                className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
              />
              <Check className="hidden size-4 group-has-checked:block" aria-hidden />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="w-full max-w-[12rem]">
        <Label htmlFor={`due-${milestone}`}>{m.due}</Label>
        <Input
          id={`due-${milestone}`}
          name="due"
          type="date"
          className="mt-1.5"
          defaultValue={data.deadlines[milestone] ?? ""}
        />
      </div>
      <Button type="submit" variant="secondary">
        {m.milestone.save}
      </Button>
    </Form>
  );
}

/**
 * The milestone on screen: where it is in the route, what to do there, its tools, its working
 * panel, its stand and the rounds kept. Choosing another milestone in the route moves the focus
 * to this heading, so keyboard and screen reader users land on what changed.
 */
export function MilestonePanel({ data, milestone }: { data: PanelData; milestone: MilestoneId }) {
  const t = useT();
  const m = t.tracks;
  const locale = useLocale();
  const headingId = useId();
  const roundsId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(milestone);
  useEffect(() => {
    if (shown.current === milestone) return;
    shown.current = milestone;
    heading.current?.focus();
  }, [milestone]);
  const index = MILESTONES.findIndex((x) => x.id === milestone);
  const def = MILESTONES[index];
  const tools = def?.tools ?? [];
  const closed = Boolean(data.track.closedAt);
  const rounds = data.rounds.filter((r) => r.milestone === milestone);
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-6 rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">
          {fmt(m.milestone.position, { n: index + 1, total: MILESTONES.length })}
        </p>
        <h2
          id={headingId}
          ref={heading}
          tabIndex={-1}
          className="font-display text-xl font-semibold tracking-tight text-slate-900 focus:outline-none"
        >
          {def ? loc(def.name, locale) : milestone}
        </h2>
      </div>
      {def && <p className="max-w-[62ch] text-slate-700">{loc(def.intro, locale)}</p>}
      {tools.length > 0 && !closed && (
        <div className="flex flex-wrap gap-2.5">
          {tools.map((tool, i) => (
            <Link
              key={tool.slug}
              to={`/tools/${tool.slug}?track=${encodeURIComponent(data.track.id)}&milestone=${milestone}`}
              className={cn(
                linkButton,
                i === 0
                  ? "bg-slate-900 text-white hover:bg-slate-800"
                  : "border border-slate-400 bg-white text-slate-900 hover:border-slate-900",
              )}
            >
              {loc(tool.label, locale)}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ))}
        </div>
      )}
      {def?.panel && !closed && <Panel kind={def.panel} data={data} />}
      {def?.closes && (
        <CloseTrack
          track={data.track}
          retentionDays={data.retentionDays}
          rounds={data.rounds}
          onstage={data.data.onstage}
        />
      )}
      <StandForm milestone={milestone} data={data.data} />
      <section aria-labelledby={roundsId} className="flex flex-col gap-4">
        <h3 id={roundsId} className="font-display text-lg font-semibold text-slate-900">
          {m.milestone.rounds}
        </h3>
        {rounds.length === 0 ? (
          <p className="border-t border-slate-200 pt-4 text-slate-600">{m.milestone.noRounds}</p>
        ) : (
          <ol className="flex flex-col gap-5 border-t border-slate-200 pt-4">
            {rounds.map((r) => (
              <li key={r.id} className="flex gap-4">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 font-semibold text-slate-800"
                >
                  {r.round}
                </span>
                <article className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <h4 className="font-semibold text-slate-900">
                      {fmt(m.milestone.round, { round: r.round })}
                    </h4>
                    <time
                      dateTime={new Date(r.createdAt).toISOString()}
                      className="text-sm text-slate-600"
                    >
                      {fmtDate(r.createdAt, locale)}
                    </time>
                  </div>
                  <Markdown>{r.feedback.text}</Markdown>
                </article>
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="mt-auto max-w-[70ch] text-sm text-slate-600">{m.milestone.keepNote}</p>
    </section>
  );
}
