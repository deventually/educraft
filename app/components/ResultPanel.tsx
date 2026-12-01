import { type ComponentProps, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { remarkPlugins, rehypePlugins } from "./markdownPlugins";
import { Check, Copy } from "lucide-react";
import { Button, Spinner } from "./ui";
import { cn } from "~/lib/utils";
import { useLocale, useT } from "~/lib/i18n/useT";
import { ReadAloudButton } from "./ReadAloudButton";
import type { SpeechLanguage } from "~/lib/speech/readAloud";
import { type FoundQuote, quoteKey } from "~/lib/documents/locate";
import { fmt } from "~/lib/i18n/format";
import { ActiveQuote, QuoteLink, rehypeQuoteLinks } from "./quoteLinks";

interface Props {
  markdown: string;
  title?: string;
  streaming?: boolean;
  /**
   * Fill the parent's height (flex column, internal scroll) instead of growing
   * to content height capped at 70vh. Used by the side-by-side generator so the
   * panel can be sticky and viewport-tall; left off for inline/stacked uses.
   */
  fill?: boolean;
  /** Language of the result, for reading it aloud; defaults to the UI language. */
  lang?: SpeechLanguage;
  /** A note computed in code from the finished result (P31.3), shown under it. */
  computed?: string | null;
  /**
   * Quotes from the student's work that the document viewer found in the
   * original. Each becomes a button in the result that calls `onQuote`.
   */
  quotes?: FoundQuote[];
  onQuote?: (quote: string) => void;
  /** The quote the viewer shows now; its link is marked as current. */
  activeQuote?: string;
}

export function ResultPanel({
  markdown,
  title,
  streaming,
  fill,
  lang,
  computed,
  quotes,
  onQuote,
  activeQuote,
}: Props) {
  const t = useT();
  const locale = useLocale();
  const [copied, setCopied] = useState(false);
  const linkQuotes = !streaming && onQuote && quotes && quotes.length > 0;
  // One string (key and page per line), so the plugins change only when the quotes do.
  const keyList = linkQuotes
    ? quotes.map((q) => `${quoteKey(q.quote)}\t${q.page ?? ""}`).join("\n")
    : "";
  const plugins = useMemo(
    () =>
      keyList
        ? ([
            [
              rehypeQuoteLinks,
              {
                keys: new Map(
                  keyList.split("\n").map((line) => {
                    const [key = "", page] = line.split("\t");
                    return [key, page ? Number(page) : undefined] as const;
                  }),
                ),
              },
            ],
            ...(rehypePlugins as unknown[]),
          ] as never)
        : rehypePlugins,
    [keyList],
  );

  // Stable, so a re-render does not remount the quote links (and lose focus).
  const label = t.documents?.locate;
  const pageText = t.documents?.locatePage;
  const components = useMemo(
    () =>
      linkQuotes && onQuote
        ? {
            a: (props: ComponentProps<"a">) => (
              <QuoteLink
                props={props}
                onQuote={onQuote}
                label={label}
                pageLabel={(page) => fmt(pageText, { page })}
              />
            ),
          }
        : undefined,
    [linkQuotes, onQuote, label, pageText],
  );

  async function copy() {
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm",
        fill && "flex h-full flex-col",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 sm:px-6">
        <div className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-slate-900">
          {streaming && <Spinner className="text-violet-600" />}
          {title ?? t.tool.result}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!streaming && <ReadAloudButton text={markdown} lang={lang ?? locale} />}
          <Button size="sm" variant="secondary" onClick={copy} disabled={!markdown}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? t.tool.copied : t.tool.copy}
          </Button>
        </div>
      </div>
      <div
        className={cn(
          "md relative overflow-y-auto overscroll-contain px-5 py-5 sm:px-6",
          fill ? "flex-1" : "max-h-[70vh]",
        )}
      >
        {markdown ? (
          <ActiveQuote value={activeQuote}>
            <ReactMarkdown
              remarkPlugins={remarkPlugins}
              rehypePlugins={plugins}
              components={components}
            >
              {markdown}
            </ReactMarkdown>
          </ActiveQuote>
        ) : (
          <p className="text-sm text-slate-600">{t.tool.generating}</p>
        )}
        {streaming && markdown && <span className="ml-0.5 inline-block animate-pulse">▍</span>}
      </div>
      {computed && !streaming && (
        <p
          role="note"
          aria-label={t.tool.computedByApp}
          className="border-t border-slate-200 bg-slate-100 px-5 py-3 text-sm font-medium text-slate-800 sm:px-6"
        >
          {computed}
        </p>
      )}
    </div>
  );
}
