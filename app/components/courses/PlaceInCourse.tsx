/**
 * "Onderbrengen bij een cursus" (Ontwerpen per vorm, deel 6), in the settings of a workshop,
 * single lesson or single test: pick a course, move or copy, and optionally the week. When the
 * design's outcomes have no twin in the course, the server answers with a question (`PlaceAsk`)
 * and this shows it: per outcome, link it to one of the course's or add it as a new one. Plain
 * forms, so they work without JavaScript. The board's side: `BlockTag` on a card
 * and "Losmaken" in `CardActions`.
 */
import { useId, useState } from "react";
import { Form, useActionData } from "react-router";
import { Button, Card, Input, Label, Select } from "~/components/ui";
import type { PlaceAsk, PlaceTarget } from "~/lib/courses/place";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { OutcomeChoiceFields } from "./CardActions";

/** The server's question, from the last answer of the page's action. */
function askOf(answer: unknown): PlaceAsk | null {
  if (!answer || typeof answer !== "object" || !("ask" in answer)) return null;
  const { intent, ask } = answer as { intent?: string; ask?: PlaceAsk };
  return intent === "place-in-course" && ask ? ask : null;
}

export function PlaceInCourse({
  targets,
  canMove,
}: {
  /** The courses the teacher may change. */
  targets: PlaceTarget[];
  /** The teacher owns or co-owns this design: moving it is theirs to do. */
  canMove: boolean;
}) {
  const p = useT().coursePlace;
  const id = useId();
  const ask = askOf(useActionData());
  const [mode, setMode] = useState<"move" | "copy">(canMove ? "move" : "copy");
  const [targetId, setTargetId] = useState(ask?.targetId ?? targets[0]?.id ?? "");
  const movable = canMove && (targets.find((t) => t.id === targetId)?.move ?? false);
  const chosen = movable ? mode : "copy";
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-lg font-medium text-slate-900">
        {p.heading}
      </h2>
      <Card className="mt-3 grid gap-4 p-4">
        <p className="max-w-[65ch] text-sm text-slate-600">{p.intro}</p>
        {targets.length === 0 ? (
          <p className="text-sm text-slate-600">{p.none}</p>
        ) : (
          <Form method="post" className="grid gap-4">
            <input type="hidden" name="intent" value="place-in-course" />
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
              <div>
                <Label htmlFor={`${id}-target`}>{p.target}</Label>
                <Select
                  id={`${id}-target`}
                  name="targetId"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="mt-1"
                >
                  {targets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor={`${id}-week`}>{p.week}</Label>
                <Input
                  id={`${id}-week`}
                  name="week"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={COURSE_LIMITS.week}
                  defaultValue={ask?.week}
                  aria-describedby={`${id}-week-hint`}
                  className="mt-1"
                />
                <p id={`${id}-week-hint`} className="mt-1 text-xs text-slate-500">
                  {p.weekHint}
                </p>
              </div>
            </div>
            {movable ? (
              <fieldset className="grid gap-2">
                <legend className="text-sm font-semibold text-slate-800">{p.mode.legend}</legend>
                {(["move", "copy"] as const).map((m) => (
                  <label key={m} className="flex items-start gap-2 text-sm text-slate-800">
                    <input
                      type="radio"
                      name="mode"
                      value={m}
                      checked={chosen === m}
                      onChange={() => setMode(m)}
                      aria-describedby={`${id}-${m}-hint`}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-medium">{p.mode[m]}</span>
                      <span id={`${id}-${m}-hint`} className="block text-xs text-slate-600">
                        {m === "move" ? p.mode.moveHint : p.mode.copyHint}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <>
                <input type="hidden" name="mode" value="copy" />
                <div className="grid max-w-[65ch] gap-1 text-sm text-slate-600">
                  <p>{p.mode.copyHint}</p>
                  <p>{p.mode.moveOnly}</p>
                </div>
              </>
            )}
            <div>
              <Button type="submit" size="sm">
                {p.submit}
              </Button>
            </div>
          </Form>
        )}
        {ask && <PlaceAskForm ask={ask} />}
      </Card>
    </section>
  );
}

/** Per outcome of the design: link it to one of the course's, or add it there as a new one. */
function PlaceAskForm({ ask }: { ask: PlaceAsk }) {
  const p = useT().coursePlace;
  return (
    <Form method="post" className="rounded-xl border border-violet-200 bg-violet-50 p-3">
      <input type="hidden" name="intent" value="place-in-course" />
      <input type="hidden" name="targetId" value={ask.targetId} />
      <input type="hidden" name="mode" value={ask.mode} />
      {ask.week !== undefined && <input type="hidden" name="week" value={ask.week} />}
      <input type="hidden" name="confirm" value="1" />
      <fieldset className="grid gap-3">
        <legend className="text-sm font-semibold text-slate-900">
          {fmt(p.ask.legend, { target: ask.targetName })}
        </legend>
        <p className="text-sm text-slate-700">{fmt(p.ask.intro, { target: ask.targetName })}</p>
        <OutcomeChoiceFields
          outcomes={ask.outcomes}
          options={ask.options}
          label={p.ask.outcome}
          newLabel={p.ask.newOutcome}
        />
        <div>
          <Button type="submit" size="sm">
            {p.submit}
          </Button>
        </div>
      </fieldset>
    </Form>
  );
}
