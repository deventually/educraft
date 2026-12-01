/**
 * The methods of one lesson (the design routes, BESLUIT-2026-11-30-1): what the lesson has, in
 * order, and, with the course wizard on, a proposal by the AI that the teacher ticks and edits.
 * The lesson length is asked only while the schedule has none.
 */
import { useEffect, useId, useRef, useState } from "react";
import { Form, useActionData, useNavigation } from "react-router";
import { AiCallField } from "~/components/AiLeaveGuard";
import { Button, HelpText, Label, Textarea } from "~/components/ui";
import { DESIGN_METHODS_LIMITS, type MethodsProposal } from "~/lib/courses/designMethods";
import type { Activity } from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { NumberField } from "./fields";
import { AddMethodForm, RemoveMethodButton } from "./MethodEditForms";
import { MethodsProposalForm } from "./MethodsProposalForm";
import { AiNotes } from "./ProposalForm";
import { useMethodNames } from "./useMethodNames";

type MethodsAction =
  | { ok: boolean; intent?: string; proposal?: unknown; notes?: string }
  | undefined;

/**
 * This lesson's proposal from the last `propose-methods`, cleared after `apply-methods`; and the
 * AI's notes when it proposed nothing, only at the lesson that asked.
 */
function useMethodsProposal(activityId: string) {
  const answer = useActionData() as MethodsAction;
  const sent = useNavigation().formData;
  const [proposal, setProposal] = useState<MethodsProposal | null>(null);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (sent?.get("intent") === "propose-methods") setAsked(sent.get("id") === activityId);
  }, [sent, activityId]);
  useEffect(() => {
    if (!answer?.ok) return;
    if (answer.intent === "propose-methods") {
      const p = answer.proposal as MethodsProposal;
      setProposal(p.activityId === activityId ? p : null);
    }
    if (answer.intent === "apply-methods") setProposal(null);
  }, [answer, activityId]);
  const notes =
    asked && answer && !answer.ok && answer.intent === "propose-methods" ? answer.notes : undefined;
  return { proposal, notes, leave: () => setProposal(null) };
}

export function LessonMethods({
  lesson,
  ai,
  lessonMinutes,
}: {
  lesson: Activity;
  /** The course wizard is on: the AI can propose methods. */
  ai: boolean;
  /** The schedule's lesson length; asked in the form while unknown. */
  lessonMinutes?: number;
}) {
  const t = useT();
  const m = t.courseDesign.methods;
  const names = useMethodNames();
  const id = useId();
  const { proposal, notes, leave } = useMethodsProposal(lesson.id);
  const ask = useRef<HTMLElement>(null);
  const methods = lesson.methods ?? [];
  return (
    <div className="text-sm">
      {methods.length > 0 && (
        <>
          <h5 id={`${id}-title`} className="font-semibold text-slate-800">
            {m.title}
          </h5>
          <ol aria-labelledby={`${id}-title`} className="mt-2 grid list-none gap-1.5 p-0">
            {methods.map((x, i) => {
              const strategies = names.strategies(x.strategies);
              const name = names.method(x.methodId);
              return (
                <li
                  key={x.methodId}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-slate-100 py-1 pr-1 pl-3 text-slate-800"
                >
                  <span aria-hidden className="w-4 text-slate-600 tabular-nums">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 py-1">
                    <span className="font-semibold">{name}</span>
                    {x.note && <span className="text-slate-600"> · {x.note}</span>}
                    {strategies && (
                      <span className="block text-xs text-slate-600">{strategies}</span>
                    )}
                  </span>
                  {x.minutes !== undefined && (
                    <span className="text-slate-600 tabular-nums">
                      {fmt(m.minutesShort, { n: x.minutes })}
                    </span>
                  )}
                  <RemoveMethodButton lessonId={lesson.id} methodId={x.methodId} name={name} />
                </li>
              );
            })}
          </ol>
        </>
      )}
      {ai && (
        <details className="mt-2 [&[open]>summary]:mb-2">
          <summary
            ref={ask}
            className="cursor-pointer font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500"
          >
            {m.ask}
            <span className="sr-only">: {lesson.title}</span>
          </summary>
          <AskForm lessonId={lesson.id} askMinutes={lessonMinutes === undefined} />
        </details>
      )}
      <AddMethodForm lessonId={lesson.id} lessonTitle={lesson.title} />
      {notes && !proposal && <AiNotes notes={notes} />}
      {proposal && (
        <MethodsProposalForm
          title={lesson.title}
          proposal={proposal}
          onLater={() => {
            leave();
            // The form goes; keyboard focus returns to where the teacher asked.
            ask.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function AskForm({ lessonId, askMinutes }: { lessonId: string; askMinutes: boolean }) {
  const m = useT().courseDesign.methods;
  const id = useId();
  const nav = useNavigation();
  const busy =
    nav.state === "submitting" &&
    nav.formData?.get("intent") === "propose-methods" &&
    nav.formData.get("id") === lessonId;
  return (
    <Form method="post" className="grid gap-3">
      <input type="hidden" name="intent" value="propose-methods" />
      <input type="hidden" name="id" value={lessonId} />
      <AiCallField />
      {askMinutes && (
        <div className="max-w-xs">
          <NumberField
            id={`${id}-minutes`}
            name="minutes"
            label={m.lessonMinutes}
            hint={m.lessonMinutesHelp}
          />
        </div>
      )}
      <div>
        <Label htmlFor={`${id}-wishes`}>{m.wishes}</Label>
        <Textarea
          id={`${id}-wishes`}
          name="wishes"
          rows={2}
          maxLength={DESIGN_METHODS_LIMITS.wishes}
          aria-describedby={`${id}-wishes-help`}
          className="mt-1"
        />
        <HelpText id={`${id}-wishes-help`}>{m.wishesHelp}</HelpText>
      </div>
      <div>
        <Button type="submit" size="sm" disabled={busy}>
          {m.submit}
        </Button>
      </div>
    </Form>
  );
}
