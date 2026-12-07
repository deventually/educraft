/**
 * The teacher's own hand on the methods of a lesson: add one from the catalogue (grouped as in
 * the catalogue) or take one out. No AI; works without JavaScript. With `part` the same forms
 * work on a blended preparation or follow-up, with a line on what the method is about.
 */
import { useId } from "react";
import { Form } from "react-router";
import { Button, HelpText, Input, Label, Select } from "~/components/ui";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import type { BlendedPartId } from "~/lib/courses/types";
import { METHOD_GROUPS } from "~/lib/methods/catalogue";
import { useLocale, useT } from "~/lib/i18n/useT";
import { NumberField } from "./fields";

/** A blended part of the lesson the forms work on, and its name for accessible names. */
export interface PartRef {
  id: BlendedPartId;
  name: string;
}

export function AddMethodForm({
  lessonId,
  lessonTitle,
  part,
}: {
  lessonId: string;
  lessonTitle: string;
  part?: PartRef;
}) {
  const t = useT();
  const m = t.courseDesign.methods;
  const b = t.courseBlended;
  const locale = useLocale();
  const id = useId();
  return (
    <details className="mt-2 [&[open]>summary]:mb-2">
      <summary className="cursor-pointer font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500">
        {m.addTitle}
        <span className="sr-only">: {part ? part.name : lessonTitle}</span>
      </summary>
      <Form method="post" className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <input type="hidden" name="intent" value={part ? "add-blended-method" : "add-method"} />
        <input type="hidden" name="id" value={lessonId} />
        {part && <input type="hidden" name="part" value={part.id} />}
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
        {part && (
          <div className="sm:col-span-2">
            <Label htmlFor={`${id}-note`}>{b.note}</Label>
            <Input
              id={`${id}-note`}
              name="note"
              maxLength={COURSE_LIMITS.methodNote}
              aria-describedby={`${id}-note-hint`}
              className="mt-1"
            />
            <HelpText id={`${id}-note-hint`}>{b.noteHint}</HelpText>
          </div>
        )}
        <div>
          <Button type="submit" size="sm" variant="secondary">
            {m.add}
            {part && <span className="sr-only">: {part.name}</span>}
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
  part,
}: {
  lessonId: string;
  methodId: string;
  /** The method's name, for the button's accessible name. */
  name: string;
  part?: BlendedPartId;
}) {
  const t = useT();
  return (
    <Form method="post" className="inline">
      <input type="hidden" name="intent" value={part ? "remove-blended-method" : "remove-method"} />
      <input type="hidden" name="id" value={lessonId} />
      {part && <input type="hidden" name="part" value={part} />}
      <input type="hidden" name="method" value={methodId} />
      <Button type="submit" size="sm" variant="ghost" aria-label={`${t.courses.remove}: ${name}`}>
        {t.courses.remove}
      </Button>
    </Form>
  );
}
