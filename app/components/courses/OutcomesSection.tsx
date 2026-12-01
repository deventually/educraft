import { useId } from "react";
import { Form } from "react-router";
import type { CourseData, LearningOutcome } from "~/lib/courses/types";
import type { DomainPack } from "~/lib/context/packs";
import { packTagLines, TAG_PREFIX } from "~/lib/courses/packTags";
import { fmt } from "~/lib/i18n/format";
import { loc } from "~/lib/i18n/localized";
import { bloomLabel } from "~/lib/courses/bloom";
import { effectiveCoverage } from "~/lib/courses/alignment";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { Button, Label, Select, Textarea } from "~/components/ui";
import { useLocale, useT } from "~/lib/i18n/useT";
import { BloomSelect, useOutcomeName } from "./fields";
import { ItemActions } from "./ItemActions";
import { ItemTools } from "./ItemTools";
import type { ToolRef } from "~/lib/registry/courseActions";

/** The pack's fields for one outcome (P21.6): checkboxes per multiselect, a select otherwise. */
function PackTagFields({ pack, outcome }: { pack: DomainPack; outcome?: LearningOutcome }) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const tags = outcome?.packTags ?? {};
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        {fmt(t.courses.outcomes.tagsSource, { source: loc(pack.source, locale) })}
      </p>
      {pack.fields.map((field) => {
        const name = TAG_PREFIX + field.key;
        const value = tags[field.key];
        const label = loc(field.label, locale);
        if (field.type === "multiselect") {
          const picked = new Set(Array.isArray(value) ? value : []);
          return (
            <fieldset key={field.key}>
              <legend className="text-sm font-medium text-slate-800">{label}</legend>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {field.options?.map((o) => (
                  <label key={o.value} className="flex items-center gap-1.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      name={name}
                      value={o.value}
                      defaultChecked={picked.has(o.value)}
                    />
                    {loc(o.label, locale)}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }
        const options =
          field.type === "level"
            ? Array.from({ length: field.levelMax ?? 1 }, (_, i) => ({
                value: String(i + 1),
                label: String(i + 1),
              }))
            : (field.options ?? []).map((o) => ({ value: o.value, label: loc(o.label, locale) }));
        return (
          <div key={field.key} className="sm:w-60">
            <Label htmlFor={`${id}-${field.key}`}>{label}</Label>
            <Select
              id={`${id}-${field.key}`}
              name={name}
              defaultValue={value === undefined || Array.isArray(value) ? "" : String(value)}
              className="mt-1"
            >
              <option value="">{t.courses.outcomes.tagNone}</option>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        );
      })}
    </div>
  );
}

function OutcomeForm({ outcome, pack }: { outcome?: LearningOutcome; pack?: DomainPack }) {
  const t = useT();
  const id = useId();
  return (
    <Form method="post" className="space-y-3">
      <input type="hidden" name="intent" value={outcome ? "update-outcome" : "add-outcome"} />
      {outcome && <input type="hidden" name="id" value={outcome.id} />}
      <div>
        <Label htmlFor={`${id}-text`}>{t.courses.outcomes.text}</Label>
        <Textarea
          id={`${id}-text`}
          name="text"
          required
          rows={2}
          maxLength={COURSE_LIMITS.text}
          defaultValue={outcome?.text}
          className="mt-1"
        />
      </div>
      <div className="sm:w-60">
        <BloomSelect
          id={`${id}-bloom`}
          name="bloom"
          value={outcome?.bloom}
          label={t.courses.bloomLabel}
        />
      </div>
      <div>
        <Label htmlFor={`${id}-criteria`}>{t.courseDocuments.criteria.label}</Label>
        <Textarea
          id={`${id}-criteria`}
          name="criteria"
          rows={3}
          defaultValue={(outcome?.criteria ?? [])
            .map((c) => (c.code ? `${c.code}: ${c.text}` : c.text))
            .join("\n")}
          aria-describedby={`${id}-criteria-hint`}
          className="mt-1"
        />
        <p id={`${id}-criteria-hint`} className="mt-1 text-xs text-slate-500">
          {t.courseDocuments.criteria.hint}
        </p>
      </div>
      {pack && <PackTagFields pack={pack} outcome={outcome} />}
      <Button type="submit" size="sm" variant={outcome ? "secondary" : "primary"}>
        {outcome ? t.courses.save : t.courses.outcomes.add}
      </Button>
    </Form>
  );
}

/** Where an outcome comes back in the design: in how many lessons and tests (step 2). */
function OutcomeUse({ data, outcomeId }: { data: CourseData; outcomeId: string }) {
  const u = useT().courseTools.outcomeUse;
  const lessons = data.activities.filter((a) => a.outcomeIds.includes(outcomeId)).length;
  const tests = data.assessments.filter((a) =>
    effectiveCoverage(a).some((c) => c.outcomeId === outcomeId),
  ).length;
  const say = (n: number, none: string, one: string, many: string) =>
    n === 0 ? none : n === 1 ? one : fmt(many, { n });
  return (
    <p className={lessons && tests ? "text-sm text-slate-600" : "text-sm text-amber-800"}>
      {say(lessons, u.noLesson, u.lesson, u.lessons)} · {say(tests, u.noTest, u.test, u.tests)}
    </p>
  );
}

export function OutcomesSection({
  data,
  pack,
  courseId,
  tools = [],
}: {
  data: CourseData;
  pack?: DomainPack;
  /** With it, every outcome shows its tool buttons (P27.4). */
  courseId?: string;
  tools?: ToolRef[];
}) {
  const t = useT();
  const locale = useLocale();
  const outcomeName = useOutcomeName();
  const id = useId();
  return (
    <section
      id="course-outcomes"
      aria-labelledby={id}
      className="scroll-mt-20 rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 id={id} className="font-display text-lg font-semibold text-slate-900">
        {t.courses.outcomes.title}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{t.courses.outcomes.intro}</p>
      {data.outcomes.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">{t.courses.outcomes.empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200">
          {data.outcomes.map((o, i) => (
            <li key={o.id} className="grid gap-1 py-3">
              <p className="font-medium text-slate-900">
                <strong className="mr-1.5 inline-flex rounded-md bg-slate-900 px-1.5 py-px align-[1px] text-xs font-semibold text-white">
                  {outcomeName(i)}
                </strong>{" "}
                {o.text}
              </p>
              <OutcomeUse data={data} outcomeId={o.id} />
              {o.bloom && (
                <p className="text-sm text-slate-600">
                  {t.courses.bloomLabel}: {bloomLabel(o.bloom, locale)}
                </p>
              )}
              {o.criteria?.length ? (
                <ul
                  aria-label={`${t.courseDocuments.criteria.label} ${outcomeName(i)}`}
                  className="mt-1 list-disc pl-5 text-sm text-slate-600"
                >
                  {o.criteria.map((c) => (
                    <li key={`${c.code ?? ""}${c.text}`}>
                      {c.code && <strong className="font-medium">{c.code} </strong>}
                      {c.text}
                    </li>
                  ))}
                </ul>
              ) : null}
              {packTagLines(o.packTags, pack, (text) => loc(text, locale)).map((line) => (
                <p key={line} className="text-sm text-slate-600">
                  {line}
                </p>
              ))}
              {courseId && (
                <ItemTools
                  tools={tools}
                  courseId={courseId}
                  itemId={null}
                  itemTitle={outcomeName(i)}
                />
              )}
              <ItemActions name={outcomeName(i)} removeIntent="remove-outcome" id={o.id}>
                <OutcomeForm outcome={o} pack={pack} />
              </ItemActions>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 border-t border-slate-200 pt-4">
        <OutcomeForm pack={pack} />
      </div>
    </section>
  );
}
