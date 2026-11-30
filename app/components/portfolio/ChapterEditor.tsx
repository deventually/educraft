import { type ReactNode, useEffect, useRef, useState } from "react";
import { Form } from "react-router";
import { wordCount } from "~/lib/portfolio/progress";
import { fillMarker, markersIn } from "~/lib/portfolio/openSpots";
import { LIMITS } from "~/lib/portfolio/schema";
import { Label, Textarea } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import { AiCallField } from "~/components/AiLeaveGuard";
import { AiPatternCheck } from "./AiPatternCheck";
import { OpenSpotFill } from "./OpenSpotFill";
import { useChapterAutosave } from "./useChapterAutosave";

/**
 * Where focus goes when the chapter mounts after a post (WCAG 2.4.3): the route remounts the
 * form, so the pressed button is a new element. Questions the coach just asked: their first
 * empty answer; otherwise the button that was pressed, or the chapter text when it is gone.
 */
function focusTarget(form: HTMLFormElement, intent: string): HTMLElement | null {
  const asked = /^guide(?:Questions|FollowUp):(.+)$/.exec(intent);
  const answers = asked
    ? `textarea[name="answer:${CSS.escape(asked[1] ?? "")}"]`
    : intent === "guideGrill" || intent === "guideQuestionsAll"
      ? 'textarea[name^="answer:"]'
      : null;
  if (answers) {
    const open = [...form.querySelectorAll<HTMLTextAreaElement>(answers)].find(
      (a) => !a.value.trim(),
    );
    if (open) return open;
  }
  return (
    form.querySelector<HTMLElement>(`button[name="intent"][value="${CSS.escape(intent)}"]`) ??
    form.querySelector<HTMLElement>('textarea[name="text"]')
  );
}

/**
 * The chapter for one outcome, with a live word count, that saves itself (`useChapterAutosave`):
 * no save button. `children` sit in the same form above the text (guided writing): their answers
 * are saved with it, and their buttons post the current text too, so a paragraph is appended to
 * it. Text the server wrote (a drafted paragraph) replaces the field, but never over typing that
 * is not saved yet.
 */
export function ChapterEditor({
  outcomeId,
  defaultValue,
  maxWords,
  focusAfter,
  saveDelay = 1200,
  children,
}: {
  outcomeId: string;
  defaultValue: string;
  maxWords?: number;
  /** The intent of the post that just remounted this form, if any. */
  focusAfter?: string;
  /** How long after the last keystroke the chapter saves, in milliseconds. */
  saveDelay?: number;
  children?: ReactNode;
}) {
  const t = useT().portfolio;
  const tw = useT().portfolioWorksheet;
  const [text, setText] = useState(defaultValue);
  const form = useRef<HTMLFormElement>(null);
  const autosave = useChapterAutosave(form, saveDelay);
  // The server's text changed (a drafted paragraph, or a save coming back): take it when the
  // teacher typed nothing since the last save; otherwise their own text wins.
  const server = useRef(defaultValue);
  useEffect(() => {
    if (defaultValue === server.current) return;
    server.current = defaultValue;
    if (autosave.pristine()) setText(defaultValue);
  }, [defaultValue, autosave]);
  // Only on mount: without a remount the pressed button keeps its focus.
  const mountedAfter = useRef(focusAfter);
  useEffect(() => {
    const intent = mountedAfter.current;
    if (intent && form.current) focusTarget(form.current, intent)?.focus();
  }, []);
  const n = wordCount(text);
  const open = markersIn(text).length;
  const countId = `chapter-count-${outcomeId}`;
  const openId = `chapter-open-${outcomeId}`;
  const savedId = `chapter-saved-${outcomeId}`;
  const status = {
    saved: tw.autosaved,
    waiting: tw.autosaveWaiting,
    saving: tw.autosaving,
    failed: tw.autosaveFailed,
  }[autosave.state];
  return (
    <Form
      ref={form}
      method="post"
      className="grid gap-2"
      onChange={autosave.touch}
      onBlur={autosave.flush}
      onSubmit={autosave.sent}
    >
      {/* The guided-writing buttons ask the AI: leaving mid-call asks first. */}
      <AiCallField />
      <input type="hidden" name="outcomeId" value={outcomeId} />
      {children}
      <Label htmlFor={`chapter-${outcomeId}`}>{t.outcome.chapterLabel}</Label>
      <Textarea
        id={`chapter-${outcomeId}`}
        name="text"
        rows={16}
        value={text}
        maxLength={LIMITS.documentText}
        aria-describedby={[countId, open > 0 ? openId : "", savedId].filter(Boolean).join(" ")}
        onChange={(e) => setText(e.target.value)}
      />
      <p id={countId} className="text-sm text-slate-600">
        {maxWords
          ? fmt(t.outcome.chapterWordsLimit, { n, limit: maxWords })
          : fmt(t.outcome.chapterWords, { n })}
      </p>
      {/* Open spots never reach the handed-in work (BESLUIT-2026-11-07-4). */}
      {open > 0 && (
        <p id={openId} className="text-sm font-medium text-amber-800">
          {open === 1 ? t.outcome.openSpotsOne : fmt(t.outcome.openSpots, { n: open })}
        </p>
      )}
      <OpenSpotFill
        text={text}
        onFill={(i, answer) => {
          setText((t) => fillMarker(t, i, answer));
          autosave.touch();
        }}
        doneFocusId={`chapter-${outcomeId}`}
      />
      <p
        id={savedId}
        className={
          autosave.state === "failed"
            ? "text-sm font-medium text-red-800"
            : "text-sm text-slate-600"
        }
      >
        {status}
      </p>
      <AiPatternCheck text={text} />
    </Form>
  );
}
