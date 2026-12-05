/**
 * The create form's own fields per form (ontwerp per vorm, deel 2): "Wat maak je?" first, then
 * only what that form needs. A course: nothing more. A workshop: length, group and delivery. A
 * single lesson: length, group and where. A single test: summative or formative (summative
 * unless chosen otherwise, since a test always has a kind). What a field
 * means is decided by `newDesignData`; this only shows it.
 */
import { useId, useState } from "react";
import { Input, Label } from "~/components/ui";
import {
  ASSESSMENT_KINDS,
  type CourseSize,
  DELIVERY_MODES,
  LESSON_PLACES,
} from "~/lib/courses/types";
import { useT } from "~/lib/i18n/useT";
import { SizeChoice } from "./SizeChoice";

function Choice({
  legend,
  name,
  options,
  checked = "",
}: {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  /** The option chosen at the start: "Weet ik nog niet" unless said otherwise. */
  checked?: string;
}) {
  const id = useId();
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-800">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-1.5 text-sm text-slate-700">
            <input
              type="radio"
              name={name}
              value={o.value}
              id={`${id}-${o.value || "unsaid"}`}
              defaultChecked={o.value === checked}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NewDesignFields() {
  const t = useT();
  const s = t.courses.size;
  const f = s.fields;
  const id = useId();
  const [size, setSize] = useState<CourseSize>("course");
  const timed = size === "workshop" || size === "lesson";
  const unsaid = { value: "", label: f.unsaid };
  return (
    <>
      <SizeChoice legend={s.create} onChange={setSize} />
      {timed && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor={`${id}-minutes`}>{f.minutes}</Label>
            <Input
              id={`${id}-minutes`}
              name="sessionMinutes"
              inputMode="numeric"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor={`${id}-group`}>{f.group}</Label>
            <Input id={`${id}-group`} name="groupSize" inputMode="numeric" className="mt-1" />
          </div>
        </div>
      )}
      {size === "workshop" && (
        <Choice
          legend={f.delivery}
          name="deliveryMode"
          options={[
            unsaid,
            ...DELIVERY_MODES.map((m) => ({
              value: m,
              label: t.courses.schedule.deliveryModes[m],
            })),
          ]}
        />
      )}
      {size === "lesson" && (
        <Choice
          legend={f.place}
          name="place"
          options={[
            unsaid,
            ...LESSON_PLACES.map((p) => ({ value: p, label: t.courseTools.card.places[p] })),
          ]}
        />
      )}
      {size === "test" && (
        <Choice
          legend={f.testKind}
          name="testKind"
          options={[...ASSESSMENT_KINDS]
            .reverse()
            .map((k) => ({ value: k, label: t.courses.assessments.kinds[k] }))}
          checked="summative"
        />
      )}
    </>
  );
}
