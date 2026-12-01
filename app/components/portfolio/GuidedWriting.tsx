import { useState } from "react";
import { Button, HelpText } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import type { Messages } from "~/lib/i18n/messages/nl";
import { useT } from "~/lib/i18n/useT";
import { canFollowUp, type GuidedSectionView } from "~/lib/portfolio/guided";
import { listOf } from "./ChapterOutline";
import { DictatedAnswer } from "./DictatedAnswer";

type GuidedMessages = Messages["portfolioGuided"];

/** The waiting toast for a guided-writing intent (`guide…`). */
export function guidedPending(intent: string, t: GuidedMessages): string {
  if (intent === "guideQuestionsAll") return t.pendingQuestionsAll;
  if (intent === "guideDraftAll") return t.pendingChapter;
  if (intent.startsWith("guideFollowUp")) return t.pendingFollowUp;
  if (intent === "guideGrill") return t.pendingGrill;
  return intent.startsWith("guideDraft") ? t.pendingDraft : t.pendingQuestions;
}

/** The done toast for a guided-writing intent, saying how many parts did not work. */
export function guidedDone(
  r: { intent: string; drafted?: number; failed?: number; followUps?: number },
  t: GuidedMessages,
): string {
  if (r.intent === "guideGrill")
    return r.followUps ? fmt(t.grillDone, { n: r.followUps }) : t.grillNone;
  if (r.intent === "guideFollowUp")
    return !r.followUps
      ? t.followUpNone
      : r.followUps === 1
        ? t.followUpDoneOne
        : fmt(t.followUpDone, { n: r.followUps });
  const done =
    r.intent === "guideDraftAll"
      ? r.drafted === 1
        ? t.chapterDoneOne
        : fmt(t.chapterDone, { n: r.drafted ?? 0 })
      : r.intent === "guideQuestionsAll"
        ? t.questionsAll
        : r.intent === "guideDraft"
          ? t.done
          : t.questions;
  return r.failed ? `${done} ${fmt(t.partlyFailed, { n: r.failed })}` : done;
}

const CARD = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";

/**
 * "Dit weet LimeOnIt al…": the evidence the coach read and so does not ask about, and the course
 * when there is one, or nothing. The course alone needs no line: "Uit je cursus" says it already.
 */
function knownLine(known: string[], course: string | undefined, t: GuidedMessages): string | null {
  if (known.length === 0) return null;
  const list = known.join(", ");
  return course ? fmt(t.knownCourse, { list, course }) : fmt(t.known, { list });
}

/** The chapter text of the form a button sits in: where "Ik schrijf het zelf" puts the teacher. */
function chapterOf(button: HTMLButtonElement): HTMLElement | null {
  return (
    button.form?.querySelector<HTMLElement>('textarea[name="text"]') ??
    document.querySelector<HTMLElement>('textarea[name="text"]')
  );
}

/**
 * Telling per part (BDB/BKE step 2: "Vertellen in het werkblad"), on the worksheet, inside the
 * chapter's form: the answers are saved with it, and every button here posts the chapter text,
 * so nothing typed is lost. An empty part begins with the coach's questions, or with writing it
 * yourself; the page says what the coach already knows from the evidence and the course, and so
 * does not ask. In draft mode the answers become a first version of the part; a part in the
 * chapter folds away. Asking everything, Grill me and the whole chapter at once sit under one
 * fold: hidden, not removed.
 */
