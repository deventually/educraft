/**
 * One lesson or assignment as a card on the design (design routes, step 3): the goal, where and
 * when, what it contributes to, the methods, the material made for it and the tools to deepen it.
 * The goal, the week, the place and the outcomes save themselves; title, kind, hours and the
 * discipline wait under "Meer" in the same form, so every save sends the whole lesson.
 */
import { useId } from "react";
import { Form, Link } from "react-router";
import { AutoSaveForm } from "~/components/admin/AutoSaveForm";
import { Button, Input, Label, Select, Textarea } from "~/components/ui";
import { ACTIVITY_KINDS, type Activity, type CourseData, LESSON_PLACES } from "~/lib/courses/types";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { sizeShape } from "~/lib/courses/size";
import { weekChoices } from "~/lib/courses/weekPlan";
import type { ToolRef } from "~/lib/registry/courseActions";
import { fmt } from "~/lib/i18n/format";
import { type LocalizedText, loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { DeepenWith } from "./DeepenWith";
import { MetaLine, NumberField, OutcomeChecks, useOutcomeName, WeekLabel } from "./fields";
import { LessonMethods } from "./LessonMethods";
import { MethodPicker } from "./MethodPicker";
import { useMethodNames } from "./useMethodNames";

/** Linked work as a card needs it: at which item, made with which tool, when. */
export interface WeekWork {
  generationId: string;
  itemId: string | null;
  toolName: LocalizedText | string;
  createdAt: Date | string;
}

export function LessonCard({
  courseId,
  data,
  lesson,
  weekDates,
  work = [],
  tools = [],
  ai = false,
}: {
  /** Without it (a card outside a course page) the tool buttons stay away. */
  courseId?: string;
  data: CourseData;
  lesson: Activity;
  weekDates?: string[] | null;
  /** The work made for this lesson. */
  work?: WeekWork[];
  tools?: ToolRef[];
  /** The AI can propose the methods of a lesson. */
  ai?: boolean;
}) {
  const t = useT();
  const c = t.courseTools.card;
  const a = t.courses.activities;
  const names = useMethodNames();
  const outcomeName = useOutcomeName();
  const nameOf = (outcomeId: string) =>
    outcomeName(data.outcomes.findIndex((o) => o.id === outcomeId));
  const isLesson = lesson.kind === "lesson";
  const methods = lesson.methods ?? [];
  return (
    <li
      id={`item-${lesson.id}`}
      className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <p className="text-xs font-medium tracking-wide text-violet-700 uppercase">
        {a.kinds[lesson.kind]}
      </p>
      <h4 className="font-medium text-slate-900">{lesson.title}</h4>
      <p className="text-sm text-slate-600">
        <MetaLine
          parts={[
            lesson.week !== undefined ? (
              <WeekLabel key="week" week={lesson.week} weekDates={weekDates} />
            ) : null,
            lesson.place ? c.places[lesson.place] : null,
            lesson.hours !== undefined ? `${lesson.hours} ${t.courses.hours.toLowerCase()}` : null,
            methods.map((m) => names.method(m.methodId)).join(", ") || null,
            lesson.outcomeIds.map(nameOf).join(", ") || null,
          ]}
        />
      </p>
      <LessonDetails data={data} lesson={lesson} />
      {isLesson && (
        <>
          <LessonMethods lesson={lesson} ai={ai} lessonMinutes={data.schedule?.sessionMinutes} />
          <MethodPicker lessonId={lesson.id} lessonTitle={lesson.title} />
        </>
      )}
      <LessonWork work={work} />
      {courseId && (
        <DeepenWith tools={tools} courseId={courseId} itemId={lesson.id} itemTitle={lesson.title} />
      )}
      <Form method="post" className="mt-2">
        <input type="hidden" name="intent" value="remove-activity" />
        <input type="hidden" name="id" value={lesson.id} />
        <Button type="submit" size="sm" variant="ghost">
          {t.courses.remove}
          <span className="sr-only">: {lesson.title}</span>
        </Button>
      </Form>
    </li>
  );
}

/** The lesson's own fields, saved as they change (`update-activity` carries them all). */
function LessonDetails({ data, lesson }: { data: CourseData; lesson: Activity }) {
  const t = useT();
  const c = t.courseTools.card;
  const a = t.courses.activities;
  const id = useId();
  return (
    <AutoSaveForm
      intent="update-activity"
      hidden={{ id: lesson.id }}
      errorMessage={(code) => (typeof code === "string" ? code : undefined)}
      aria-label={fmt(c.details, { title: lesson.title })}
      className="mt-3 grid gap-3"
    >
      <p className="text-xs text-slate-500">{c.saves}</p>
      <div>
        <Label htmlFor={`${id}-goal`}>{a.goal}</Label>
        <Textarea
          id={`${id}-goal`}
          name="goal"
          rows={2}
          maxLength={COURSE_LIMITS.goal}
          defaultValue={lesson.goal}
          aria-describedby={`${id}-goal-hint`}
          className="mt-1"
        />
        <p id={`${id}-goal-hint`} className="mt-1 text-xs text-slate-500">
          {a.goalHint}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sizeShape(data.size).weeks && (
          <div>
            <Label htmlFor={`${id}-week`}>{c.moveTo}</Label>
            <Select
              id={`${id}-week`}
              name="week"
              defaultValue={lesson.week === undefined ? "" : String(lesson.week)}
              className="mt-1"
            >
              <option value="">{c.noWeek}</option>
              {weekChoices(data).map((w) => (
                <option key={w} value={w}>
                  {t.courses.week} {w}
                </option>
              ))}
            </Select>
          </div>
        )}
        <fieldset>
          <legend className="text-sm font-medium text-slate-800">{c.place}</legend>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {(["", ...LESSON_PLACES] as const).map((p) => (
              <label
                key={p || "unsaid"}
                className="flex items-center gap-1.5 text-sm text-slate-700"
              >
                <input
                  type="radio"
                  name="place"
                  value={p}
                  defaultChecked={(lesson.place ?? "") === p}
                />
                {c.places[p || "unsaid"]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <OutcomeChecks
        legend={c.outcomes}
        name="outcomeIds"
        outcomes={data.outcomes}
        checked={lesson.outcomeIds}
      />
      <details className="[&[open]>summary]:mb-3">
        <summary className="cursor-pointer text-sm font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500">
          {c.more}
          <span className="sr-only">: {lesson.title}</span>
        </summary>
        <MoreFields data={data} lesson={lesson} />
      </details>
    </AutoSaveForm>
  );
}

function MoreFields({ data, lesson }: { data: CourseData; lesson: Activity }) {
  const t = useT();
  const a = t.courses.activities;
  const id = useId();
  return (
    <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
      <div>
        <Label htmlFor={`${id}-title`}>{t.courses.title}</Label>
        <Input
          id={`${id}-title`}
          name="title"
          required
          maxLength={COURSE_LIMITS.title}
          defaultValue={lesson.title}
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor={`${id}-kind`}>{t.courses.kind}</Label>
        <Select id={`${id}-kind`} name="kind" defaultValue={lesson.kind} className="mt-1">
          {ACTIVITY_KINDS.map((k) => (
            <option key={k} value={k}>
              {a.kinds[k]}
            </option>
          ))}
        </Select>
      </div>
      <NumberField id={`${id}-hours`} name="hours" label={t.courses.hours} value={lesson.hours} />
      {data.disciplines?.length ? (
        <div>
          <Label htmlFor={`${id}-discipline`}>{a.discipline}</Label>
          <Select
            id={`${id}-discipline`}
            name="disciplineId"
            defaultValue={lesson.disciplineId ?? ""}
            className="mt-1"
          >
            <option value="">{a.disciplineNone}</option>
            {data.disciplines.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
    </div>
  );
}

/** "Materiaal": what was made for this lesson with the tools (a lesson plan, a differentiation…). */
function LessonWork({ work }: { work: WeekWork[] }) {
  const t = useT();
  const locale = useLocale();
  const m = t.courses.links;
  if (work.length === 0) return null;
  const dateLocale = locale === "en" ? "en-GB" : "nl-NL";
  return (
    <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
      <p className="font-medium text-slate-800">{t.courseTools.card.material}</p>
      <ul className="mt-1 list-none space-y-0.5 p-0 text-slate-700">
        {work.map((w) => (
          <li key={w.generationId}>
            {typeof w.toolName === "string" ? w.toolName : loc(w.toolName, locale)} ·{" "}
            {new Date(w.createdAt).toLocaleDateString(dateLocale, { dateStyle: "medium" })}
          </li>
        ))}
      </ul>
      <Link
        to="/projects"
        className="mt-1 inline-block font-medium text-violet-700 underline underline-offset-2 hover:text-violet-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
      >
        {m.openInWork}
      </Link>
    </div>
  );
}
