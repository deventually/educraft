/**
 * The design on one page (design routes, steps 2 and 3): the lessons and tests per course week,
 * each as a card, those without a week at the end, and below them adding a lesson or a test.
 * The current week stands out. With disciplines, the board shows one discipline at a time.
 * A card is closed to read and opens to edit (new design, stuk 8); the board keeps which are open.
 */
import { useId, useState } from "react";
import { Form } from "react-router";
import { ACTIVITY_KINDS, type CourseData } from "~/lib/courses/types";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { activePart, type CopyTarget } from "~/lib/courses/cards";
import { isCourse } from "~/lib/courses/place";
import { canAdd, sizeShape } from "~/lib/courses/size";
import { forDiscipline, weekPlan } from "~/lib/courses/weekPlan";
import { type CourseTools, NO_COURSE_TOOLS } from "~/lib/registry/courseActions";
import { Button, Card, Input, Label, Select } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import { AssessmentForm, TestCard } from "./AssessmentsSection";
import { NumberField, OutcomeChecks, WeekLabel } from "./fields";
import { LessonCard, type WeekWork } from "./LessonCard";
import { useOpenCards } from "./useOpenCards";

/** A new lesson or assignment; once added, its card is where it changes. */
function ActivityForm({ data }: { data: CourseData }) {
  const t = useT();
  const a = t.courses.activities;
  const id = useId();
  return (
    <Form method="post" className="space-y-3">
      <input type="hidden" name="intent" value="add-activity" />
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Label htmlFor={`${id}-title`}>{t.courses.title}</Label>
          <Input
            id={`${id}-title`}
            name="title"
            required
            maxLength={COURSE_LIMITS.title}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor={`${id}-kind`}>{t.courses.kind}</Label>
          <Select id={`${id}-kind`} name="kind" defaultValue="lesson" className="mt-1">
            {ACTIVITY_KINDS.map((k) => (
              <option key={k} value={k}>
                {a.kinds[k]}
              </option>
            ))}
          </Select>
        </div>
        {sizeShape(data.size).weeks && (
          <NumberField id={`${id}-week`} name="week" label={t.courses.week} />
        )}
        <NumberField id={`${id}-hours`} name="hours" label={t.courses.hours} />
      </div>
      <div>
        <Label htmlFor={`${id}-goal`}>{a.goal}</Label>
        <Input
          id={`${id}-goal`}
          name="goal"
          maxLength={COURSE_LIMITS.goal}
          aria-describedby={`${id}-goal-hint`}
          className="mt-1"
        />
        <p id={`${id}-goal-hint`} className="mt-1 text-xs text-slate-500">
          {a.goalHint}
        </p>
      </div>
      {data.disciplines?.length ? (
        <div className="max-w-xs">
          <Label htmlFor={`${id}-discipline`}>{a.discipline}</Label>
          <Select id={`${id}-discipline`} name="disciplineId" defaultValue="" className="mt-1">
            <option value="">{a.disciplineNone}</option>
            {data.disciplines.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <OutcomeChecks
        legend={a.outcomesLegend}
        name="outcomeIds"
        outcomes={data.outcomes}
        checked={[]}
      />
      <Button type="submit" size="sm">
        {a.add}
      </Button>
    </Form>
  );
}

export function ActivitiesSection({
  data,
  courseId,
  tools = NO_COURSE_TOOLS,
  work = [],
  weekDates,
  currentWeek = null,
  ai = false,
  targets = [],
  detach = false,
}: {
  data: CourseData;
  courseId?: string;
  /** The tool buttons per kind of item ("Verdiep met"). */
  tools?: CourseTools;
  /** The work kept with this course; each card shows what was made for it. */
  work?: WeekWork[];
  /** The Monday of each course week, or null without a start date (P22.1). */
  weekDates?: string[] | null;
  /** The course week today falls in, or null. */
  currentWeek?: number | null;
  /** The AI can propose the methods of a lesson. */
  ai?: boolean;
  /** Where "Kopiëren naar" on a card can go: the other designs the teacher may change. */
  targets?: CopyTarget[];
  /** The teacher owns or co-owns the course: a card or a workshop can be taken out (deel 6). */
  detach?: boolean;
}) {
  const t = useT();
  const m = t.courseTools;
  const id = useId();
  const disciplines = data.disciplines ?? [];
  const [disciplineId, setDisciplineId] = useState("");
  const plan = forDiscipline(weekPlan(data), disciplineId || null);
  // A workshop, single lesson or single test has no weeks: one list (design routes, step 6).
  const shape = sizeShape(data.size);
  const adding = canAdd(data);
  const all = [...plan.weeks.flatMap((w) => w.items), ...plan.unscheduled];
  const groups = shape.weeks
    ? [
        ...plan.weeks.map((w) => ({
          key: `w${w.week}`,
          title: <WeekLabel week={w.week} weekDates={weekDates} />,
          items: w.items,
          current: w.week === currentWeek,
        })),
        ...(plan.unscheduled.length > 0
          ? [{ key: "none", title: <>{m.unscheduled}</>, items: plan.unscheduled, current: false }]
          : []),
      ]
    : all.length > 0
      ? [{ key: "all", title: <>{m.parts}</>, items: all, current: false }]
      : [];
  const title = data.size && data.size !== "course" ? m.sizeTitle[data.size] : m.title;
  const cards = useOpenCards(
    data.activities.map((a) => a.id).concat(data.assessments.map((a) => a.id)),
  );
  const card = (item: (typeof groups)[number]["items"][number]) => {
    const open = cards.isOpen(item.id);
    const onToggle = () => cards.toggle(item.id);
    if (item.kind === "assessment") {
      const test = data.assessments.find((a) => a.id === item.id);
      return test ? (
        <TestCard
          key={item.id}
          courseId={courseId ?? ""}
          data={data}
          assessment={test}
          tools={tools.assessment}
          targets={targets}
          detach={detach && isCourse(data)}
          open={open}
          onToggle={onToggle}
        />
      ) : null;
    }
    const lesson = data.activities.find((a) => a.id === item.id);
    return lesson ? (
      <LessonCard
        key={item.id}
        courseId={courseId}
        data={data}
        lesson={lesson}
        work={work.filter((w) => w.itemId === lesson.id)}
        tools={tools.activity}
        ai={ai}
        targets={targets}
        detach={detach && isCourse(data)}
        open={open}
        onToggle={onToggle}
      />
    ) : null;
  };
  /** "2 lessen · 1 toets": what a week holds, next to its heading; an inactive card does not count. */
  const count = (items: (typeof groups)[number]["items"]) => {
    const w = m.weekCount;
    const active = activePart(data);
    const n = (k: "lesson" | "assignment" | "test") =>
      items.filter((i) =>
        k === "test"
          ? active.assessments.some((a) => a.id === i.id)
          : active.activities.find((a) => a.id === i.id)?.kind === k,
      ).length;
    const part = (k: number, one: string, many: string) =>
      k === 0 ? null : k === 1 ? one : fmt(many, { n: k });
    return [
      part(n("lesson"), w.lesson, w.lessons),
      part(n("assignment"), w.assignment, w.assignments),
      part(n("test"), w.test, w.tests),
    ]
      .filter(Boolean)
      .join(" · ");
  };
  return (
    <section id="course-board" aria-labelledby={id} className="scroll-mt-20">
      <h2 id={id} className="font-display text-xl font-semibold text-slate-900">
        {title}
      </h2>
      <p className="mt-1 max-w-[65ch] text-sm text-slate-600">{m.intro}</p>
      {disciplines.length > 0 && (
        <div className="mt-3 max-w-xs">
          <Label htmlFor={`${id}-discipline`}>{m.discipline}</Label>
          <Select
            id={`${id}-discipline`}
            value={disciplineId}
            onChange={(e) => setDisciplineId(e.target.value)}
            className="mt-1"
          >
            <option value="">{m.allDisciplines}</option>
            {disciplines.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      {groups.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white/60 px-4 py-6 text-center text-sm text-slate-600">
          {m.empty}
        </p>
      ) : (
        <ol className="mt-5 list-none space-y-7 p-0">
          {groups.map((g) => (
            <li key={g.key} aria-current={g.current ? "date" : undefined}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="font-display text-xl font-semibold text-slate-900">{g.title}</h3>
                <span className="text-sm text-slate-600">{count(g.items)}</span>
                {g.current && (
                  <span className="self-center rounded-full bg-lime px-2.5 py-0.5 text-xs font-semibold text-lime-ink">
                    {m.thisWeek}
                  </span>
                )}
              </div>
              <ul className="mt-3 grid list-none gap-3 p-0">{g.items.map(card)}</ul>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-6 grid gap-3">
        {adding.lessons && (
          <Card className="p-4">
            <h3 className="mb-3 font-medium text-slate-900">{m.add.lesson}</h3>
            <ActivityForm data={data} />
          </Card>
        )}
        {adding.tests && (
          <Card className="p-4">
            <h3 className="mb-3 font-medium text-slate-900">{m.add.test}</h3>
            <AssessmentForm data={data} />
          </Card>
        )}
      </div>
    </section>
  );
}
