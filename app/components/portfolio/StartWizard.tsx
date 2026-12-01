import { Form, Link } from "react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { fmtDate } from "~/lib/portfolio/format";
import { LIMITS } from "~/lib/portfolio/schema";
import { DEFAULT_HOURS_PER_DAY } from "~/lib/portfolio/plan";
import { START_STEPS, type StartStep, startHref } from "~/lib/portfolio/start";
import { type DossierData, type Framework, TRACKS, type Track } from "~/lib/portfolio/types";
import { cn } from "~/lib/utils";
import { Button, Card, HelpText, Input, Label } from "~/components/ui";

const linkClass = "font-medium text-violet-700 underline underline-offset-2";

/** The four steps as links: every step may be opened, in any order, and none is required. */
export function StartSteps({ dossierId, current }: { dossierId: string; current: StartStep }) {
  const ts = useT().portfolioStart;
  return (
    <nav aria-label={ts.stepsLabel} className="mt-6">
      <ol className="flex flex-wrap gap-2">
        {START_STEPS.map((step, i) => (
          <li key={step}>
            <Link
              to={startHref(dossierId, step)}
              aria-current={step === current ? "step" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm focus-visible:outline-2 focus-visible:outline-violet-500",
                step === current
                  ? "border-violet-600 bg-violet-50 font-medium text-violet-800"
                  : "border-slate-200 text-slate-700 hover:border-slate-300",
              )}
            >
              <span aria-hidden>{i + 1}.</span>
              {ts.steps[step]}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Previous and next at the bottom of a step; "next" is also how a step is skipped. */
export function StepFooter({ dossierId, step }: { dossierId: string; step: StartStep }) {
  const ts = useT().portfolioStart;
  const i = START_STEPS.indexOf(step);
  const prev = START_STEPS[i - 1];
  const next = START_STEPS[i + 1];
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      {prev ? (
        <Link
          to={startHref(dossierId, prev)}
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {ts.previous}
        </Link>
      ) : (
        <span />
      )}
      <Link
        to={next ? startHref(dossierId, next) : `/portfolio/${encodeURIComponent(dossierId)}`}
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
      >
        {next ? ts.next : ts.done}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

/** Step 1: BDB, BKE or both, and the institution. */
export function TrackStep({ tracks, institution }: { tracks: Track[]; institution: string }) {
  const t = useT();
  const ts = t.portfolioStart;
  const label: Record<Track, string> = { bdb: t.portfolio.trackBdb, bke: t.portfolio.trackBke };
  return (
    <Card className="mt-6 p-5">
      <h2 className="text-lg font-medium text-slate-900">{ts.track.title}</h2>
      <Form method="post" className="mt-4 grid gap-4">
        <input type="hidden" name="intent" value="track" />
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">{t.portfolio.tracksLegend}</legend>
          <div className="mt-2 space-y-2">
            {TRACKS.map((tr) => (
              <label key={tr} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  name="tracks"
                  value={tr}
                  defaultChecked={tracks.includes(tr)}
                />
                {label[tr]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="start-institution">{ts.track.institution}</Label>
          <Input
            id="start-institution"
            name="institution"
            defaultValue={institution}
            maxLength={LIMITS.name}
          />
        </div>
        <div>
          <Button type="submit" variant="secondary">
            {ts.track.save}
          </Button>
        </div>
      </Form>
    </Card>
  );
}

/**
 * Step 2, after the framework is in: what was found, only the criteria that are not word for word
 * in the form (each with a link to check it), the rest one fold away, and the confirm button.
 */
export function FrameworkSummary({
  dossierId,
  framework,
  confirmed,
}: {
  dossierId: string;
  framework: Pick<Framework, "outcomes" | "provisional">;
  confirmed: boolean;
}) {
  const t = useT();
  const ts = t.portfolioStart.framework;
  const base = `/portfolio/${encodeURIComponent(dossierId)}/framework`;
  const all = framework.outcomes.flatMap((o) =>
    o.criteria.map((c, i) => ({
      ...c,
      label: fmt(ts.criterion, { outcome: o.code || o.title, n: i + 1 }),
    })),
  );
  const doubt = all.filter((c) => c.unverified);
  const rest = all.filter((c) => !c.unverified);
  const literal = rest.length === 1 ? ts.checkOne : ts.check;
  return (
    <Card className="mt-6 p-5">
      <h2 className="text-lg font-medium text-slate-900">{ts.title}</h2>
      <p className="mt-1 text-sm text-slate-700">
        {fmt(ts.found, { outcomes: framework.outcomes.length, criteria: all.length })}
      </p>
      {!framework.provisional && (
        <p className="mt-1 text-sm text-slate-700">
          {doubt.length === 0 ? ts.allVerbatim : fmt(literal, { n: rest.length, m: doubt.length })}
        </p>
      )}
      {doubt.length > 0 && (
        <ul aria-label={ts.checkLabel} className="mt-2 space-y-2">
          {doubt.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm"
            >
              <span className="min-w-0 text-slate-800">
                <span className="font-medium">{c.label}:</span> {c.text}
              </span>
              <Link
                to={`${base}#c-${c.id}-text`}
                aria-label={`${ts.checkLink}: ${c.label}`}
                className={linkClass}
              >
                {ts.checkLink}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-slate-800">
            {fmt(ts.others, { n: rest.length })}
          </summary>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {rest.map((c) => (
              <li key={c.id}>
                <span className="font-medium">{c.label}:</span> {c.text}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-3 text-sm text-slate-700">
        {confirmed ? ts.confirmed : t.portfolio.frameworkNotConfirmed}{" "}
        <Link to={base} className={linkClass}>
          {ts.review}
        </Link>
      </p>
      {!confirmed && all.length > 0 && (
        <Form method="post" className="mt-3">
          <input type="hidden" name="intent" value="confirm" />
          <Button type="submit">{t.portfolio.framework.confirm}</Button>
        </Form>
      )}
    </Card>
  );
}

/** Step 3: write yourself with the coach reading along, or let it make a first draft. */
export function ModeStep({ coachMode }: { coachMode: DossierData["coachMode"] }) {
  const ts = useT().portfolioStart.mode;
  const options = [
    ["coach", ts.coach, ts.coachHint],
    ["draft", ts.draft, ts.draftHint],
  ] as const;
  return (
    <Card className="mt-6 p-5">
      <Form method="post" className="grid gap-4">
        <input type="hidden" name="intent" value="coachMode" />
        <fieldset aria-describedby="start-mode-intro">
          <legend className="text-lg font-medium text-slate-900">{ts.title}</legend>
          <p id="start-mode-intro" className="mt-1 text-sm text-slate-600">
            {ts.intro}
          </p>
          <div className="mt-3 grid gap-2">
            {options.map(([value, label, hint]) => (
              <label
                key={value}
                className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm has-[:checked]:border-violet-600 has-[:checked]:bg-violet-50"
              >
                <input
                  type="radio"
                  name="mode"
                  value={value}
                  defaultChecked={coachMode === value}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium text-slate-900">{label}</span>
                  <span className="block text-slate-600">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <Button type="submit" variant="secondary">
            {ts.save}
          </Button>
        </div>
      </Form>
    </Card>
  );
}

/** Step 4: the hand-in date and the hours a day, for the day plan. */
export function PlanningStep({
  deadline,
  daysLeft,
  hoursPerDay,
}: {
  deadline?: string;
  daysLeft?: number;
  hoursPerDay?: number;
}) {
  const ts = useT().portfolioStart.planning;
  return (
    <Card className="mt-6 p-5">
      <h2 className="text-lg font-medium text-slate-900">{ts.title}</h2>
      <Form method="post" className="mt-4 grid gap-3">
        <input type="hidden" name="intent" value="deadline" />
        <div className="max-w-xs">
          <Label htmlFor="start-deadline">{ts.date}</Label>
          <Input
            id="start-deadline"
            name="deadline"
            type="date"
            defaultValue={deadline ?? ""}
            aria-describedby="start-deadline-help"
          />
          <HelpText id="start-deadline-help">{ts.dateHelp}</HelpText>
        </div>
        <div className="max-w-xs">
          <Label htmlFor="start-hours">{ts.hours}</Label>
          <Input
            id="start-hours"
            name="hoursPerDay"
            type="number"
            inputMode="numeric"
            min={1}
            max={LIMITS.hoursPerDay}
            defaultValue={hoursPerDay ?? ""}
            aria-describedby="start-hours-help"
          />
          <HelpText id="start-hours-help">
            {fmt(ts.hoursHelp, { n: DEFAULT_HOURS_PER_DAY })}
          </HelpText>
        </div>
        <div>
          <Button type="submit" variant="secondary">
            {ts.save}
          </Button>
        </div>
      </Form>
      {deadline && daysLeft !== undefined && (
        <DeadlineNote deadline={deadline} daysLeft={daysLeft} className="mt-3" />
      )}
    </Card>
  );
}

/** "Inleveren op …: nog n dagen", or that the date has passed. */
export function DeadlineNote({
  deadline,
  daysLeft: n,
  className = "",
}: {
  deadline: string;
  /** From the loader (`daysUntil`), so server and browser agree. */
  daysLeft: number;
  className?: string;
}) {
  const ts = useT().portfolioStart.planning;
  const locale = useLocale();
  // Noon UTC: the same calendar day in every Dutch or English time zone.
  const date = fmtDate(`${deadline}T12:00:00Z`, locale);
  const text =
    n > 0
      ? fmt(ts.daysLeft, { date, n })
      : n === 0
        ? fmt(ts.dueToday, { date })
        : fmt(ts.overdue, { date });
  return <p className={cn("text-sm text-slate-700", className)}>{text}</p>;
}
