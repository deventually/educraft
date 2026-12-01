import { type KeyboardEvent, useRef } from "react";
import { cn } from "~/lib/utils";

export type Tab = "original" | "ai";

interface Props {
  label: string;
  tabs: Array<[Tab, string]>;
  current: Tab;
  onChoose: (tab: Tab) => void;
  tabId: (tab: Tab) => string;
  panelId: (tab: Tab) => string;
}

/**
 * The two views of the document viewer as pill tabs (WAI-ARIA tabs: the arrow keys move and
 * choose at once). The chosen tab is a white chip, and `aria-selected` says so.
 */
export function ViewTabs({ label, tabs, current, onChoose, tabId, panelId }: Props) {
  const refs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next: Tab = current === "original" ? "ai" : "original";
    onChoose(next);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex gap-0.5 rounded-full bg-slate-100 p-1"
    >
      {tabs.map(([key, text]) => (
        <button
          key={key}
          ref={(el) => {
            refs.current[key] = el;
          }}
          type="button"
          role="tab"
          id={tabId(key)}
          aria-selected={current === key}
          aria-controls={panelId(key)}
          tabIndex={current === key ? 0 : -1}
          onClick={() => onChoose(key)}
          onKeyDown={onKey}
          className={cn(
            "min-h-9 rounded-full px-3.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600",
            current === key
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
