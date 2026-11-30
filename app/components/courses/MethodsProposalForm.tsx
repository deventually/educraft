/**
 * The review form of the methods the AI proposed for one lesson: the teacher ticks and edits
 * each method, reads why it fits and what that rests on, and `apply-methods` sets what is ticked
 * on the lesson. A reason without a source says so: it is a proposal of the app.
 */
import { useEffect, useId, useRef } from "react";
import { Form } from "react-router";
import { Button, Input, Label } from "~/components/ui";
import type { MethodsProposal, ProposedMethod } from "~/lib/courses/designMethods";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { AiNotes } from "./ProposalForm";
import { useMethodNames } from "./useMethodNames";

export function MethodsProposalForm({
  title,
  proposal,
  onLater,
}: {
  /** The lesson's title. */
  title: string;
  proposal: MethodsProposal;
  /** "Niet nu": the page drops the proposal. */
  onLater: () => void;
}) {
  const m = useT().courseDesign.methods;
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // The proposal arrives after a wait: keyboard and screen reader land on it.
  useEffect(() => heading.current?.focus(), []);
  const { lessonMinutes, totalMinutes } = proposal;
  return (
    <Form
      method="post"
      aria-labelledby={`${id}-title`}
      className="mt-3 space-y-3 rounded-lg border border-violet-200 bg-violet-50/40 p-3"
    >
      <input type="hidden" name="intent" value="apply-methods" />
      <input type="hidden" name="id" value={proposal.activityId} />
      <h3
        id={`${id}-title`}
        ref={heading}
        tabIndex={-1}
        className="text-base font-medium text-slate-900"
      >
        {fmt(m.proposalTitle, { title })}
      </h3>
      <p className="text-sm text-slate-600">{m.proposalIntro}</p>
      {proposal.notes && <AiNotes notes={proposal.notes} />}
      <p className="text-sm text-slate-700">
        {lessonMinutes
          ? fmt(m.totalOf, { n: totalMinutes, total: lessonMinutes })
          : fmt(m.total, { n: totalMinutes })}
      </p>
      {proposal.overBy > 0 && (
        <p className="text-sm text-amber-800">{fmt(m.overBy, { n: proposal.overBy })}</p>
      )}
      <ol className="list-none space-y-3 p-0">
        {proposal.methods.map((method) => (
          <MethodRow key={method.key} method={method} />
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{m.apply}</Button>
        <Button type="button" variant="secondary" onClick={onLater}>
          {m.notNow}
        </Button>
      </div>
    </Form>
  );
}

function MethodRow({ method }: { method: ProposedMethod }) {
  const m = useT().courseDesign.methods;
  const names = useMethodNames();
  const name = names.method(method.methodId);
  const strategies = names.strategies(method.strategies);
  const id = useId();
  const { key } = method;
  return (
    <li className="rounded-md border border-slate-200 bg-white p-3">
      <input type="hidden" name="methodKey" value={key} />
      <input type="hidden" name={`${key}.method`} value={method.methodId} />
      {method.strategies.map((s) => (
        <input key={s} type="hidden" name={`${key}.strategies`} value={s} />
      ))}
      <label className="flex items-center gap-2 font-medium text-slate-900">
        <input type="checkbox" name={`${key}.pick`} defaultChecked />
        {name}
      </label>
      {strategies && (
        <p className="mt-1 text-sm text-slate-600">
          {m.strategies}: {strategies}
        </p>
      )}
      <div className="mt-2 grid gap-2 sm:grid-cols-[8rem_1fr]">
        <div>
          <Label htmlFor={`${id}-minutes`}>{m.minutes}</Label>
          <Input
            id={`${id}-minutes`}
            name={`${key}.minutes`}
            inputMode="numeric"
            defaultValue={method.minutes ?? ""}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor={`${id}-note`}>{m.note}</Label>
          <Input
            id={`${id}-note`}
            name={`${key}.note`}
            maxLength={COURSE_LIMITS.methodNote}
            defaultValue={method.note ?? ""}
            className="mt-1"
          />
        </div>
      </div>
      {method.why && (
        <details className="mt-2 text-sm text-slate-700">
          <summary className="cursor-pointer font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500">
            {m.why}
            <span className="sr-only">: {name}</span>
          </summary>
          <p className="mt-1">{method.why}</p>
          <p className="mt-1 text-slate-600">
            {method.source ? m.source[method.source] : m.noSource}
          </p>
        </details>
      )}
    </li>
  );
}
