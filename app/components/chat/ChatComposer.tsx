import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { ArrowUp, RotateCcw, Square } from "lucide-react";
import type { Tool } from "~/lib/registry/types";
import { useT } from "~/lib/i18n/useT";
import { appendDictation } from "~/lib/speech/dictation";
import { AiNotice } from "../AiNotice";
import { DictateButton } from "../DictateButton";

interface ChatComposerProps {
  tool: Tool;
  value: string;
  onChange: Dispatch<SetStateAction<string>>;
  onSend: (message?: string) => void;
  onStop: () => void;
  onRegenerate: () => void;
  isStreaming: boolean;
  /** Whether the conversation has turns: quick replies and regenerate need one. */
  hasTurns: boolean;
  /** Fixed replies in the output language. */
  quickReplies: string[];
  outputLanguage: "nl" | "en";
  /** Focus the message box when the composer appears (right after the setup card). */
  focusOnMount?: boolean;
}

/** The composer, pinned to the bottom of the chat card: quick replies, input, actions, notice. */
export function ChatComposer({
  tool,
  value,
  onChange,
  onSend,
  onStop,
  onRegenerate,
  isStreaming,
  hasTurns,
  quickReplies,
  outputLanguage,
  focusOnMount = false,
}: ChatComposerProps) {
  const t = useT();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Only on mount: the prop says how the composer came to be, not what it should do later.
  const focusFirst = useRef(focusOnMount);
  useEffect(() => {
    if (focusFirst.current) inputRef.current?.focus();
  }, []);

  // Grow the composer textarea with its content (single line → up to ~8 lines),
  // then scroll internally — the bottom-pinned input never pushes the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run on every input change to resize
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  // Focus stays in the message box, so the next message needs no click. Sending, stopping or
  // regenerating removes the button that was pressed (the composer swaps Send for Stop and
  // back), and a browser then leaves focus on nothing: whenever a reply starts or ends with
  // focus lost like that, it returns to the box. Focus the user moved elsewhere on purpose,
  // or text they are selecting, stays where it is.
  const wasStreaming = useRef(isStreaming);
  useEffect(() => {
    if (wasStreaming.current === isStreaming) return;
    wasStreaming.current = isStreaming;
    const active = document.activeElement;
    const selecting = window.getSelection()?.isCollapsed === false;
    if ((!active || active === document.body) && !selecting) inputRef.current?.focus();
  });

  const send = (message?: string) => {
    onSend(message);
    inputRef.current?.focus();
  };

  const iconButton =
    "grid size-10 shrink-0 place-items-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2";

  return (
    // The bottom of the chat card. Kept low on purpose, so the conversation gets the room:
    // quick replies (when there are any), the message box, and one line of small print.
    <div className="flex flex-none flex-col gap-2 border-t border-slate-200 px-3 pt-3 pb-2.5 sm:px-5">
      {/* Fixed replies (P29.3), once the conversation runs: real buttons, so the
          keyboard reaches them as well as the composer. */}
      {hasTurns && !isStreaming && quickReplies.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {quickReplies.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => send(reply)}
              className="rounded-full border border-slate-300 bg-white px-3.5 py-1 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
            >
              {reply}
            </button>
          ))}
        </div>
      )}
      {/* The edge of the box is slate-400 (3:1 against white, WCAG 1.4.11); focus adds a ring. */}
      <div className="flex items-end gap-1.5 rounded-[26px] border border-slate-400 bg-white py-1.5 pr-1.5 pl-4 focus-within:border-violet-600 focus-within:ring-2 focus-within:ring-violet-600/30">
        <textarea
          ref={inputRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !isStreaming) {
              e.preventDefault();
              send();
            }
          }}
          aria-label={t.chat.inputPlaceholder}
          aria-describedby="chat-enter-hint"
          placeholder={t.chat.inputPlaceholder}
          // Never disabled while a reply streams: a browser drops focus from a disabled
          // field. The next message can be typed already; Enter waits for the reply.
          // 16px text, so a phone does not zoom in on focus.
          className="max-h-[200px] min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base leading-snug text-slate-900 placeholder-slate-500 focus:outline-none"
        />

        {isStreaming ? (
          tool.chat?.allowStop && (
            <button
              type="button"
              onClick={onStop}
              aria-label={t.chat.stop}
              title={t.chat.stop}
              className={`${iconButton} bg-red-700 text-white hover:bg-red-800`}
            >
              <Square className="size-4" aria-hidden />
            </button>
          )
        ) : (
          <>
            <DictateButton
              lang={outputLanguage}
              className="size-10 rounded-full"
              onText={(text) => {
                onChange((cur) => appendDictation(cur, text));
                inputRef.current?.focus();
              }}
            />
            {tool.chat?.allowRegenerate && hasTurns && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label={t.chat.regenerate}
                title={t.chat.regenerate}
                className={`${iconButton} text-slate-800 hover:bg-slate-100`}
              >
                <RotateCcw className="size-4" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={() => send()}
              disabled={!value.trim() || isStreaming}
              aria-label={t.chat.send}
              title={t.chat.send}
              className={`${iconButton} bg-slate-900 text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <ArrowUp className="size-5" aria-hidden />
            </button>
          </>
        )}
      </div>
      {/* The small print in one row under the box: the AI notice and how Enter works. */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-1">
        <AiNotice
          variant={tool.assistiveGrading ? "assistive" : "generic"}
          className={tool.assistiveGrading ? "py-1.5" : "bg-transparent p-0 text-slate-600"}
        />
        <p id="chat-enter-hint" className="text-xs leading-relaxed text-slate-600 max-sm:sr-only">
          {t.chat.enterHint}
        </p>
      </div>
    </div>
  );
}
