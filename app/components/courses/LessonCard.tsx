/**
 * One lesson or assignment as a card on the design (design routes, step 3; new design, stuk 8).
 * Closed it reads: kind, where, what it contributes to, the goal, the time bar and the material
 * made for it, with "Geef deze les". Open it edits: the fields, the methods and the tools.
 * The goal, the week, the place and the outcomes save themselves; title, kind, hours and the
 * discipline wait under "Meer" in the same form, so every save sends the whole lesson.
 */
import { useId } from "react";
import { Link } from "react-router";
import { Play } from "lucide-react";
import { AutoSaveForm } from "~/components/admin/AutoSaveForm";
import { Input, Label, Select, Textarea } from "~/components/ui";
import { ACTIVITY_KINDS, type Activity, type CourseData, LESSON_PLACES } from "~/lib/courses/types";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { sizeShape } from "~/lib/courses/size";
import { weekChoices } from "~/lib/courses/weekPlan";
import type { ToolRef } from "~/lib/registry/courseActions";
import { fmt } from "~/lib/i18n/format";
import { type LocalizedText, loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { acceptsCard, type CopyTarget } from "~/lib/courses/cards";
import { CardActions } from "./CardActions";
import { DeepenWith } from "./DeepenWith";
import { NumberField, OutcomeChecks, useOutcomeName } from "./fields";
import { OriginTags } from "./CardOrigin";
import { BlockTag, ItemCard, Tag } from "./ItemCard";
import { LessonMethods } from "./LessonMethods";
import { LessonTimeline } from "./LessonTimeline";
import { MethodPicker } from "./MethodPicker";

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
  work = [],
  tools = [],
  ai = false,
  targets = [],
  detach = false,
  open,
  onToggle,
}: {
  /** Without it (a card outside a course page) the tool buttons stay away. */
  courseId?: string;
  data: CourseData;
  lesson: Activity;
  /** The work made for this lesson. */
  work?: WeekWork[];
  tools?: ToolRef[];
  /** The AI can propose the methods of a lesson. */
  ai?: boolean;
  /** Where "Kopiëren naar" can go: the other designs the teacher may change. */
  targets?: CopyTarget[];
  /** The teacher manages this course: "Losmaken" takes the card (or its workshop) out. */
  detach?: boolean;
  /** The card is open to edit (the board keeps this). */
  open: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const c = t.courseTools.card;
  const a = t.courses.activities;
  const outcomeName = useOutcomeName();
  const isLesson = lesson.kind === "lesson";
  const discipline = data.disciplines?.find((d) => d.id === lesson.disciplineId);
  const lessonMinutes = data.schedule?.sessionMinutes;
  return (
    <ItemCard
      itemId={lesson.id}
      title={lesson.title}
      eyebrow={a.kinds[lesson.kind]}
      tags={
        <>
          <BlockTag data={data} blockId={lesson.blockId} />
          <OriginTags card={lesson} />
          {lesson.place && <Tag>{c.places[lesson.place]}</Tag>}
          {lesson.hours !== undefined && (
            <Tag>{`${lesson.hours} ${t.courses.hours.toLowerCase()}`}</Tag>
          )}
          {discipline && <Tag>{discipline.name}</Tag>}
          {data.outcomes.map((o, i) =>
            lesson.outcomeIds.includes(o.id) ? (
              <Tag key={o.id} line>
                {outcomeName(i)}
              </Tag>
            ) : null,
          )}
        </>
      }
      lead={lesson.goal}
      actions={isLesson && (lesson.methods?.length ?? 0) > 0 && <TeachLink lesson={lesson} />}
      read={
        <>
          {isLesson && <LessonTimeline lesson={lesson} lessonMinutes={lessonMinutes} />}
          <LessonWork work={work} />
        </>
      }
      open={open}
      onToggle={onToggle}
      inactive={lesson.inactive}
    >
      <LessonDetails data={data} lesson={lesson} />
      {isLesson && (
        <div className="grid gap-3">
          <LessonMethods lesson={lesson} ai={ai} lessonMinutes={lessonMinutes} />
          <MethodPicker lessonId={lesson.id} lessonTitle={lesson.title} />
        </div>
      )}
      {courseId && (
        <DeepenWith tools={tools} courseId={courseId} itemId={lesson.id} itemTitle={lesson.title} />
      )}
      <CardActions
        cardId={lesson.id}
        title={lesson.title}
        kind="activity"
        inactive={lesson.inactive}
        canDuplicate={acceptsCard(data, "activity")}
        targets={targets}
        detach={detach ? (lesson.blockId ? "block" : "card") : undefined}
      />
    </ItemCard>
  );
}

/** "Geef deze les": into lesson mode, on a lesson that has methods. Lime: it starts the "now". */
function TeachLink({ lesson }: { lesson: Activity }) {
  const t = useT();
  return (
    <Link
      to={`lessons/${encodeURIComponent(lesson.id)}/teach`}
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-lime px-3.5 text-sm font-semibold text-lime-ink hover:bg-lime-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
    >
      <Play className="size-3.5 fill-current" aria-hidden />
      {t.lessonMode.entry}
      <span className="sr-only">: {lesson.title}</span>
    </Link>
  );
}

/** A choice as a pill around its own radio; chosen is the dot and a soft lime fill. */
const PILL =
  "flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-slate-400 bg-white px-3.5 text-sm font-medium text-slate-800 has-checked:border-violet-600 has-checked:bg-lime-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet-600";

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
          <div className="mt-1 flex flex-wrap gap-2">
            {(["", ...LESSON_PLACES] as const).map((p) => (
              <label key={p || "unsaid"} className={PILL}>
                <input
                  type="radio"
                  name="place"
                  value={p}
                  defaultChecked={(lesson.place ?? "") === p}
                  className="accent-violet-600"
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
        <summary className="cursor-pointer text-sm font-semibold text-slate-700 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-violet-600">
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
