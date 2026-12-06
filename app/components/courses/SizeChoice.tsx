/**
 * The size of a design (design routes, step 6): a course, a workshop, a single lesson or a
 * single test. Radios, so it works without JavaScript; "course" is stored as no size. With
 * `onChange`, the create form shows the fields of the chosen form, and opens on this choice
 * (ontwerp per vorm, deel 2). A form the design does not fit (`refused`) is switched off, with
 * what has to go first beside it (deel 3).
 */
import { useId } from "react";
import { COURSE_SIZES, type CourseSize } from "~/lib/courses/types";
import { useT } from "~/lib/i18n/useT";

export function SizeChoice({
  legend,
  value,
  onChange,
  autoFocus = false,
  refused = {},
}: {
  legend: string;
  value?: CourseSize;
  onChange?: (size: CourseSize) => void;
  /** The dialog opens on the chosen form (`data-autofocus`, see NewDialog). */
  autoFocus?: boolean;
  refused?: Partial<Record<CourseSize, string>>;
}) {
  const s = useT().courses.size;
  const id = useId();
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-800">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {COURSE_SIZES.map((size) => (
          <div key={size}>
            <label className="flex items-center gap-1.5 text-sm text-slate-700">
              <input
                type="radio"
                name="size"
                value={size}
                id={`${id}-${size}`}
                defaultChecked={(value ?? "course") === size}
                data-autofocus={autoFocus && (value ?? "course") === size ? true : undefined}
                onChange={onChange ? () => onChange(size) : undefined}
                disabled={refused[size] !== undefined}
                aria-describedby={refused[size] ? `${id}-${size}-why` : undefined}
              />
              {s.options[size]}
            </label>
            {refused[size] && (
              <p id={`${id}-${size}-why`} className="max-w-[28ch] text-xs text-slate-600">
                {refused[size]}
              </p>
            )}
          </div>
        ))}
      </div>
    </fieldset>
  );
}
