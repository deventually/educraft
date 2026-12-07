/**
 * The body of "Nieuw ontwerp" (ontwerp per vorm, deel 2): "Wat maak je?" first, then the name
 * and context every form has, then only the fields that form asks (`SizeShape.asks`). Each field
 * uses the label and options of the place it fills: the schedule (length, group, delivery), the
 * lesson card (where) and the test card (kind). What a field means is decided by
 * `newDesignData`; this only shows it.
 */
import { type ReactNode, useId, useState } from "react";
import { Input, Label, Select } from "~/components/ui";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { type StartField, sizeShape } from "~/lib/courses/size";
import {
  ASSESSMENT_KINDS,
  type CourseSize,
  DELIVERY_MODES,
  LESSON_PLACES,
} from "~/lib/courses/types";
import { useLocale, useT } from "~/lib/i18n/useT";
import { getMethod, METHOD_GROUPS } from "~/lib/methods/catalogue";
import { NumberField } from "./fields";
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
  /** The option chosen at the start: the unsaid one ("") unless said otherwise. */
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

/** The method a single lesson starts with: the fixed list in its groups, and what one is. */
function MethodChoice() {
  const t = useT();
  const s = t.courses.size;
  const locale = useLocale();
  const id = useId();
  const [chosen, setChosen] = useState("");
  const method = getMethod(chosen);
  return (
    <div>
      <Label htmlFor={`${id}-method`}>{s.method}</Label>
      <Select
        id={`${id}-method`}
        name="method"
        value={chosen}
        onChange={(e) => setChosen(e.target.value)}
        aria-describedby={method ? `${id}-what` : undefined}
        className="mt-1"
      >
        <option value="">{s.methodNone}</option>
        {METHOD_GROUPS.map((g) => (
          <optgroup key={g.id} label={g.name[locale]}>
            {g.methods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name[locale]}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
      {method && (
        <p id={`${id}-what`} className="mt-1 text-sm text-slate-600">
          {method.description[locale]}
        </p>
      )}
    </div>
  );
}

export function NewDesignFields({ profiles }: { profiles: { id: string; name: string }[] }) {
  const t = useT();
  const c = t.courses;
  const schedule = c.schedule;
  const card = t.courseTools.card;
  const id = useId();
  const [size, setSize] = useState<CourseSize>("course");
  const field: Record<StartField, ReactNode> = {
    sessionMinutes: (
      <NumberField id={`${id}-minutes`} name="sessionMinutes" label={schedule.sessionMinutes} />
    ),
    groupSize: <NumberField id={`${id}-group`} name="groupSize" label={schedule.groupSize} />,
    deliveryMode: (
      <Choice
        legend={schedule.deliveryMode}
        name="deliveryMode"
        options={[
          { value: "", label: schedule.none },
          ...DELIVERY_MODES.map((m) => ({ value: m, label: schedule.deliveryModes[m] })),
        ]}
      />
    ),
    place: (
      <Choice
        legend={card.place}
        name="place"
        options={[
          { value: "", label: card.places.unsaid },
          ...LESSON_PLACES.map((p) => ({ value: p, label: card.places[p] })),
        ]}
      />
    ),
    method: <MethodChoice />,
    // A test always has a kind: summative, as on a new test card, unless chosen otherwise.
    testKind: (
      <Choice
        legend={c.size.testKind}
        name="testKind"
        options={[...ASSESSMENT_KINDS]
          .reverse()
          .map((k) => ({ value: k, label: c.assessments.kinds[k] }))}
        checked="summative"
      />
    ),
  };
  return (
    <>
      <SizeChoice legend={c.size.create} onChange={setSize} autoFocus />
      <div>
        <Label htmlFor={`${id}-name`}>{c.name}</Label>
        <Input
          id={`${id}-name`}
          name="name"
          required
          maxLength={COURSE_LIMITS.title}
          placeholder={c.size.placeholders[size]}
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor={`${id}-profile`}>{c.profile}</Label>
        <Select id={`${id}-profile`} name="contextProfileId" className="mt-1">
          <option value="">{c.profileNone}</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>
      {sizeShape(size).asks.map((key) => (
        <div key={key}>{field[key]}</div>
      ))}
    </>
  );
}
