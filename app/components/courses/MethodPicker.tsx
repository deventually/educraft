/**
 * "Kies een werkvorm bij een doel" (design routes, step 4): the teacher picks what they want to
 * reach, or a learning strategy, and gets methods from the fixed catalogue with what each is, to
 * add with one click. A lookup table, no AI (`~/lib/methods/goals`).
 */
import { useId, useState } from "react";
import { Form } from "react-router";
import { Button, Label, Select } from "~/components/ui";
import { getMethod } from "~/lib/methods/catalogue";
import { METHOD_GOALS, methodsForStrategy } from "~/lib/methods/goals";
import { STRATEGIES, type StrategyId } from "~/lib/methods/strategies";
import { useLocale, useT } from "~/lib/i18n/useT";

/** A choice in the select: `goal:<id>` or `strategy:<id>`. */
function methodsOf(choice: string): string[] {
  const [kind, id] = choice.split(":");
  if (kind === "strategy") return methodsForStrategy(id as StrategyId);
  return METHOD_GOALS.find((g) => g.id === id)?.methodIds ?? [];
}

export function MethodPicker({ lessonId, lessonTitle }: { lessonId: string; lessonTitle: string }) {
  const t = useT();
  const p = t.courseTools.picker;
  const locale = useLocale();
  const id = useId();
  const [choice, setChoice] = useState(`goal:${METHOD_GOALS[0]?.id ?? ""}`);
  const methods = methodsOf(choice).flatMap((m) => getMethod(m) ?? []);
  return (
    <details className="mt-2 text-sm [&[open]>summary]:mb-2">
      <summary className="cursor-pointer font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500">
        {p.open}
        <span className="sr-only">: {lessonTitle}</span>
      </summary>
      <p className="text-slate-600">{p.intro}</p>
      <div className="mt-2 max-w-sm">
        <Label htmlFor={`${id}-choice`}>{p.choose}</Label>
        <Select
          id={`${id}-choice`}
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          className="mt-1"
        >
          <optgroup label={p.byGoal}>
            {METHOD_GOALS.map((g) => (
              <option key={g.id} value={`goal:${g.id}`}>
                {g.name[locale]}
              </option>
            ))}
          </optgroup>
          <optgroup label={p.byStrategy}>
            {STRATEGIES.map((s) => (
              <option key={s.id} value={`strategy:${s.id}`}>
                {s.name[locale]}
              </option>
            ))}
          </optgroup>
        </Select>
      </div>
      {choice === "strategy:spaced" && <p className="mt-2 text-slate-600">{p.spacedHint}</p>}
      <ul className="mt-3 grid list-none gap-2 p-0 sm:grid-cols-2">
        {methods.map((m) => (
          <li key={m.id} className="rounded-xl border border-slate-200 p-3">
            <p className="font-medium text-slate-900">{m.name[locale]}</p>
            <p className="text-slate-600">{m.description[locale]}</p>
            <Form method="post" className="mt-2">
              <input type="hidden" name="intent" value="add-method" />
              <input type="hidden" name="id" value={lessonId} />
              <input type="hidden" name="method" value={m.id} />
              <Button type="submit" size="sm" variant="secondary">
                {p.add}
                <span className="sr-only">: {m.name[locale]}</span>
              </Button>
            </Form>
          </li>
        ))}
      </ul>
    </details>
  );
}
