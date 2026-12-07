/**
 * A blended lesson on its card: an optional preparation before and follow-up after the lesson,
 * each with its own methods and place. A lesson stays one part until the teacher adds one, so a
 * teacher who does not teach blended sees only the two add buttons. No AI.
 */
import { useEffect, useId, useRef } from "react";
import { Form, useActionData } from "react-router";
import { AutoSaveForm } from "~/components/admin/AutoSaveForm";
import { Button } from "~/components/ui";
import {
  type Activity,
  BLENDED_PARTS,
  type BlendedPartId,
  LESSON_PLACES,
} from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { AddMethodForm, RemoveMethodButton } from "./MethodEditForms";
import { PILL } from "./pill";
import { useMethodNames } from "./useMethodNames";

type PartAnswer = { ok?: boolean; intent?: string; id?: string; part?: string } | undefined;

/**
 * The button the teacher pressed goes away when a part is added or removed; focus moves to what
 * replaced it (WCAG 2.4.3): the new part's heading, or the add button of the removed part.
 */
function useFocusAfter<T extends HTMLElement>(
  intent: string,
  lessonId: string,
  part: BlendedPartId,
) {
  const answer = useActionData() as PartAnswer;
  const ref = useRef<T>(null);
  useEffect(() => {
    if (answer?.ok && answer.intent === intent && answer.id === lessonId && answer.part === part) {
      // A form (the add button's) gives focus to its button.
      const el = ref.current;
      (el instanceof HTMLFormElement ? el.querySelector("button") : el)?.focus();
    }
  }, [answer, intent, lessonId, part]);
  return ref;
}

/** On the closed card: one line per part with methods, and where it happens. */
export function BlendedSummary({ lesson }: { lesson: Activity }) {
  const t = useT();
  const names = useMethodNames();
  const places = t.courseTools.card.places;
  const rows = BLENDED_PARTS.flatMap((part) => {
    const p = lesson[part];
    if (!p?.methods?.length) return [];
    const methods = p.methods.map((m) => names.method(m.methodId)).join(", ");
    const line = fmt(t.courseBlended.summary[part], { methods });
    return [{ part, text: p.place ? `${line} · ${places[p.place].toLowerCase()}` : line }];
  });
  if (rows.length === 0) return null;
  return (
    <ul className="mt-2 grid list-none gap-0.5 p-0 text-sm text-slate-700">
      {rows.map((r) => (
        <li key={r.part}>{r.text}</li>
      ))}
    </ul>
  );
}

/** One part, open on the card: where, the methods in order, add one, or remove the part. */
export function BlendedPartEditor({ lesson, part }: { lesson: Activity; part: BlendedPartId }) {
  const t = useT();
  const b = t.courseBlended;
  const c = t.courseTools.card;
  const names = useMethodNames();
  const id = useId();
  const now = lesson[part] ?? {};
  const name = b.heading[part];
  const methods = now.methods ?? [];
  const heading = useFocusAfter<HTMLHeadingElement>("add-blended-part", lesson.id, part);
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
    >
      <h5
        ref={heading}
        id={`${id}-heading`}
        tabIndex={-1}
        className="font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-violet-600"
      >
        {name}
      </h5>
      <p className="mt-0.5 text-slate-600">{b.intro[part]}</p>
      <AutoSaveForm
        intent="set-blended-place"
        hidden={{ id: lesson.id, part }}
        errorMessage={(code) => (typeof code === "string" ? code : undefined)}
        className="mt-2"
      >
        <fieldset>
          <legend className="text-sm font-medium text-slate-800">
            {c.place}
            <span className="sr-only">: {name}</span>
          </legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {(["", ...LESSON_PLACES] as const).map((p) => (
              <label key={p || "unsaid"} className={PILL}>
                <input
                  type="radio"
                  name="place"
                  value={p}
                  defaultChecked={(now.place ?? "") === p}
                  className="accent-violet-600"
                />
                {c.places[p || "unsaid"]}
              </label>
            ))}
          </div>
        </fieldset>
      </AutoSaveForm>
      {methods.length > 0 && (
        <ol
          aria-label={`${t.courseDesign.methods.title}: ${name}`}
          className="mt-3 grid list-none gap-1.5 p-0"
        >
          {methods.map((m) => {
            const method = names.method(m.methodId);
            return (
              <li
                key={m.methodId}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-white py-1 pr-1 pl-3 text-slate-800"
              >
                <span className="min-w-0 flex-1 py-1">
                  <span className="font-semibold">{method}</span>
                  {m.note && <span className="text-slate-600"> · {m.note}</span>}
                </span>
                {m.minutes !== undefined && (
                  <span className="text-slate-600 tabular-nums">
                    {fmt(t.courseDesign.methods.minutesShort, { n: m.minutes })}
                  </span>
                )}
                <RemoveMethodButton
                  lessonId={lesson.id}
                  methodId={m.methodId}
                  name={method}
                  part={part}
                />
              </li>
            );
          })}
        </ol>
      )}
      <AddMethodForm lessonId={lesson.id} lessonTitle={lesson.title} part={{ id: part, name }} />
      <PartButton lessonId={lesson.id} part={part} intent="remove-blended-part">
        {b.remove[part]}
      </PartButton>
    </section>
  );
}

/** "Voorbereiding toevoegen" and "Verwerking toevoegen", for the parts the lesson lacks. */
export function AddBlendedParts({ lesson }: { lesson: Activity }) {
  const b = useT().courseBlended;
  const id = useId();
  const missing = BLENDED_PARTS.filter((part) => !lesson[part]);
  if (missing.length === 0) return null;
  return (
    <div className="text-sm">
      <p id={`${id}-hint`} className="text-slate-600">
        {b.addHint}
      </p>
      <div className="mt-1 flex flex-wrap gap-2">
        {missing.map((part) => (
          <AddPartButton key={part} lessonId={lesson.id} part={part}>
            {b.add[part]}
          </AddPartButton>
        ))}
      </div>
    </div>
  );
}

function AddPartButton(props: { lessonId: string; part: BlendedPartId; children: string }) {
  const ref = useFocusAfter<HTMLFormElement>("remove-blended-part", props.lessonId, props.part);
  return <PartButton {...props} intent="add-blended-part" formRef={ref} />;
}

function PartButton({
  lessonId,
  part,
  intent,
  children,
  formRef,
}: {
  lessonId: string;
  part: BlendedPartId;
  intent: "add-blended-part" | "remove-blended-part";
  children: string;
  formRef?: React.Ref<HTMLFormElement>;
}) {
  return (
    <Form ref={formRef} method="post" className="mt-2 inline-block">
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="id" value={lessonId} />
      <input type="hidden" name="part" value={part} />
      <Button
        type="submit"
        size="sm"
        variant={intent === "add-blended-part" ? "secondary" : "ghost"}
      >
        {children}
      </Button>
    </Form>
  );
}
