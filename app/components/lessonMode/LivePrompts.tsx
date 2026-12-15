/**
 * Statements with colours (step L2): the teacher prepares statements for a phase, puts one on
 * the presenter screen, and taps what they see when the class holds up green, orange or red.
 * One reading for the class, never an answer of a student.
 */
import { useId, useRef, useState } from "react";
import { Monitor } from "lucide-react";
import { Button, Card, HelpText, Input, Label } from "~/components/ui";
import { useToast } from "~/components/Toast";
import {
  adviceOf,
  type ColourWords,
  PROMPT_MAX,
  type Prompt,
  READINGS,
  type Reading,
} from "~/lib/lessonMode/live";
import type { LessonRun, RunAction } from "~/lib/lessonMode/run";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { KeepPrompt } from "./KeepPrompt";
import { LiveVoteBox } from "./LiveVoteBox";
import { OwnAnswers } from "./OwnAnswers";
import { OwnWords, wordsOf } from "./OwnWords";
import { answersOf } from "~/components/vote/answers";
import { readChoices, letterOf } from "~/lib/vote/choices";
import type { LessonVote } from "./useLiveVote";

/** The colour of a reading, always next to its words: never colour alone. */
const READING_DOT: Record<Reading, string> = {
  green: "bg-green-600",
  mixed: "bg-amber-400",
  red: "bg-red-600",
};

export function ColourLegend({
  big = false,
  words,
}: {
  big?: boolean;
  /** A statement's own words; a colour without one keeps its standard words. */
  words?: ColourWords | null;
}) {
  const m = useT().lessonMode.live;
  return (
    <ul
      className={cn(
        "flex flex-wrap",
        big ? "gap-x-5 gap-y-2 text-xl sm:text-2xl" : "gap-x-4 gap-y-2 text-[13px] text-slate-600",
      )}
    >
      {READINGS.map((r) => (
        <li key={r} className="flex items-center gap-2">
          <Swatch reading={r} className={big ? "size-8" : undefined} />
          {words?.[r] ? `${m.colourName[r]}: ${words[r]}` : m.legend[r]}
        </li>
      ))}
    </ul>
  );
}

function Swatch({ reading, className }: { reading: Reading; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-[18px] shrink-0 rounded-md", READING_DOT[reading], className)}
    />
  );
}

export function LivePrompts({
  run,
  dispatch,
  phase,
  live = true,
  vote,
}: {
  run: LessonRun;
  dispatch: (a: RunAction) => void;
  phase: number;
  /** Live voting on the statement on the screen, while the lesson runs. */
  vote?: LessonVote;
  /** During the lesson: on the screen and what you see. Before it: only prepare. */
  live?: boolean;
}) {
  const t = useT();
  const m = t.lessonMode.live;
  const { showToast } = useToast();
  const id = useId();
  const [draft, setDraft] = useState("");
  const [answers, setAnswers] = useState("");
  const [words, setWords] = useState<ColourWords>({});
  const field = useRef<HTMLInputElement>(null);
  const prompts = run.live.prompts.filter((p) => p.phase === phase);
  const body = (
    <>
      {prompts.length > 0 && (
        <ol className="grid gap-3">
          {prompts.map((p, i) => (
            <PromptItem
              key={p.id}
              prompt={p}
              n={i + 1}
              live={live}
              methodId={run.phases[phase]?.methodId ?? ""}
              shown={run.live.shown === p.id}
              dispatch={dispatch}
              vote={vote?.promptId === p.id ? vote : undefined}
              // The removed statement's buttons go; focus moves to the field to add one.
              onDropped={() => field.current?.focus()}
            />
          ))}
        </ol>
      )}
      <form
        className="grid gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          const choices = answers.trim() ? readChoices(answers) : null;
          if (answers.trim() && !choices) {
            showToast({ variant: "error", message: t.vote.teacher.tooFew });
            return;
          }
          // Own answers replace the colours; own words only go with the colours.
          dispatch({
            type: "prompt",
            phase,
            text: draft,
            choices,
            words: choices ? null : wordsOf(words),
          });
          setDraft("");
          setAnswers("");
          setWords({});
          // Before the lesson, the toast says whether the lesson kept it (`usePrepared`).
          if (live) showToast({ variant: "success", message: m.added });
        }}
      >
        <Label htmlFor={`${id}-prompt`}>{m.field}</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            ref={field}
            id={`${id}-prompt`}
            value={draft}
            maxLength={PROMPT_MAX}
            onChange={(e) => setDraft(e.target.value)}
            aria-describedby={`${id}-hint`}
            className="min-w-0 flex-[999_1_240px] w-auto"
          />
          <Button type="submit" variant="secondary">
            {m.add}
          </Button>
        </div>
        <HelpText id={`${id}-hint`}>{m.hint}</HelpText>
        <OwnWords value={words} onChange={setWords} />
        <OwnAnswers value={answers} onChange={setAnswers} />
      </form>
    </>
  );
  if (!live) return <div className="grid gap-3">{body}</div>;
  return (
    <Card role="region" aria-labelledby={`${id}-h`} className="flex flex-col gap-5 p-6 sm:p-7">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <h2
          id={`${id}-h`}
          className="font-display text-lg font-semibold tracking-tight text-slate-900"
        >
          {m.heading}
        </h2>
        <div className="sm:ml-auto">
          <ColourLegend />
        </div>
      </div>
      {body}
    </Card>
  );
}

