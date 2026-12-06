import { useId } from "react";
import { Form } from "react-router";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { sizeSettings } from "~/lib/courses/sizeSettings";
import { type CourseData, type CourseSize, HOURS_PER_EC } from "~/lib/courses/types";
import { plannedHours } from "./FindingsList";
import { SizeChoice } from "./SizeChoice";
import { Button, Card, Input, Label, Select } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { NumberField } from "./fields";

/**
 * The design's own details under settings: its name, context and form, and what its form asks
 * besides (`sizeSettings`): a course its EC and start date, a single test its study year and
 * examiners. A form the design does not fit is `refused`, with the reason.
 */
export function CourseSettings({
  courseId,
  name,
  contextProfileId,
  data,
  profiles,
  isOwner,
  refused,
}: {
  courseId: string;
  name: string;
  contextProfileId: string | null;
  /** Its EC, start date, size and planned hours. */
  data: CourseData;
  profiles: { id: string; name: string }[];
  /** Only the owner chooses the context profile; it is theirs. */
  isOwner: boolean;
  refused?: Partial<Record<CourseSize, string>>;
}) {
  const t = useT();
  const c = t.courses;
  const id = useId();
  const { ec, startDate } = data;
  const hours = plannedHours(data);
  const asks = new Set(sizeSettings(data.size).details);
  const m = t.courseDocuments.module;
  return (
    <section id="course-settings" aria-labelledby={id} className="scroll-mt-20">
      <h2 id={id} className="text-lg font-medium text-slate-900">
        {t.designForm.title[data.size ?? "course"]}
      </h2>
      <Card className="mt-3 p-4">
        <Form method="post" className="space-y-3">
          <input type="hidden" name="intent" value="settings" />
          <div className="grid gap-3 sm:grid-cols-[2fr_2fr_1fr]">
            <div>
              <Label htmlFor={`${id}-name`}>{c.name}</Label>
              <Input
                id={`${id}-name`}
                name="name"
                required
                maxLength={COURSE_LIMITS.title}
                defaultValue={name}
                className="mt-1"
              />
            </div>
            {isOwner ? (
              <div>
                <Label htmlFor={`${id}-profile`}>{c.profile}</Label>
                <Select
                  id={`${id}-profile`}
                  name="contextProfileId"
                  defaultValue={contextProfileId ?? ""}
                  className="mt-1"
                >
                  <option value="">{c.profileNone}</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : (
              <p className="self-end text-sm text-slate-600">{t.courseMembers.profileOwner}</p>
            )}
            {asks.has("ec") && (
              <NumberField
                id={`${id}-ec`}
                name="ec"
                label={c.settings.ec}
                value={ec}
                hint={c.settings.ecHint}
              />
            )}
          </div>
          {asks.has("studyYear") && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={`${id}-year`}>{m.studyYear}</Label>
                <Input
                  id={`${id}-year`}
                  name="studyYear"
                  maxLength={COURSE_LIMITS.code}
                  defaultValue={data.studyYear ?? ""}
                  aria-describedby={`${id}-year-hint`}
                  className="mt-1"
                />
                <p id={`${id}-year-hint`} className="mt-1 text-xs text-slate-500">
                  {m.studyYearHint}
                </p>
              </div>
              {asks.has("examiners") && (
                <div>
                  <Label htmlFor={`${id}-examiners`}>{m.examiners}</Label>
                  <Input
                    id={`${id}-examiners`}
                    name="examiners"
                    maxLength={COURSE_LIMITS.title}
                    defaultValue={data.examiners ?? ""}
                    className="mt-1"
                  />
                </div>
              )}
            </div>
          )}
          {asks.has("startDate") && (
            <div className="max-w-xs">
              <Label htmlFor={`${id}-start`}>{c.settings.startDate}</Label>
              <Input
                id={`${id}-start`}
                name="startDate"
                type="date"
                defaultValue={startDate ?? ""}
                aria-describedby={`${id}-start-hint`}
                className="mt-1"
              />
              <p id={`${id}-start-hint`} className="mt-1 text-xs text-slate-500">
                {c.settings.startDateHint}
              </p>
              {startDate && (
                <p className="mt-2 text-sm">
                  <a
                    href={`/courses/${courseId}/calendar.ics`}
                    download
                    aria-describedby={`${id}-calendar-hint`}
                    className="font-medium text-violet-700 underline underline-offset-2"
                  >
                    {c.settings.calendar}
                  </a>
                  <span id={`${id}-calendar-hint`} className="block text-xs text-slate-500">
                    {c.settings.calendarHint}
                  </span>
                </p>
              )}
            </div>
          )}
          <SizeChoice legend={c.size.settings} value={data.size} refused={refused} />
          {asks.has("ec") && ec !== undefined && (
            <p className="text-sm text-slate-600">
              {fmt(c.settings.planned, { hours, budget: ec * HOURS_PER_EC })}
            </p>
          )}
          <Button type="submit" size="sm" variant="secondary">
            {c.save}
          </Button>
        </Form>
      </Card>
    </section>
  );
}
