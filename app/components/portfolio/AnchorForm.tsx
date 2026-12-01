import { useEffect, useRef } from "react";
import { Form, Link, useActionData } from "react-router";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import {
  type AnchorKind,
  type AnchorOption,
  type AnchorView,
  anchorQuestion,
  anchorValue,
} from "~/lib/portfolio/anchors";
import { outcomeLabel } from "~/lib/portfolio/format";
import { LIMITS } from "~/lib/portfolio/schema";
import type { Anchor, Outcome } from "~/lib/portfolio/types";
import { Button, HelpText, Label, Select, Textarea } from "~/components/ui";

export interface AnchorCourse {
  id: string;
  name: string;
  options: AnchorOption[];
}

/** The course choice and the description for one outcome, as one fieldset. */
function AnchorFields({
  outcome: o,
  anchor,
  courses,
}: {
  outcome: Outcome;
  anchor?: Anchor;
  courses: AnchorCourse[];
}) {
  const ta = useT().portfolioStart.anchors;
  const kindLabel: Record<AnchorKind, string> = {
    module: ta.kindModule,
    lesson: ta.kindLesson,
    test: ta.kindTest,
  };
  const optionLabel = (opt: AnchorOption) =>
    opt.kind === "module" ? kindLabel.module : `${kindLabel[opt.kind]}: ${opt.title}`;
  const p = `anchor-${o.id}`;
  return (
    <fieldset className="grid gap-3">
      <legend className="sr-only">{outcomeLabel(o)}</legend>
      <p className="text-sm text-slate-700">{ta.hint[anchorQuestion(o)]}</p>
      {courses.length > 0 ? (
        <div>
          <Label htmlFor={p}>{ta.choose}</Label>
          <Select id={p} name={p} defaultValue={anchor?.course ? anchorValue(anchor.course) : ""}>
            <option value="">{ta.none}</option>
            {courses.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {c.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {optionLabel(opt)}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
      ) : (
        <p className="text-sm text-slate-700">
          {ta.noCourses}{" "}
          <Link to="/courses" className="font-medium text-violet-700 underline underline-offset-2">
            {ta.noCoursesLink}
          </Link>
        </p>
      )}
      <div>
        <Label htmlFor={`description-${o.id}`}>{ta.describe}</Label>
        <Textarea
          id={`description-${o.id}`}
          name={`description-${o.id}`}
          rows={2}
          maxLength={LIMITS.anchorDescription}
          defaultValue={anchor?.description ?? ""}
          aria-describedby={`description-${o.id}-help`}
        />
        <HelpText id={`description-${o.id}-help`}>{ta.describeHelp}</HelpText>
      </div>
    </fieldset>
  );
}

/** The form that sets this one outcome's anchor; the others stay as they are. */
function AnchorQuestionForm(props: { outcome: Outcome; anchor?: Anchor; courses: AnchorCourse[] }) {
  const ta = useT().portfolioStart.anchors;
  return (
    <Form method="post" className="mt-3 grid gap-3">
      <input type="hidden" name="intent" value="anchors" />
      <AnchorFields {...props} />
      <div>
        <Button type="submit" variant="secondary" size="sm">
          {ta.save}
        </Button>
      </div>
    </Form>
  );
}

/**
 * "Waar gaat dit hoofdstuk over?" on an outcome's worksheet (BDB/BKE step 5): asked when you
 * begin the outcome, not in the start. Once set, what it is about, with the same question one
 * fold away to change it. Before you begin it is open; after, it is folded away.
 */
export function OutcomeAnchor({
  view,
  outcome,
  anchor,
  courses,
  begun,
}: {
  view: AnchorView | null;
  outcome: Outcome;
  anchor?: Anchor;
  courses: AnchorCourse[];
  /** The chapter has text: the question no longer needs to be in view. */
  begun: boolean;
}) {
  const t = useT().portfolioStart;
  const to = t.outcome;
  // After saving, the form folds away under "Wijzig": focus the heading, not a hidden button.
  const result = useActionData() as { ok?: boolean; intent?: string } | undefined;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (result?.ok && result.intent === "anchors") heading.current?.focus();
  }, [result]);
  const form = <AnchorQuestionForm outcome={outcome} anchor={anchor} courses={courses} />;
  const what = !view
    ? null
    : view.gone
      ? to.gone
      : view.kind && view.course
        ? fmt(to[view.kind], { course: view.course, item: view.item ?? "" })
        : null;
  const summary = "cursor-pointer text-sm font-medium text-violet-700 underline underline-offset-2";
  return (
    <section
      className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm"
      aria-labelledby="anchor-title"
    >
      <h2
        id="anchor-title"
        ref={heading}
        tabIndex={-1}
        className="font-medium text-slate-900 focus:outline-none"
      >
        {view ? to.label : t.anchors.title}
      </h2>
      {view ? (
        <>
          {what && <p className="mt-1 text-slate-800">{what}</p>}
          {view.description && (
            <p className="mt-1 whitespace-pre-line text-slate-700">{view.description}</p>
          )}
          <details className="mt-2">
            <summary className={summary}>{to.change}</summary>
            {form}
          </details>
        </>
      ) : begun ? (
        <details className="mt-1">
          <summary className={summary}>{t.anchors.later}</summary>
          {form}
        </details>
      ) : (
        <>
          <p className="mt-1 text-slate-600">{t.anchors.intro}</p>
          {form}
        </>
      )}
    </section>
  );
}
