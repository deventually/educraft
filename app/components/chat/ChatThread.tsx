import { useEffect, useRef, type ReactNode } from "react";
import type { Tool } from "~/lib/registry/types";
import type { Turn } from "~/lib/chat/turns";
import { loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { Markdown } from "../Markdown";
import { ReadAloudButton } from "../ReadAloudButton";
import { ToolIcon } from "../ToolIcon";

/** Renders an answer itself; `undefined` falls back to Markdown (see `ChatView`). */
export type RenderAssistant = (
  content: string,
  ctx: { streaming: boolean; userTurns: string[]; model: string },
) => ReactNode | undefined;

interface ChatThreadProps {
  tool: Tool;
  turns: Turn[];
  isStreaming: boolean;
  /** The greeting in the output language, placeholders filled; empty for none. */
  greeting: string;
  /** Starter prompts in the output language. */
  starters: string[];
  onStarter: (starter: string) => void;
  outputLanguage: "nl" | "en";
  model: string;
  renderAssistant?: RenderAssistant;
}

/**
 * The message thread: a centred welcome with starters while it is empty, then the turns.
 * It is the scroll region of the chat card, so the composer under it never moves.
 */
export function ChatThread({
  tool,
  turns,
  isStreaming,
  greeting,
  starters,
  onStarter,
  outputLanguage,
  model,
  renderAssistant,
}: ChatThreadProps) {
  const t = useT();
  const locale = useLocale();
  const logRef = useRef<HTMLDivElement>(null);
  const userTurns = turns.filter((x) => x.role === "user").map((x) => x.content);
  const speaker = loc(tool.name, locale);

  // Keep the latest output in view whenever a turn is added or streamed into. Only the
  // thread itself scrolls: scrolling an anchor into view would move the page too, and
  // with it the message box out of sight.
  // Runs on every change of `turns`, so it follows the answer while it streams in.
  useEffect(() => {
    const log = logRef.current;
    if (log && turns.length > 0) log.scrollTop = log.scrollHeight;
  }, [turns]);

  return (
    <div
      ref={logRef}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region the keyboard must reach (WCAG 2.1.1)
      tabIndex={0}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-600"
      role="log"
      aria-live="polite"
      aria-label={t.chat.threadLabel}
    >
      {turns.length === 0 ? (
        // Centered welcome, like a fresh chat — greeting + starter prompts.
        <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-4 py-8 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-800">
            <ToolIcon name={tool.icon} className="size-6" />
          </span>
          {greeting ? (
            <p className="max-w-xl text-[17px] leading-relaxed text-slate-800">{greeting}</p>
          ) : (
            <p className="text-sm text-slate-600">{t.chat.startConversation}</p>
          )}
          {starters.length > 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {starters.map((starter) => (
                <button
                  type="button"
                  key={starter}
                  onClick={() => onStarter(starter)}
                  className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors hover:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
                >
                  {starter}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6">
          {turns.map((turn, i) => {
            if (turn.role === "user") {
              return (
                <div key={turn.id} className="flex justify-end">
                  <p className="max-w-[min(85%,40rem)] whitespace-pre-wrap rounded-[20px_20px_6px_20px] bg-slate-900 px-4 py-3 text-[15px] leading-relaxed text-white">
                    <span className="sr-only">{t.chat.you}: </span>
                    {turn.content}
                  </p>
                </div>
              );
            }
            const streaming = isStreaming && i === turns.length - 1;
            return (
              <div key={turn.id} className="flex gap-3">
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-800"
                  aria-hidden
                >
                  <ToolIcon name={tool.icon} className="size-4" />
                </span>
                <div className="min-w-0 max-w-[min(100%,44rem)] flex-1">
                  {turn.content ? (
                    <>
                      <div className="rounded-[6px_20px_20px_20px] bg-slate-100 px-4 py-3 text-[15px] leading-relaxed text-slate-900">
                        <span className="sr-only">{speaker}: </span>
                        {renderAssistant?.(turn.content, { streaming, userTurns, model }) ?? (
                          <Markdown>{turn.content}</Markdown>
                        )}
                      </div>
                      {!streaming && (
                        <div className="mt-1">
                          <ReadAloudButton text={turn.content} lang={outputLanguage} />
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="inline-block py-2 text-sm italic text-slate-600">
                      {turn.interrupted ? (
                        t.chat.interrupted
                      ) : (
                        <>
                          <span className="inline-block animate-pulse">●</span> {t.tool.generating}
                        </>
                      )}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
