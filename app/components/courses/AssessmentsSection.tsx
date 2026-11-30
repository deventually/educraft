import { useId } from "react";
import { Form } from "react-router";
import { effectiveCoverage } from "~/lib/courses/alignment";
import { bloomLabel } from "~/lib/courses/bloom";
import { ASSESSMENT_KINDS, type Assessment, type CourseData } from "~/lib/courses/types";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { Button, Input, Label, Select } from "~/components/ui";
import type { ToolRef } from "~/lib/registry/courseActions";
import { useLocale, useT } from "~/lib/i18n/useT";
import { BloomSelect, MetaLine, NumberField, useOutcomeName, WeekLabel } from "./fields";
import { DeepenWith } from "./DeepenWith";
import { ItemActions } from "./ItemActions";
import { ItemsMatrix } from "./ItemsMatrix";
import { TestDocuments } from "./TestDocuments";

function CoverageFields({ data, assessment }: { data: CourseData; assessment?: Assessment }) {
  const t = useT();
  const outcomeName = useOutcomeName();
  const id = useId();
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-800">
        {t.courses.assessments.coverageLegend}
      </legend>
      {data.outcomes.length === 0 ? (
        <p className="mt-1 text-sm text-slate-600">{t.courses.noOutcomesYet}</p>
      ) : (
        <div className="mt-2 space-y-2">
          {data.outcomes.map((o, i) => {
            const covered = assessment?.coverage.find((c) => c.outcomeId === o.id);
            return (
              <div key={o.id} className="grid gap-2 sm:grid-cols-[1fr_14rem] sm:items-end">
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    name="coverage"
                    value={o.id}
                    defaultChecked={!!covered}
                    className="mt-1"
                  />
                  <span>
                    <strong className="font-medium">{outcomeName(i)}</strong> {o.text}
                  </span>
                </label>
                <BloomSelect
                  id={`${id}-bloom-${i}`}
                  name={`bloom:${o.id}`}
                  value={covered?.bloom}
                  label={`${t.courses.bloomLabel} ${outcomeName(i)}`}
                />
              </div>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

export function AssessmentForm({
  data,
  assessment,
}: {
  data: CourseData;
  assessment?: Assessment;
}) {
  const t = useT();
  const a = t.courses.assessments;
  const id = useId();
  return (
    <Form method="post" className="space-y-3">
      <input
        type="hidden"
        name="intent"
        value={assessment ? "update-assessment" : "add-assessment"}
      />
      {assessment && <input type="hidden" name="id" value={assessment.id} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div>
          <Label htmlFor={`${id}-title`}>{t.courses.title}</Label>
          <Input
            id={`${id}-title`}
            name="title"
            required
            maxLength={COURSE_LIMITS.title}
            defaultValue={assessment?.title}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor={`${id}-kind`}>{t.courses.kind}</Label>
          <Select
            id={`${id}-kind`}
            name="kind"
            defaultValue={assessment?.kind ?? "summative"}
            className="mt-1"
          >
            {ASSESSMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {a.kinds[k]}
              </option>
            ))}
          </Select>
        </div>
        <NumberField
          id={`${id}-week`}
          name="week"
          label={t.courses.week}
          value={assessment?.week}
        />
        <NumberField
          id={`${id}-weight`}
          name="weight"
          label={a.weight}
          value={assessment?.weight}
          hint={a.weightHint}
        />
        <NumberField
          id={`${id}-hours`}
          name="hours"
          label={t.courses.hours}
          value={assessment?.hours}
        />
      </div>
      <div className="sm:max-w-xs">
        <Label htmlFor={`${id}-supervised`}>{a.supervised}</Label>
        <Select
          id={`${id}-supervised`}
          name="supervised"
          defaultValue={
            assessment?.supervised === undefined ? "" : assessment.supervised ? "yes" : "no"
          }
          aria-describedby={`${id}-supervised-hint`}
          className="mt-1"
        >
          <option value="">{a.supervisedOptions.unset}</option>
          <option value="yes">{a.supervisedOptions.yes}</option>
          <option value="no">{a.supervisedOptions.no}</option>
        </Select>
        <p id={`${id}-supervised-hint`} className="mt-1 text-xs text-slate-500">
          {a.supervisedHint}
        </p>
      </div>
      {assessment?.items?.length ? (
        <p className="text-sm text-slate-600">{t.courses.items.coverageFromItems}</p>
      ) : (
        <CoverageFields data={data} assessment={assessment} />
      )}
      <Button type="submit" size="sm" variant={assessment ? "secondary" : "primary"}>
        {assessment ? t.courses.save : a.add}
      </Button>
    </Form>
  );
}

/**
 * One test as a card on the design (design routes, step 3): what it is, when, what it tests,
 * the tools to deepen it, its question matrix and its documents. Changes go through "Bewerken".
 */
export function TestCard({
  courseId,
  data,
  assessment: as,
  weekDates,
  tools = [],
}: {
  courseId: string;
  data: CourseData;
  assessment: Assessment;
  /** The Monday of each course week, or null without a start date (P22.1). */
  weekDates?: string[] | null;
  tools?: ToolRef[];
}) {
  const t = useT();
  const locale = useLocale();
  const a = t.courses.assessments;
  const outcomeName = useOutcomeName();
  const nameOf = (outcomeId: string) =>
    outcomeName(data.outcomes.findIndex((o) => o.id === outcomeId));
  return (
    <li
      id={`item-${as.id}`}
      className="scroll-mt-20 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm"
    >
      <p className="text-xs font-medium tracking-wide text-brass-600 uppercase">
        {a.kinds[as.kind]}
      </p>
      <h4 className="font-medium text-slate-900">{as.title}</h4>
      <p className="text-sm text-slate-600">
        <MetaLine
          parts={[
            as.week !== undefined ? (
              <WeekLabel key="week" week={as.week} weekDates={weekDates} />
            ) : null,
            as.weight !== undefined ? `${as.weight}%` : null,
            as.supervised === undefined ? null : a.supervisedMeta[as.supervised ? "true" : "false"],
            as.hours !== undefined ? `${as.hours} ${t.courses.hours.toLowerCase()}` : null,
            effectiveCoverage(as)
              .map(
                (c) => nameOf(c.outcomeId) + (c.bloom ? ` (${bloomLabel(c.bloom, locale)})` : ""),
              )
              .join(", ") || null,
          ]}
        />
      </p>
      <DeepenWith tools={tools} courseId={courseId} itemId={as.id} itemTitle={as.title} />
      <ItemActions name={as.title} removeIntent="remove-assessment" id={as.id}>
        <AssessmentForm data={data} assessment={as} />
      </ItemActions>
      <ItemsMatrix data={data} assessment={as} />
      <TestDocuments courseId={courseId} data={data} assessment={as} />
    </li>
  );
}