export function GuidedWriting({
  sections,
  draftMode,
  course,
}: {
  sections: GuidedSectionView[];
  draftMode: boolean;
  /** The name of the anchor's course, when the coach reads what it says. */
  course?: string;
}) {
  const t = useT().portfolioGuided;
  const to = useT().portfolioOutline;
  const [self, setSelf] = useState<ReadonlySet<string>>(new Set());
  if (sections.length === 0) return null;
  const askAll = sections.some((s) => s.questions.length === 0);
  const writeAll = draftMode && sections.some((s) => s.questions.length > 0 && !s.drafted);
  const toggleSelf = (id: string, on: boolean) =>
    setSelf((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  return (
    <section className="mt-3" aria-labelledby="guided-title">
      <h3 id="guided-title" className="text-base font-medium text-slate-900">
        {t.title}
      </h3>
      <p className="mt-1 text-sm text-slate-600">{t.intro}</p>
      {!draftMode && <p className="mt-1 text-sm text-slate-600">{t.coachModeNote}</p>}
      <ol className="mt-3 space-y-3">
        {sections.map((s) => {
          const name = s.fromOutline ? s.title : fmt(t.criterion, { n: s.n });
          const hintId = `guided-hint-${s.id}`;
          const unanswered = s.answers.every((a) => !a.trim());
          const writesSelf = self.has(s.id) && !s.drafted;
          const known = knownLine(s.known ?? [], course, t);
          const answers = s.questions.length > 0 && (
            <div className="mt-3 grid gap-3">
              <HelpText id={hintId}>{t.answerHint}</HelpText>
              {s.questions.map((q, i) => {
                const id = `guided-${s.id}-${i}`;
                return (
                  <DictatedAnswer
                    key={id}
                    id={id}
                    question={q}
                    name={`answer:${s.id}`}
                    defaultValue={s.answers[i] ?? ""}
                    describedBy={hintId}
                  />
                );
              })}
            </div>
          );
          const followUp = canFollowUp(s) && (
            <Button
              type="submit"
              name="intent"
              value={`guideFollowUp:${s.id}`}
              variant="ghost"
              size="sm"
              aria-label={fmt(t.followUpLabel, { title: name })}
            >
              {t.followUp}
            </Button>
          );
          return (
            <li key={s.id} className={CARD}>
              <h4 className="font-medium text-slate-900">{name}</h4>
              {!s.fromOutline && <p className="mt-1 text-sm text-slate-700">{s.title}</p>}
              {s.description && <p className="mt-1 text-sm text-slate-700">{s.description}</p>}
              {s.fromOutline && s.covers.length > 0 && (
                <p className="mt-1 text-sm text-slate-600">
                  {s.covers.length === 1
                    ? fmt(to.coversOne, { n: listOf(s.covers, to.and) })
                    : fmt(to.coversMany, { list: listOf(s.covers, to.and) })}
                </p>
              )}
              {s.unverified && (
                <p className="mt-1 text-sm font-medium text-amber-800">{to.check}</p>
              )}

              {s.drafted ? (
                <>
                  <p className="mt-1 text-sm text-slate-600">{t.drafted}</p>
                  {s.questions.length > 0 && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-medium text-slate-700">
                        {t.answers}
                      </summary>
                      {answers}
                      <div className="mt-3 flex flex-wrap gap-2">{followUp}</div>
                    </details>
                  )}
                </>
              ) : writesSelf ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <p className="text-sm text-slate-600">{t.selfNote}</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={fmt(t.undoSelfLabel, { title: name })}
                    onClick={() => toggleSelf(s.id, false)}
                  >
                    {t.undoSelf}
                  </Button>
                  {/* Folded, not gone: the answers typed so far still post with the chapter. */}
                  <div hidden>{answers}</div>
                </div>
              ) : (
                <div className="mt-3 rounded-xl bg-slate-50 p-3">
                  {known && <p className="text-sm text-slate-700">{known}</p>}
                  {answers}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {s.questions.length === 0 && (
                      <Button
                        type="submit"
                        name="intent"
                        value={`guideQuestions:${s.id}`}
                        size="sm"
                        aria-label={fmt(t.beginLabel, { title: name })}
                      >
                        {t.begin}
                      </Button>
                    )}
                    {s.questions.length > 0 && draftMode && (
                      <Button
                        type="submit"
                        name="intent"
                        value={`guideDraft:${s.id}`}
                        size="sm"
                        aria-label={fmt(t.draftLabel, { title: name })}
                      >
                        {t.draft}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      aria-label={fmt(t.selfLabel, { title: name })}
                      onClick={(e) => {
                        const chapter = chapterOf(e.currentTarget);
                        toggleSelf(s.id, true);
                        chapter?.focus();
                      }}
                    >
                      {t.self}
                    </Button>
                    {followUp}
                    {s.questions.length > 0 && unanswered && (
                      <Button
                        type="submit"
                        name="intent"
                        value={`guideQuestions:${s.id}`}
                        variant="ghost"
                        size="sm"
                        aria-label={fmt(t.askAgainLabel, { title: name })}
                      >
                        {t.askAgain}
                      </Button>
                    )}
                  </div>
                  {s.questions.length > 0 && draftMode && (
                    <p className="mt-2 text-sm text-slate-600">{t.draftHint}</p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <details className="mt-3 mb-4">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">{t.more}</summary>
        <div className="mt-3 grid gap-3">
          {askAll && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                name="intent"
                value="guideQuestionsAll"
                variant="secondary"
                aria-describedby="guided-ask-all-hint"
              >
                {t.askAll}
              </Button>
              <HelpText id="guided-ask-all-hint">{t.askAllHint}</HelpText>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              name="intent"
              value="guideGrill"
              variant="secondary"
              aria-describedby="guided-grill-hint"
            >
              {t.grill}
            </Button>
            <HelpText id="guided-grill-hint">{t.grillHint}</HelpText>
          </div>
          {writeAll && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                name="intent"
                value="guideDraftAll"
                variant="secondary"
                aria-describedby="guided-chapter-hint"
              >
                {t.chapter}
              </Button>
              <HelpText id="guided-chapter-hint">{t.chapterHint}</HelpText>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}
