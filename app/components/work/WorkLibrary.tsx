import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  ListChecks,
  type LucideIcon,
  MessageCircle,
  Search,
} from "lucide-react";
import { Button } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import { loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import {
  WORK_FILTERS,
  type WorkFilter,
  type WorkKind,
  filterWork,
  groupByPeriod,
} from "~/lib/work/library";
import type { WorkItem, WorkTargets } from "./types";
import { WorkPreview } from "./WorkPreview";
import { shortWhen } from "./when";

const KIND_ICON: Record<WorkKind, LucideIcon> = {
  lessons: BookOpen,
  tests: ListChecks,
  reviews: ClipboardCheck,
  chats: MessageCircle,
};

const PREVIEW_ID = "work-preview";
/** From this width the preview stands beside the list (the `lg` breakpoint). */
const SIDE_BY_SIDE = "(min-width: 64rem)";

interface Props extends WorkTargets {
  items: WorkItem[];
  today: string;
  timeZone: string;
}

/**
 * "Mijn werk": a search, a filter per kind of work, the work grouped per period, and a preview
 * of the chosen piece beside the list (below it on a narrow screen) with every action on it.
 */
export function WorkLibrary({ items, today, timeZone, courses, dossiers }: Props) {
  const t = useT();
  const m = t.projects;
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<WorkFilter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [focusPreview, setFocusPreview] = useState(false);
  const previewHeading = useRef<HTMLHeadingElement>(null);

  const searchable = useMemo(
    () =>
      items.map((item) => {
        const tool = loc(item.toolName, locale);
        return {
          item,
          tool,
          title: item.label ?? tool,
          courses: (item.courseLinks ?? []).map((l) => l.courseName),
          kind: item.kind,
          day: item.day,
        };
      }),
    [items, locale],
  );
  const shown = filterWork(searchable, { query, kind });
  const picked = shown.find((s) => s.item.id === selected) ?? shown[0];

  // On a narrow screen the preview sits below the list: take the reader there.
  useEffect(() => {
    if (!focusPreview) return;
    setFocusPreview(false);
    previewHeading.current?.focus();
  }, [focusPreview]);

  function pick(id: string) {
    setSelected(id);
    if (typeof window.matchMedia === "function" && !window.matchMedia(SIDE_BY_SIDE).matches)
      setFocusPreview(true);
  }

  function showAll() {
    setQuery("");
    setKind("all");
  }

  return (
    <div className="mt-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
        <label className="flex min-h-[46px] min-w-0 flex-[1_1_260px] items-center gap-2.5 rounded-full border border-slate-400 bg-white px-4 text-slate-500 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-violet-600">
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="sr-only">{m.searchLabel}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={m.searchPlaceholder}
            className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-500"
          />
        </label>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">{m.filterLegend}</legend>
          <div className="inline-flex flex-wrap gap-0.5 rounded-[22px] bg-slate-100 p-[3px] sm:rounded-full">
            {WORK_FILTERS.map((f) => (
              <label
                key={f}
                className="relative inline-flex min-h-[34px] cursor-pointer items-center rounded-full px-3.5 text-[13.5px] font-semibold text-slate-700 has-[:checked]:bg-white has-[:checked]:text-slate-900 has-[:checked]:shadow-sm has-[:checked]:ring-1 has-[:checked]:ring-slate-400 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet-600"
              >
                <input
                  type="radio"
                  name="kind"
                  value={f}
                  checked={kind === f}
                  onChange={() => setKind(f)}
                  className="sr-only"
                />
                {m.filters[f]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section
          aria-label={m.listLabel}
          className="overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm"
        >
          <p className="sr-only" role="status">
            {fmt(m.shown, { shown: shown.length, total: items.length })}
          </p>
          {groupByPeriod(shown, today).map((group, g) => (
            <div key={group.period}>
              <h2
                className={cn(
                  "px-3.5 pt-4 pb-2 text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase sm:px-5",
                  g > 0 && "border-t border-slate-200",
                )}
              >
                {m.periods[group.period]}
              </h2>
              {group.items.map((s) => {
                const on = s.item.id === picked?.item.id;
                const Icon = KIND_ICON[s.kind as WorkKind] ?? FileText;
                return (
                  <button
                    key={s.item.id}
                    type="button"
                    aria-current={on ? "true" : undefined}
                    aria-controls={PREVIEW_ID}
                    onClick={() => pick(s.item.id)}
                    className={cn(
                      "flex w-full items-center gap-3.5 border-t border-slate-200 px-3.5 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-600 sm:px-5",
                      on
                        ? "bg-lime-soft shadow-[inset_3px_0_0_var(--color-lime-deep)]"
                        : "hover:bg-slate-50",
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
                      <span className="block font-semibold break-words text-slate-900">
                        {s.title}
                      </span>
                      <span className="block text-[13px] text-slate-500">
                        {[
                          s.tool,
                          ...s.courses,
                          ...(s.item.earlier?.length
                            ? [fmt(m.versions, { n: s.item.earlier.length + 1 })]
                            : []),
                        ].join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] whitespace-nowrap text-slate-500">
                      {shortWhen(
                        s.item.createdAt,
                        { period: group.period, sameYear: s.day.slice(0, 4) === today.slice(0, 4) },
                        locale,
                        timeZone,
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          {shown.length === 0 && (
            <div className="grid justify-items-center gap-2.5 px-6 py-12 text-center">
              <p className="font-semibold text-slate-900">{m.noneTitle}</p>
              <p className="text-[13px] text-slate-500">{m.noneBody}</p>
              <Button type="button" variant="secondary" size="sm" onClick={showAll}>
                {m.showAll}
              </Button>
            </div>
          )}
        </section>

        {picked && (
          <WorkPreview
            id={PREVIEW_ID}
            headingRef={previewHeading}
            item={picked.item}
            title={picked.title}
            tool={picked.tool}
            timeZone={timeZone}
            courses={courses}
            dossiers={dossiers}
          />
        )}
      </div>
    </div>
  );
}
