/**
 * The teacher's own hand on the methods of a lesson: add one from the catalogue (grouped as in
 * the catalogue) or take one out. No AI; works without JavaScript.
 */
import { useId } from "react";
import { Form } from "react-router";
import { Button, Label, Select } from "~/components/ui";
import { METHOD_GROUPS } from "~/lib/methods/catalogue";
import { useLocale, useT } from "~/lib/i18n/useT";
import { NumberField } from "./fields";

export function AddMethodForm({
  lessonId,
  lessonTitle,
}: {
  lessonId: string;
  lessonTitle: string;
}) {
  const t = useT();
  const m = t.courseDesign.methods;
  const locale = useLocale();
  const id = useId();
  return (
    <details className="mt-2 [&[open]>summary]:mb-2">
      <summary className="cursor-pointer font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500">
        {m.addTitle}
        <span className="sr-only">: {lessonTitle}</span>
      </summary>
      <Form method="post" className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <input type="hidden" name="intent" value="add-method" />
        <input type="hidden" name="id" value={lessonId} />
        <div>
          <Label htmlFor={`${id}-method`}>{m.method}</Label>
          <Select id={`${id}-method`} name="method" required className="mt-1">
            {METHOD_GROUPS.map((g) => (
              <optgroup key={g.id} label={g.name[locale]}>
                {g.methods.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name[locale]}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <NumberField id={`${id}-minutes`} name="minutes" label={m.minutes} />
        <div>
          <Button type="submit" size="sm" variant="secondary">
            {m.add}
          </Button>
        </div>
      </Form>
    </details>
  );
}

export function RemoveMethodButton({
  lessonId,
  methodId,
  name,
}: {
  lessonId: string;
  methodId: string;
  /** The method's name, for the button's accessible name. */
  name: string;
}) {
  const t = useT();
  return (
    <Form method="post" className="inline">
      <input type="hidden" name="intent" value="remove-method" />
      <input type="hidden" name="id" value={lessonId} />
      <input type="hidden" name="method" value={methodId} />
      <Button type="submit" size="sm" variant="ghost" aria-label={`${t.courses.remove}: ${name}`}>
        {t.courses.remove}
      </Button>
    </Form>
  );
}
