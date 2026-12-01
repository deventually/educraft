import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search, ZoomIn, ZoomOut } from "lucide-react";
import { Button, Input } from "~/components/ui";
import { cn } from "~/lib/utils";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import type { Hit } from "~/lib/documents/locate";

/** Zoom steps for the original; 1 is "fit the pane". */
export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;
export const ZOOM_FIT = ZOOM_STEPS.indexOf(1);

const ICON_BUTTON = "w-9 px-0";

interface ControlsProps {
  query: string;
  onQuery: (query: string) => void;
  onSearch: (e: FormEvent) => void;
  zoomStep: number;
  onZoom: (step: number) => void;
}

/**
 * Search in the original and zoom it, at the end of the viewer's bar. The search waits behind
 * a button (a disclosure): opening it puts you in the field, Escape closes it and brings you
 * back to the button. The form gets its own row under the bar.
 */
export function ViewerControls({ query, onQuery, onSearch, zoomStep, onZoom }: ControlsProps) {
  const t = useT().documents;
  const formId = useId();
  const [open, setOpen] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const toggleId = useId();
  const zoom = ZOOM_STEPS[zoomStep] ?? 1;

  useEffect(() => {
    if (open) fieldRef.current?.focus();
  }, [open]);

  function onFieldKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    setOpen(false);
    document.getElementById(toggleId)?.focus();
  }

  return (
    <>
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        <Button
          id={toggleId}
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t.search}
          title={t.search}
          aria-expanded={open}
          aria-controls={formId}
          onClick={() => setOpen((o) => !o)}
          className={cn(ICON_BUTTON, open && "bg-slate-100")}
        >
          <Search className="size-4" aria-hidden />
        </Button>
        <fieldset className="flex items-center gap-0.5">
          <legend className="sr-only">{t.zoom}</legend>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t.zoomOut}
            title={t.zoomOut}
            disabled={zoomStep === 0}
            onClick={() => onZoom(Math.max(0, zoomStep - 1))}
            className={cn(ICON_BUTTON, "disabled:opacity-40")}
          >
            <ZoomOut className="size-4" aria-hidden />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={fmt(t.zoomReset, { pct: Math.round(zoom * 100) })}
            onClick={() => onZoom(ZOOM_FIT)}
            className="min-w-14 px-1.5 tabular-nums"
          >
            {Math.round(zoom * 100)}%
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t.zoomIn}
            title={t.zoomIn}
            disabled={zoomStep === ZOOM_STEPS.length - 1}
            onClick={() => onZoom(Math.min(ZOOM_STEPS.length - 1, zoomStep + 1))}
            className={cn(ICON_BUTTON, "disabled:opacity-40")}
          >
            <ZoomIn className="size-4" aria-hidden />
          </Button>
        </fieldset>
      </div>
      <search id={formId} hidden={!open} className="basis-full">
        <form onSubmit={onSearch} className="flex gap-2">
          <Input
            ref={fieldRef}
            type="search"
            aria-label={t.searchTerm}
            placeholder={t.search}
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={onFieldKey}
            className="h-9 py-1.5"
          />
          <Button type="submit" size="sm" variant="secondary">
            {t.searchButton}
          </Button>
        </form>
      </search>
    </>
  );
}

/** Context shown around a hit in the status line. */
const CONTEXT_CHARS = 80;

interface StatusProps {
  message: string;
  located: Hit | null;
  snippet?: string;
  /** Which of the found quotes is shown now, to step through them (only with two or more). */
  quote?: { index: number; count: number; onStep: (by: 1 | -1) => void };
}

/**
 * The found bar: what the last search or jump found, with the words around the hit, and
 * buttons to step through the found quotes. The text is a live region; the buttons stay
 * outside it, so stepping announces only what changed. A hit shows on the soft lime ("now"),
 * always said in words as well.
 */
export function ViewerStatus({ message, located, snippet, quote }: StatusProps) {
  const t = useT().documents;
  const stepper = quote && quote.count > 1 ? quote : undefined;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13.5px] text-slate-900",
        message && "border-b border-slate-200 px-4 py-2.5",
        message && (located ? "bg-lime-soft" : "bg-slate-100"),
      )}
    >
      <div
        role="status"
        className="flex min-w-[min(100%,12rem)] flex-1 flex-wrap items-baseline gap-x-3"
      >
        {message && <p className="flex-1">{message}</p>}
        {stepper && message && (
          <p className="order-last font-semibold tabular-nums sm:order-none">
            {fmt(t.quoteOf, { i: stepper.index + 1, n: stepper.count })}
          </p>
        )}
        {located && snippet !== undefined && (
          <p className="mt-1 basis-full text-slate-800">
            {located.start > CONTEXT_CHARS && "…"}
            {snippet.slice(Math.max(0, located.start - CONTEXT_CHARS), located.start)}
            <mark className="rounded-sm bg-lime px-0.5 text-lime-ink">
              {snippet.slice(located.start, located.end)}
            </mark>
            {snippet.slice(located.end, located.end + CONTEXT_CHARS)}
            {located.end + CONTEXT_CHARS < snippet.length && "…"}
          </p>
        )}
      </div>
      {stepper && message && (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t.prevQuote}
            title={t.prevQuote}
            onClick={() => stepper.onStep(-1)}
            className={ICON_BUTTON}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t.nextQuote}
            title={t.nextQuote}
            onClick={() => stepper.onStep(1)}
            className={ICON_BUTTON}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
