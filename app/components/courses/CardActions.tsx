/**
 * What you do with a whole lesson or test card (Ontwerpen per vorm, deel 5), at the foot of the
 * open card: duplicate it, switch it off or on again, remove it, and copy it into another design.
 * Plain forms, so they work without JavaScript; every button is named after its card.
 *
 * "Kopiëren naar" first asks only for the design. When the card's outcomes have no twin there, the
 * server answers with a question (`CopyAsk`) and the card shows it: per outcome, link it to one
 * of the target's outcomes or add it as a new one. `CopyCardForm` alone is what a colleague's
 * shared design offers: copying never changes the design it comes from.
 *
 * In a course, its owner and co-owners also get "Losmaken" (deel 6): the card, or the whole
 * workshop it came in with, leaves the course as a design of its own.
 */
import { useEffect, useId, useRef } from "react";
import { Form, useActionData } from "react-router";
import { Button, Label, Select } from "~/components/ui";
import { type CardKind, type CopyAsk, type CopyTarget, NEW_OUTCOME } from "~/lib/courses/cards";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";

/** One button in its own form: `intent` on the card `cardId`, with `fields` alongside. */
function CardButton({
  intent,
  cardId,
  title,
  label,
  fields = {},
  danger = false,
}: {
  intent: string;
  cardId: string;
  title: string;
  label: string;
  fields?: Record<string, string>;
  danger?: boolean;
}) {
  return (
    <Form method="post">
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="id" value={cardId} />
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Button
        type="submit"
        size="sm"
        variant={danger ? "ghost" : "secondary"}
        className={danger ? "text-red-700 hover:text-red-700" : undefined}
      >
        {label}
        <span className="sr-only">: {title}</span>
      </Button>
    </Form>
  );
}

export function CardActions({
  cardId,
  title,
  kind,
  inactive = false,
  canDuplicate = true,
  targets,
  detach,
}: {
  cardId: string;
  title: string;
  kind: CardKind;
  inactive?: boolean;
  /** Not in a single lesson or single test, which holds only its one card. */
  canDuplicate?: boolean;
  /** The other designs the teacher may change: where a copy can go. */
  targets: CopyTarget[];
  /** "Losmaken" from the course: this card, or the whole workshop block it is in. */
  detach?: "card" | "block";
}) {
  const t = useT();
  const c = t.courseCards;
  const p = t.coursePlace;
  return (
    <div className="grid gap-4 border-t border-slate-200 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {canDuplicate && (
          <CardButton intent="duplicate-card" cardId={cardId} title={title} label={c.duplicate} />
        )}
        <CardButton
          intent="set-card-active"
          cardId={cardId}
          title={title}
          label={inactive ? c.activate : c.deactivate}
          fields={{ active: inactive ? "yes" : "no" }}
        />
        {detach && (
          <CardButton
            intent="detach-card"
            cardId={cardId}
            title={title}
            label={detach === "block" ? p.detachBlock : p.detach}
          />
        )}
        <CardButton
          intent={kind === "activity" ? "remove-activity" : "remove-assessment"}
          cardId={cardId}
          title={title}
          label={t.courses.remove}
          danger
        />
      </div>
      <CopyCardForm cardId={cardId} title={title} kind={kind} targets={targets} />
    </div>
  );
}

/** The server's question for this card, from the last answer of the page's action. */
function askFor(answer: unknown, cardId: string): CopyAsk | null {
  if (!answer || typeof answer !== "object" || !("ask" in answer)) return null;
  const ask = (answer as { ask?: CopyAsk }).ask;
  return ask?.cardId === cardId ? ask : null;
}

export function CopyCardForm({
  cardId,
  title,
  kind,
  targets,
}: {
  cardId: string;
  title: string;
  kind: CardKind;
  targets: CopyTarget[];
}) {
  const c = useT().courseCards.copy;
  const id = useId();
  const fits = targets.filter((target) => target.accepts.includes(kind));
  const ask = askFor(useActionData(), cardId);
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-semibold text-slate-800">{c.heading}</legend>
      <p className="text-xs text-slate-600">{c.hint}</p>
      {fits.length === 0 ? (
        <p className="text-sm text-slate-600">{c.none}</p>
      ) : (
        <Form method="post" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="intent" value="copy-card-to" />
          <input type="hidden" name="id" value={cardId} />
          <div className="min-w-[min(100%,16rem)] flex-1">
            <Label htmlFor={`${id}-target`}>{c.target}</Label>
            <Select
              id={`${id}-target`}
              name="targetId"
              defaultValue={ask?.targetId}
              className="mt-1"
            >
              {fits.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.name}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" size="sm" variant="secondary">
            {c.submit}
            <span className="sr-only">: {title}</span>
          </Button>
        </Form>
      )}
      {ask && <CopyAskForm ask={ask} title={title} />}
    </fieldset>
  );
}

/** Per outcome of the card: link it to one of the target's, or add it there as a new one. */
function CopyAskForm({ ask, title }: { ask: CopyAsk; title: string }) {
  const c = useT().courseCards.copy;
  return (
    <Form method="post" className="mt-2 rounded-xl border border-violet-200 bg-violet-50 p-3">
      <input type="hidden" name="intent" value="copy-card-to" />
      <input type="hidden" name="id" value={ask.cardId} />
      <input type="hidden" name="targetId" value={ask.targetId} />
      <input type="hidden" name="confirm" value="1" />
      <fieldset className="grid gap-3">
        <legend className="text-sm font-semibold text-slate-900">
          {fmt(c.legend, { target: ask.targetName })}
        </legend>
        <p className="text-sm text-slate-700">{fmt(c.intro, { target: ask.targetName })}</p>
        <OutcomeChoiceFields
          outcomes={ask.outcomes}
          options={ask.options}
          label={c.outcome}
          newLabel={c.newOutcome}
        />
        <div>
          <Button type="submit" size="sm">
            {c.submit}
            <span className="sr-only">: {title}</span>
          </Button>
        </div>
      </fieldset>
    </Form>
  );
}

/**
 * One select per outcome (`outcome:<id>`): one of the target's outcomes, or a new one. The
 * question replaces nothing the teacher typed; its first select takes focus so it is not missed.
 */
export function OutcomeChoiceFields({
  outcomes,
  options,
  label,
  newLabel,
}: {
  outcomes: { id: string; text: string; choice: string }[];
  options: { id: string; text: string }[];
  /** "{outcome} gaat naar" */
  label: string;
  newLabel: string;
}) {
  const id = useId();
  const first = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    first.current?.focus();
  }, []);
  return (
    <>
      {outcomes.map((o, i) => (
        <div key={o.id}>
          <Label htmlFor={`${id}-${i}`}>{fmt(label, { outcome: o.text })}</Label>
          <Select
            ref={i === 0 ? first : undefined}
            id={`${id}-${i}`}
            name={`outcome:${o.id}`}
            defaultValue={o.choice}
            className="mt-1"
          >
            <option value={NEW_OUTCOME}>{newLabel}</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.text}
              </option>
            ))}
          </Select>
        </div>
      ))}
    </>
  );
}
