import { useId } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import type { WorkVersion } from "./types";
import { versionWhen } from "./when";

interface Props {
  icon: LucideIcon;
  title: string;
  /** The tool, the courses, and so on: the line under the title. */
  meta: string;
  when: string;
  /** Every version, the newest first; one for work without versions. */
  versions: WorkVersion[];
  /** This piece of work is the one in the preview. */
  on: boolean;
  /** The version in the preview, when this piece of work is. */
  current?: string;
  open: boolean;
  previewId: string;
  timeZone: string;
  onPick: (version?: string) => void;
  onToggle: () => void;
}

/**
 * One piece of work in the list of "Mijn werk". With versions, a small disclosure under it
 * (closed at first) lists them; picking one shows that version in the preview.
 */
export function WorkRow({
  icon: Icon,
  title,
  meta,
  when,
  versions,
  on,
  current,
  open,
  previewId,
  timeZone,
  onPick,
  onToggle,
}: Props) {
  const m = useT().projects;
  const locale = useLocale();
  const listId = useId();
  const total = versions.length;
  return (
    <div className="border-t border-slate-200">
      <button
        type="button"
        aria-current={on ? "true" : undefined}
        aria-controls={previewId}
        onClick={() => onPick()}
        className={cn(
          "flex w-full items-center gap-3.5 px-3.5 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-600 sm:px-5",
          on ? "bg-lime-soft shadow-[inset_3px_0_0_var(--color-lime-deep)]" : "hover:bg-slate-50",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid size-[42px] shrink-0 place-items-center rounded-[13px]",
            on ? "bg-lime text-lime-ink" : "bg-slate-100 text-slate-900",
          )}
        >
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold break-words text-slate-900">{title}</span>
          <span className="block text-[13px] text-slate-500">{meta}</span>
        </span>
        <span className="shrink-0 text-[13px] whitespace-nowrap text-slate-500">{when}</span>
      </button>
      {total > 1 && (
        <div className="pr-3.5 pb-2.5 pl-[70px] sm:pr-5 sm:pl-[76px]">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={fmt(m.versionsOf, { n: total, title })}
            onClick={onToggle}
            className="-ml-2 inline-flex min-h-8 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-600"
          >
            <ChevronRight
              className={cn(
                "size-4 shrink-0 transition-transform motion-reduce:transition-none",
                open && "rotate-90",
              )}
              aria-hidden
            />
            {fmt(m.versions, { n: total })}
          </button>
          {open && (
            <ul
              id={listId}
              aria-label={fmt(m.versionsList, { title })}
              className="mt-1 flex flex-col gap-0.5"
            >
              {versions.map((v, i) => {
                const n = total - i;
                const chosen = on && current === v.id;
                return (
                  <li key={v.id}>
                    <button
                      type="button"
                      aria-current={chosen ? "true" : undefined}
                      aria-controls={previewId}
                      onClick={() => onPick(v.id)}
                      className={cn(
                        "flex min-h-9 w-full flex-wrap items-center gap-x-2 rounded-[10px] px-2.5 py-1.5 text-left text-[13px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-600",
                        chosen
                          ? "bg-lime-soft font-semibold text-slate-900 ring-1 ring-lime-deep"
                          : "text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      <span className="font-semibold text-slate-900">
                        {fmt(i === 0 ? m.versionNewest : m.version, { n })}
                      </span>
                      <span className="text-slate-500">
                        · {versionWhen(v.createdAt, locale, timeZone)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
