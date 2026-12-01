import { type ComponentProps, createContext, useContext } from "react";
import { Search } from "lucide-react";
import { quoteKey, quoteSpans } from "~/lib/documents/locate";

// The small part of the hast tree (rehype's HTML AST) this plugin touches.
interface Text {
  type: "text";
  value: string;
}
interface Element {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: ElementContent[];
}
type ElementContent = Text | Element | { type: "comment" | "raw"; value: string };
interface Root {
  type: "root";
  children: ElementContent[];
}

/** Where a quote's text is never turned into a button. */
const SKIP = new Set(["code", "pre", "a"]);

function textOf(node: ElementContent): string {
  if (node.type === "text") return node.value;
  if (node.type === "element") return node.children.map(textOf).join("");
  return "";
}

/** The id of the document viewer, the target of every quote link. */
export const VIEWER_ID = "document-original";

/** Found quotes by key, with the page each is on (a Word file has none). */
type Keys = Map<string, number | undefined>;

function link(
  quote: string,
  kind: "inline" | "block",
  children: ElementContent[],
  page: number | undefined,
): Element {
  return {
    type: "element",
    tagName: "a",
    properties: {
      href: `#${VIEWER_ID}`,
      dataQuote: quote,
      dataQuoteKind: kind,
      ...(page ? { dataQuotePage: String(page) } : {}),
    },
    children,
  };
}

function walk(parent: Root | Element, keys: Keys, inBlockquote: boolean): void {
  const out: ElementContent[] = [];
  for (const child of parent.children) {
    if (child.type === "text") {
      const spans = quoteSpans(child.value).filter((s) => keys.has(quoteKey(s.quote)));
      let at = 0;
      for (const s of spans) {
        if (s.start > at) out.push({ type: "text", value: child.value.slice(at, s.start) });
        const marked = child.value.slice(s.start, s.end);
        out.push(
          link(s.quote, "inline", [{ type: "text", value: marked }], keys.get(quoteKey(s.quote))),
        );
        at = s.end;
      }
      if (at < child.value.length)
        out.push(at === 0 ? child : { type: "text", value: child.value.slice(at) });
      continue;
    }
    if (child.type === "element" && !SKIP.has(child.tagName)) {
      const quoteBlock = inBlockquote || child.tagName === "blockquote";
      walk(child, keys, quoteBlock);
      // A paragraph of a blockquote is one quote of its own (see extractQuotes).
      if (quoteBlock && child.tagName === "p") {
        const quote = textOf(child).replace(/[*_`]/g, "").trim();
        if (keys.has(quoteKey(quote)))
          child.children.push(link(quote, "block", [], keys.get(quoteKey(quote))));
      }
    }
    out.push(child);
  }
  parent.children = out;
}

/**
 * Rehype plugin: every quote in the result whose key is in `keys` (quotes the
 * viewer found in the original) becomes an `<a data-quote>` to the viewer; a link,
 * not a button, so it wraps inside the sentence. `QuoteLink` renders it. Code,
 * other links and quotes the viewer did not find stay plain text.
 */
export function rehypeQuoteLinks(options: { keys: Keys }) {
  return (tree: Root) => walk(tree, options.keys, false);
}

/**
 * The quote the viewer shows now. A context, not a prop of the link renderer: a change
 * then re-renders the links in place instead of remounting them (they keep focus).
 */
export const ActiveQuote = createContext<string | undefined>(undefined);

type LinkProps = ComponentProps<"a"> & { node?: unknown };

/**
 * A quote link (or any other link in the result); `onQuote` asks the viewer to show it.
 * The quote shown now gets `aria-current` and a solid line on soft lime (a dotted line
 * otherwise), so "now" never rests on colour alone.
 */
export function QuoteLink({
  props,
  onQuote,
  label,
  pageLabel,
}: {
  props: LinkProps;
  onQuote: (quote: string) => void;
  /** "Show in document", for a quote without a page. */
  label: string;
  /** "Show on page {page}". */
  pageLabel: (page: string) => string;
}) {
  const active = useContext(ActiveQuote);
  const { node: _node, ...rest } = props;
  const data = rest as Record<string, unknown>;
  const quote = typeof data["data-quote"] === "string" ? data["data-quote"] : undefined;
  if (!quote) return <a {...rest} />;
  const page = typeof data["data-quote-page"] === "string" ? data["data-quote-page"] : undefined;
  const name = page ? pageLabel(page) : label;
  const current = active === quote ? ("true" as const) : undefined;
  const go = (e: React.MouseEvent) => {
    e.preventDefault();
    onQuote(quote);
  };
  if (data["data-quote-kind"] === "block") {
    return (
      <a
        href={rest.href}
        onClick={go}
        aria-current={current}
        className="ml-2 inline-flex min-h-6 items-center gap-1 rounded-full border border-slate-400 px-2.5 align-baseline text-xs font-semibold not-italic text-slate-700 no-underline hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 aria-[current=true]:border-slate-900 aria-[current=true]:bg-lime-soft aria-[current=true]:text-slate-900"
      >
        <Search className="size-3.5" aria-hidden />
        {name}
      </a>
    );
  }
  return (
    <a
      href={rest.href}
      onClick={go}
      aria-current={current}
      className="rounded-sm text-inherit underline decoration-brass-500 decoration-dotted decoration-2 underline-offset-4 [box-decoration-break:clone] hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 aria-[current=true]:bg-lime-soft aria-[current=true]:decoration-slate-900 aria-[current=true]:decoration-solid"
    >
      {rest.children}
      <Search className="ml-0.5 inline size-3.5 align-[-2px] text-slate-600" aria-hidden />
      <span className="sr-only"> ({name})</span>
    </a>
  );
}
