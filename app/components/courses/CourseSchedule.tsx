import { useId } from "react";
import { Form } from "react-router";
import { sizeSettings } from "~/lib/courses/sizeSettings";
import {
  type CourseSchedule as Schedule,
  type CourseSize,
  DELIVERY_MODES,
} from "~/lib/courses/types";
import { Button, Card, Label, Select } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";
import { NumberField } from "./fields";

/**
 * The design's rhythm, filled in once: for a course its weeks, sessions, their length, group and
 * delivery mode; for a workshop or a single lesson only its length, group and delivery mode
 * (`sizeSettings`); a single test has none. All optional and generic: programmes and schools
 * differ. Tools opened from a lesson read it.
 */
export function CourseSchedule({ schedule, size }: { schedule?: Schedule; size?: CourseSize }) {
  const t = useT();
  const s = t.courses.schedule;
  const id = useId();
  const asks = new Set(sizeSettings(size).schedule);
  if (asks.size === 0) return null;
  // A course asks for the whole rhythm; a one-off only for its length and group.
  const own = asks.has("weeks") ? s : { ...s, ...t.designForm.oneOffSchedule };
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-lg font-medium text-slate-900">
        {own.title}
      </h2>
      <p className="mt-1 max-w-[65ch] text-sm text-slate-600">{own.intro}</p>
      <Card className="mt-3 p-4">
        <Form method="post" className="space-y-3">
          <input type="hidden" name="intent" value="set-schedule" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {asks.has("weeks") && (
              <NumberField
                id={`${id}-weeks`}
                name="weeks"
                label={s.weeks}
                value={schedule?.weeks}
              />
            )}
            {asks.has("sessionsPerWeek") && (
              <NumberField
                id={`${id}-sessions`}
                name="sessionsPerWeek"
                label={s.sessionsPerWeek}
                value={schedule?.sessionsPerWeek}
              />
            )}
            <NumberField
              id={`${id}-minutes`}
              name="sessionMinutes"
              label={own.sessionMinutes}
              value={schedule?.sessionMinutes}
            />
            <NumberField
              id={`${id}-group`}
              name="groupSize"
              label={s.groupSize}
              value={schedule?.groupSize}
            />
            {asks.has("deliveryMode") && (
              <div>
                <Label htmlFor={`${id}-mode`}>{s.deliveryMode}</Label>
                <Select
                  id={`${id}-mode`}
                  name="deliveryMode"
                  defaultValue={schedule?.deliveryMode ?? ""}
                  className="mt-1"
                >
                  <option value="">{s.none}</option>
                  {DELIVERY_MODES.map((m) => (
                    <option key={m} value={m}>
                      {s.deliveryModes[m]}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
          <Button type="submit" size="sm" variant="secondary">
            {t.courses.save}
          </Button>
        </Form>
      </Card>
    </section>
  );
}
