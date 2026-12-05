/**
 * The size of a design (design routes, step 6): a course, a workshop, a single lesson or a
 * single test. Radios, so it works without JavaScript; "course" is stored as no size. With
 * `onChange`, the create form shows the fields of the chosen form, and opens on this choice
 * (ontwerp per vorm, deel 2).
 */
import { useId } from "react";
import { COURSE_SIZES, type CourseSize } from "~/lib/courses/types";
import { useT } from "~/lib/i18n/useT";

export function SizeChoice({
  legend,
  value,
  onChange,
  autoFocus = false,
}: {
  legend: string;
  value?: CourseSize;
  onChange?: (size: CourseSize) => void;
  /** The dialog opens on the chosen form (`data-autofocus`, see NewDialog). */
  autoFocus?: boolean;
}) {
  const s = useT().courses.size;
  const id = useId();
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-800">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {COURSE_SIZES.map((size) => (
          <label key={size} className="flex items-center gap-1.5 text-sm text-slate-700">
            <input
              type="radio"
              name="size"
              value={size}
              id={`${id}-${size}`}
              defaultChecked={(value ?? "course") === size}
              data-autofocus={autoFocus && (value ?? "course") === size ? true : undefined}
              onChange={onChange ? () => onChange(size) : undefined}
            />
            {s.options[size]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
