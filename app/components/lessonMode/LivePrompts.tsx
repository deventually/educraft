/**
 * Statements with colours (step L2): the teacher prepares statements for a phase, puts one on
 * the presenter screen, and taps what they see when the class holds up green, orange or red.
 * One reading for the class, never an answer of a student.
 */
import { useId, useRef, useState } from "react";
import { Button, HelpText, Input, Label } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { adviceOf, PROMPT_MAX, type Prompt, READINGS, type Reading } from "~/lib/lessonMode/live";
import type { LessonRun, RunAction } from "~/lib/lessonMode/run";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";

/** The colour of a reading, always next to its words: never colour alone. */
const READING_DOT: Record<Reading, string> = {
  green: "bg-green-600",
  mixed: "bg-amber-400",
  red: "bg-red-600",
};

export function ColourLegend({ dark = false }: { dark?: boolean }) {
  const m = useT().lessonMode.live;
  return (
    <ul className={cn("flex flex-wrap gap-x-5 gap-y-2", dark ? "text-xl sm:text-2xl" : "text-sm")}>
      {READINGS.map((r) => (
        <li key={r} className="flex items-center gap-2">
          <span
            aria-hidden
            className={cn("shrink-0 rounded", READING_DOT[r], dark ? "size-8" : "size-3.5")}
          />
          {m.legend[r]}
        </li>
      ))}
    </ul>
  );
}

export function LivePrompts({
  run,
  dispatch,
  phase,
  live = true,
}: {
  run: LessonRun;
  dispatch: (a: RunAction) => void;
  phase: number;
  /** During the lesson: on the screen and what you see. Before it: only prepare. */
  live?: boolean;
}) {
  const m = useT().lessonMode.live;
  const { showToast } = useToast();
  const id = useId();
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const prompts = run.live.prompts.filter((p) => p.phase === phase);
  return (
    <div className="grid gap-3">
      {live && <ColourLegend />}
      {prompts.length > 0 && (
        <ol className="grid gap-2">
          {prompts.map((p, i) => (
            <PromptItem
              key={p.id}
              prompt={p}
              n={i + 1}
              live={live}
              shown={run.live.shown === p.id}
              dispatch={dispatch}
              // The removed statement's buttons go; focus moves to the field to add one.
              onDropped={() => field.current?.focus()}
            />
          ))}
        </ol>
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          dispatch({ type: "prompt", phase, text: draft });
          setDraft("");
          showToast({ variant: "success", message: m.added });
        }}
      >
        <div className="min-w-0 flex-1 basis-48">
          <Label htmlFor={`${id}-prompt`}>{m.field}</Label>
          <Input
            ref={field}
            id={`${id}-prompt`}
            value={draft}
            maxLength={PROMPT_MAX}
            onChange={(e) => setDraft(e.target.value)}
            aria-describedby={`${id}-hint`}
            className="mt-1"
          />
        </div>
        <Button type="submit" size="sm" variant="secondary">
          {m.add}
        </Button>
      </form>
      <HelpText id={`${id}-hint`}>{m.hint}</HelpText>
    </div>
  );
}

function PromptItem({
  prompt: p,
  n,
  live,
  shown,
  dispatch,
  onDropped,
}: {
  prompt: Prompt;
  n: number;
  live: boolean;
  shown: boolean;
  dispatch: (a: RunAction) => void;
  onDropped: () => void;
}) {
  const m = useT().lessonMode.live;
  const { showToast } = useToast();
  const advice = adviceOf(p);
  const secondRound = p.first === "mixed" || p.first === "red";
  return (
    <li className="grid gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
      <p className="font-medium text-slate-900">
        {n}. {p.text}
      </p>
      <div className="flex flex-wrap gap-2">
        {live && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            aria-pressed={shown}
            onClick={() => {
              dispatch({ type: "show", id: shown ? null : p.id });
              if (!shown) showToast({ variant: "info", message: m.shown });
            }}
          >
            {shown ? m.hide : m.show}
            <span className="sr-only">: {p.text}</span>
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            dispatch({ type: "drop", id: p.id });
            onDropped();
          }}
        >
          {m.drop}
          <span className="sr-only">: {p.text}</span>
        </Button>
      </div>
      {live && (
        <>
          <ReadingChoice prompt={p} round={1} legend={m.see} dispatch={dispatch} />
          {secondRound && (
            <ReadingChoice prompt={p} round={2} legend={m.again} dispatch={dispatch} />
          )}
          {advice && (
            <p className="border-l-2 border-slate-300 pl-2 text-slate-700">{m.advice[advice]}</p>
          )}
        </>
      )}
    </li>
  );
}

function ReadingChoice({
  prompt: p,
  round,
  legend,
  dispatch,
}: {
  prompt: Prompt;
  round: 1 | 2;
  legend: string;
  dispatch: (a: RunAction) => void;
}) {
  const m = useT().lessonMode.live;
  const id = useId();
  const value = round === 1 ? p.first : p.again;
  return (
    <fieldset>
      <legend className="text-slate-700">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {READINGS.map((r) => (
          <label
            key={r}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 has-[:checked]:border-violet-500 has-[:checked]:bg-violet-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-violet-500"
          >
            <input
              type="radio"
              name={`${id}-r`}
              value={r}
              checked={value === r}
              onChange={() => dispatch({ type: "read", id: p.id, round, value: r })}
              className="sr-only"
            />
            <span aria-hidden className={cn("size-3 rounded-sm", READING_DOT[r])} />
            {m.readings[r]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