function PromptItem({
  prompt: p,
  n,
  live,
  methodId,
  shown,
  dispatch,
  vote,
  onDropped,
}: {
  prompt: Prompt;
  n: number;
  live: boolean;
  methodId: string;
  shown: boolean;
  dispatch: (a: RunAction) => void;
  vote?: LessonVote;
  onDropped: () => void;
}) {
  const t = useT();
  const m = t.lessonMode.live;
  const { showToast } = useToast();
  const advice = adviceOf(p);
  const secondRound = p.first === "mixed" || p.first === "red";
  return (
    <li className="flex flex-col gap-3.5 rounded-[18px] bg-slate-100 px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <p
          className={cn(
            "min-w-[min(100%,240px)] grow font-display font-semibold tracking-tight text-slate-900",
            live ? "text-[1.3rem] leading-snug" : "text-base",
          )}
        >
          {n}. {p.text}
          {p.choices && (
            <span className="mt-1 block font-sans text-[15px] font-normal text-slate-700">
              {p.choices.map((c, i) => `${letterOf(i)}. ${c}`).join(" · ")}
            </span>
          )}
          {p.words && (
            <span className="mt-1 block font-sans text-[15px] font-normal text-slate-700">
              {answersOf(null, t.vote, p.words)
                .map((a) => `${m.colourName[a.key as Reading]}: ${a.label}`)
                .join(" · ")}
            </span>
          )}
        </p>
        {live && shown && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-[13px] font-semibold text-lime-ink">
            <Monitor className="size-3.5" aria-hidden />
            {m.onScreen}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {live && <KeepPrompt prompt={p} methodId={methodId} dispatch={dispatch} />}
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
      </div>
      {live && vote && (
        <LiveVoteBox
          prompt={p}
          room={vote.room}
          view={vote.view}
          failed={vote.failed}
          round={vote.round}
          reveal={vote.reveal}
          again={vote.again}
          dispatch={dispatch}
        />
      )}
      {live && !p.choices && (
        <>
          <ReadingChoice prompt={p} round={1} legend={m.see} dispatch={dispatch} />
          {secondRound && (
            <ReadingChoice prompt={p} round={2} legend={m.again} dispatch={dispatch} />
          )}
          {/* Always there, so a screen reader hears the advice when it appears. */}
          <div aria-live="polite">
            {advice && <p className="text-[1.02rem] text-slate-800">{m.advice[advice]}</p>}
          </div>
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
      <legend className="text-sm font-medium text-slate-800">{legend}</legend>
      <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(150px,100%),1fr))] gap-2">
        {READINGS.map((r) => (
          <label
            key={r}
            className="flex min-h-[54px] cursor-pointer items-center gap-2.5 rounded-[14px] border border-slate-300 px-4 text-[15px] font-semibold text-slate-900 hover:bg-slate-200 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-200 has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-slate-900)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet-600"
          >
            <input
              type="radio"
              name={`${id}-r`}
              value={r}
              checked={value === r}
              onChange={() => dispatch({ type: "read", id: p.id, round, value: r })}
              className="sr-only"
            />
            <Swatch reading={r} />
            {m.readings[r]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
